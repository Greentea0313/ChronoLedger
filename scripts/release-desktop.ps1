param(
  [string]$Version = "",
  # R149 D10: comma-separated beta feature IDs to graduate without prompting (ready or not), or "none".
  [string]$Graduate = "",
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

  # R149 D10: ask which beta features to graduate to alpha before the version bump.
  # Messages stay in English: Windows PowerShell 5.1 misreads Korean in a UTF-8 script without BOM.
  $registryPath = "src/lib/beta-features.json"
  $registryFullPath = Join-Path $repoRoot $registryPath
  if (Test-Path $registryFullPath) {
    $registry = [System.IO.File]::ReadAllText($registryFullPath, [System.Text.UTF8Encoding]::new($false)) | ConvertFrom-Json

    # Another clone may have released since this one last fetched; an old tag would re-select held features.
    & git fetch --tags origin
    if ($LASTEXITCODE -ne 0) { throw "git fetch --tags origin failed. Cannot find the last release tag." }
    $lastTag = ((& git tag -l --merged HEAD --sort=-v:refname "desktop-v*") | Select-Object -First 1)
    if ($LASTEXITCODE -ne 0) { throw "Failed to list desktop release tags." }
    $previous = $null
    if ($lastTag) {
      $inTag = ((& git ls-tree --name-only $lastTag -- $registryPath) | Out-String).Trim()
      if ($LASTEXITCODE -ne 0) { throw "Failed to read $registryPath at $lastTag." }
      if ($inTag) {
        # Windows PowerShell decodes native output with the console code page (CP949 on Korean Windows),
        # which can swallow the closing quote after Korean text. Read git's UTF-8 output as UTF-8.
        $savedOutputEncoding = [Console]::OutputEncoding
        try {
          [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
          $previousText = (& git show "${lastTag}:$registryPath") | Out-String
          if ($LASTEXITCODE -ne 0) { throw "Failed to read $registryPath at $lastTag." }
        } finally {
          [Console]::OutputEncoding = $savedOutputEncoding
        }
        $previous = $previousText | ConvertFrom-Json
      }
    }

    # Every beta feature is a candidate, ready or not: the user decides at each release.
    $candidates = @()
    foreach ($prop in $registry.PSObject.Properties) {
      $entry = $prop.Value
      if ($entry.status -ne "beta") { continue }
      $isReady = ($entry.ready -eq $true)
      # Already beta and ready at the last release means it was held back then: list it, unselected.
      $held = $false
      if ($previous -and ($previous.PSObject.Properties.Name -contains $prop.Name)) {
        $before = $previous.($prop.Name)
        $held = ($before.status -eq "beta" -and $before.ready -eq $true)
      }
      # Default selection: ready and not held. Not-ready features are unselected until the user toggles them on.
      $candidates += [pscustomobject]@{ Id = $prop.Name; Ready = $isReady; Selected = ($isReady -and -not $held); Held = $held; Sql = $entry.sql }
    }

    $requested = @($Graduate.Split(",") | ForEach-Object { $_.Trim() } | Where-Object { $_ -and $_ -ne "none" })
    foreach ($id in $requested) {
      if (-not ($candidates.Id -contains $id)) { throw "'$id' is not a beta feature in $registryPath." }
    }

    if ($candidates.Count -gt 0) {
      if ($Graduate) {
        foreach ($candidate in $candidates) { $candidate.Selected = ($requested -contains $candidate.Id) }
      } else {
        $since = if ($lastTag) { "since $lastTag" } else { "(no previous desktop tag)" }
        Write-Host "Beta features that can graduate to alpha $since`:" -ForegroundColor Cyan
        Write-Host "(not-ready features can be included too; ready flag does not block graduation)"
        # Without an interactive console, never graduate by default.
        $interactive = -not [Console]::IsInputRedirected
        if (-not $interactive) {
          Write-Host "Non-interactive input: no beta feature will be graduated. Use -Graduate <ids> to choose." -ForegroundColor Yellow
          foreach ($candidate in $candidates) { $candidate.Selected = $false }
        }
        while ($interactive) {
          for ($i = 0; $i -lt $candidates.Count; $i++) {
            $mark = if ($candidates[$i].Selected) { "[x]" } else { "[ ]" }
            $state = if (-not $candidates[$i].Ready) { "  (not ready)" } elseif ($candidates[$i].Held) { "  (ready, held back at the last release)" } else { "  (ready)" }
            Write-Host ("  {0}. {1} {2}{3}" -f ($i + 1), $mark, $candidates[$i].Id, $state)
          }
          $answer = (Read-Host "Numbers to toggle (comma-separated), or Enter to continue").Trim()
          if (-not $answer) { break }
          foreach ($token in $answer.Split(",")) {
            $number = 0
            if ([int]::TryParse($token.Trim(), [ref]$number) -and $number -ge 1 -and $number -le $candidates.Count) {
              $candidates[$number - 1].Selected = -not $candidates[$number - 1].Selected
            } else {
              Write-Host "Ignored '$($token.Trim())'." -ForegroundColor Yellow
            }
          }
        }
      }

      $selected = @($candidates | Where-Object { $_.Selected })
      if ($selected.Count -gt 0) {
        $graduateIds = @($selected | ForEach-Object { $_.Id })
        foreach ($feature in $selected) {
          if (-not $feature.Ready) {
            Write-Host "WARNING: '$($feature.Id)' is marked ready: false but will graduate because you selected it." -ForegroundColor Yellow
          }
          if ($feature.Sql) {
            Write-Host "WARNING: '$($feature.Id)' depends on SQL '$($feature.Sql)'. Make sure it is applied to the production DB." -ForegroundColor Yellow
          }
        }
        if (-not $Graduate) {
          $confirm = Read-Host "Graduate to alpha (shown to all users): $($graduateIds -join ', '). Continue? (y/N)"
          if ($confirm.Trim().ToLowerInvariant() -ne "y") {
            throw "Release aborted: graduation was not confirmed. Nothing was changed."
          }
        }

        $registryText = [System.IO.File]::ReadAllText($registryFullPath, [System.Text.UTF8Encoding]::new($false))
        foreach ($id in $graduateIds) {
          $statusRegex = [regex]::new('("' + [regex]::Escape($id) + '"\s*:\s*\{[^{}]*?"status"\s*:\s*")beta(")')
          if ($statusRegex.Matches($registryText).Count -ne 1) {
            throw "Expected one status field for '$id' in $registryPath."
          }
          $registryText = $statusRegex.Replace($registryText, '${1}alpha${2}')
        }

        if ($DryRun) {
          Write-Host "[DryRun] Would set status to alpha for: $($graduateIds -join ', '); would run tsc, lint and Vitest, then commit."
        } else {
          # finally (not catch) so Ctrl+C during the checks also restores the registry.
          $graduationCommitted = $false
          try {
            [System.IO.File]::WriteAllText($registryFullPath, $registryText, [System.Text.UTF8Encoding]::new($false))
            foreach ($check in @(@("npx", "tsc", "--noEmit"), @("npm", "run", "lint"), @("npx", "vitest", "run"))) {
              Write-Host "Running $($check -join ' ')..."
              & $check[0] $check[1..($check.Count - 1)]
              if ($LASTEXITCODE -ne 0) { throw "'$($check -join ' ')' failed after graduating $($graduateIds -join ', ')." }
            }
            & git add -- $registryPath
            if ($LASTEXITCODE -ne 0) { throw "git add $registryPath failed." }
            & git commit -m "chore(release): graduate beta features to alpha ($($graduateIds -join ', '))"
            if ($LASTEXITCODE -ne 0) { throw "git commit for graduation failed." }
            $graduationCommitted = $true
          } finally {
            if (-not $graduationCommitted) {
              & git checkout HEAD -- $registryPath
              if ($LASTEXITCODE -eq 0) {
                Write-Host "Restored $registryPath. Nothing was committed or pushed." -ForegroundColor Red
              } else {
                Write-Host "Could not restore $registryPath. Run: git checkout HEAD -- $registryPath" -ForegroundColor Red
              }
            }
          }
        }
      }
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
