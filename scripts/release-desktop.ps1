param(
  [string]$Version = "",
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($Version)) {
  # Show the version currently in package.json and the next patch version as a hint.
  $promptText = "Enter release version (X.Y.Z)"
  try {
    $packagePath = Join-Path (Split-Path -Parent $PSScriptRoot) "package.json"
    $currentVersion = (Get-Content -Raw -Encoding UTF8 $packagePath | ConvertFrom-Json).version
    if ($currentVersion -match '^(\d+)\.(\d+)\.(\d+)$') {
      $nextPatch = "$($Matches[1]).$($Matches[2]).$([int]$Matches[3] + 1)"
      $promptText = "Enter release version (current: $currentVersion, next patch: $nextPatch)"
    }
  } catch {
    # Keep the generic prompt when package.json cannot be read.
  }
  $Version = Read-Host $promptText
}

$Version = $Version.Trim()
if ($Version -notmatch '^\d+\.\d+\.\d+$') {
  throw "Invalid version format '$Version'. Expected X.Y.Z (e.g. 0.3.4)."
}

$repoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $repoRoot
try {
  $branch = ((& git rev-parse --abbrev-ref HEAD) | Out-String).Trim()
  if ($LASTEXITCODE -ne 0) { throw "Failed to detect current Git branch." }
  if ($branch -ne "main") {
    throw "Current branch is '$branch'. Switch to 'main' before releasing."
  }

  $dirty = & git status --porcelain
  if ($LASTEXITCODE -ne 0) { throw "Failed to check git status." }
  if ($dirty) {
    Write-Host "Uncommitted changes detected:" -ForegroundColor Red
    $dirty | ForEach-Object { Write-Host "  $_" }
    throw "Working tree is not clean. Commit or stash all changes first."
  }

  $tagName = "desktop-v$Version"
  $localTag = ((& git tag -l $tagName) | Out-String).Trim()
  if ($localTag -eq $tagName) {
    throw "Local tag '$tagName' already exists."
  }

  $remoteTag = (& git ls-remote --tags origin "refs/tags/$tagName")
  if ($LASTEXITCODE -ne 0) { throw "Failed to query remote tags on origin." }
  if ($remoteTag) {
    throw "Remote tag '$tagName' already exists on origin."
  }

  function Update-FileRegex {
    param(
      [string]$RelativePath,
      [string]$Pattern,
      [string]$Replacement,
      [int]$ExpectedMatches = 1
    )
    $fullPath = Join-Path $repoRoot $RelativePath
    $content = [System.IO.File]::ReadAllText($fullPath, [System.Text.UTF8Encoding]::new($false))
    $regex = [regex]::new($Pattern)
    $matches = $regex.Matches($content)
    if ($matches.Count -ne $ExpectedMatches) {
      throw "Expected $ExpectedMatches version match(es) in $RelativePath, found $($matches.Count)."
    }
    $updated = $regex.Replace($content, $Replacement)
    if (-not $DryRun) {
      [System.IO.File]::WriteAllText($fullPath, $updated, [System.Text.UTF8Encoding]::new($false))
    }
  }

  Update-FileRegex -RelativePath "package.json" `
    -Pattern '(?m)(^\s*"name": "temp-app",\r?\n\s*"version": ")[^"]+(")' `
    -Replacement "`${1}$Version`${2}" `
    -ExpectedMatches 1

  Update-FileRegex -RelativePath "package-lock.json" `
    -Pattern '(?m)(^\s*"name": "temp-app",\r?\n\s*"version": ")[^"]+(")' `
    -Replacement "`${1}$Version`${2}" `
    -ExpectedMatches 2

  Update-FileRegex -RelativePath "src-tauri\Cargo.toml" `
    -Pattern '(?m)(^name = "app"\r?\nversion = ")[^"]+(")' `
    -Replacement "`${1}$Version`${2}" `
    -ExpectedMatches 1

  Update-FileRegex -RelativePath "src-tauri\Cargo.lock" `
    -Pattern '(?m)(^\[\[package\]\]\r?\nname = "app"\r?\nversion = ")[^"]+(")' `
    -Replacement "`${1}$Version`${2}" `
    -ExpectedMatches 1

  if ($DryRun) {
    Write-Host "[DryRun] Version files validated for $Version; would commit, would push main, would push main:release, and would push tag $tagName."
    exit 0
  }

  $versionFiles = @("package.json", "package-lock.json", "src-tauri/Cargo.toml", "src-tauri/Cargo.lock")
  $hasDiff = & git status --porcelain -- @versionFiles
  if ($hasDiff) {
    & git add -- @versionFiles
    if ($LASTEXITCODE -ne 0) { throw "git add failed." }
    & git commit -m "chore(release): bump desktop app version to $Version"
    if ($LASTEXITCODE -ne 0) { throw "git commit failed." }
  } else {
    Write-Host "Version files already at $Version; skipping bump commit."
  }

  & git push origin main
  if ($LASTEXITCODE -ne 0) { throw "git push origin main failed." }

  & git push origin main:release
  if ($LASTEXITCODE -ne 0) {
    throw "git push origin main:release failed (fast-forward rejected or remote diverged). Aborting before creating/pushing tag $tagName. Reconcile 'release' with 'main' without --force and retry."
  }

  & git tag $tagName
  if ($LASTEXITCODE -ne 0) { throw "git tag $tagName failed." }

  & git push origin $tagName
  if ($LASTEXITCODE -ne 0) { throw "git push origin $tagName failed." }

  Write-Host "[OK] Pushed main, production web (release), and tag $tagName." -ForegroundColor Green
}
finally {
  Pop-Location
}
