param(
  # Skips the version prompt. Without it, the script suggests a version from the release notes (R177).
  [Parameter(Position = 0)]
  [string]$Version = "",
  # R149 D10: comma-separated beta feature IDs to graduate without prompting (ready or not), or "none".
  [string]$Graduate = "",
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"

$versionPattern = '^\d+\.\d+\.\d+$'
$Version = $Version.Trim()
$versionGiven = [bool]$Version
$interactive = -not [Console]::IsInputRedirected
if ($versionGiven -and $Version -notmatch $versionPattern) {
  throw "Invalid version format '$Version'. Expected X.Y.Z (e.g. 0.3.4)."
}
if (-not $versionGiven -and -not $interactive -and -not $DryRun) {
  throw "Non-interactive input: pass the version, e.g. release.bat 0.3.4."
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
  # Files change only after the version is confirmed below, so stopping before that leaves nothing behind.
  # Messages stay in English: Windows PowerShell 5.1 misreads Korean in a UTF-8 script without BOM.
  $registryPath = "src/lib/beta-features.json"
  $registryFullPath = Join-Path $repoRoot $registryPath
  $graduateIds = @()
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
      }
    }
  }

  # R177: suggest the version from the release notes. Node prints the Korean preview straight to the console;
  # only the ASCII version is captured here.
  $notesScript = "scripts/release-notes.mjs"
  $graduatingArg = "--graduating=$($graduateIds -join ',')"
  Write-Host ""
  & node $notesScript preview $graduatingArg
  $previewExit = $LASTEXITCODE
  if ($previewExit -ne 0 -and $previewExit -ne 3) { throw "Failed to preview release notes." }
  if ($previewExit -eq 3) {
    Write-Host "WARNING: there are feat commits but no release note goes out. If users can see the change, add a note to src/lib/release-notes.json first. Admin-only or beta-only changes need no note." -ForegroundColor Yellow
    if (-not $versionGiven -and $interactive) {
      $confirm = Read-Host "Continue without a release note? (y/N)"
      if ($confirm.Trim().ToLowerInvariant() -ne "y") {
        throw "Release aborted: add the release note, commit it and run again. Nothing was changed."
      }
    }
  }

  $currentVersion = ([System.IO.File]::ReadAllText((Join-Path $repoRoot "package.json"), [System.Text.UTF8Encoding]::new($false)) | ConvertFrom-Json).version
  $suggested = ((& node $notesScript next-version $graduatingArg) | Out-String).Trim()
  if ($LASTEXITCODE -ne 0 -or $suggested -notmatch $versionPattern) { throw "Failed to suggest the next version." }

  if ($versionGiven) {
    if ($Version -ne $suggested) {
      Write-Host "WARNING: $Version differs from the suggested version $suggested." -ForegroundColor Yellow
    }
  } elseif (-not $interactive) {
    $Version = $suggested
  } else {
    while (-not $Version) {
      $answer = (Read-Host "Release version (current: $currentVersion). Press Enter for $suggested, or type X.Y.Z").Trim()
      if (-not $answer) { $answer = $suggested }
      if ($answer -notmatch $versionPattern) {
        Write-Host "Invalid version format '$answer'. Expected X.Y.Z (e.g. 0.3.4)." -ForegroundColor Yellow
        continue
      }
      if ([version]$answer -lt [version]$suggested) {
        $reason = "the number would go backwards or be reused"
        if ([version]$answer -gt [version]$currentVersion -and ([version]$suggested).Minor -ne ([version]$currentVersion).Minor) {
          $reason = "this release adds a new screen or tab (newScreen) or a notice, which raises the middle number"
        }
        Write-Host "WARNING: $answer is lower than the suggested $suggested`: $reason." -ForegroundColor Yellow
        if ((Read-Host "Use $answer anyway? (y/N)").Trim().ToLowerInvariant() -ne "y") { continue }
      }
      $Version = $answer
    }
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

  # Check before anything is written that the notes can be recorded under this version.
  & node $notesScript stamp $Version $graduatingArg --dry-run
  if ($LASTEXITCODE -ne 0) { throw "Release notes cannot be recorded as $Version. Nothing was changed." }

  if ($graduateIds.Count -gt 0) {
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

  $versionFiles = @("package.json", "package-lock.json", "src-tauri/Cargo.toml", "src-tauri/Cargo.lock", "src/lib/release-notes.json")
  # finally (not catch) so Ctrl+C or a failed check also restores the files.
  $bumpFinished = $false
  try {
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
      Write-Host "[DryRun] Version files validated for $Version; would record release notes, would commit, would push main, would push main:release, and would push tag $tagName."
      exit 0
    }

    & node $notesScript stamp $Version $graduatingArg
    if ($LASTEXITCODE -ne 0) { throw "Failed to record release notes for $Version." }
    if (& git status --porcelain -- "src/lib/release-notes.json") {
      & npx vitest run src/lib/release-notes.test.ts
      if ($LASTEXITCODE -ne 0) { throw "Release notes check failed after recording $Version." }
    }

    $hasDiff = & git status --porcelain -- @versionFiles
    if ($hasDiff) {
      & git add -- @versionFiles
      if ($LASTEXITCODE -ne 0) { throw "git add failed." }
      & git commit -m "chore(release): bump desktop app version to $Version"
      if ($LASTEXITCODE -ne 0) { throw "git commit failed." }
    } else {
      Write-Host "Version files already at $Version; skipping bump commit."
    }
    $bumpFinished = $true
  } finally {
    if (-not $bumpFinished -and -not $DryRun) {
      & git checkout HEAD -- @versionFiles
      if ($LASTEXITCODE -eq 0) {
        Write-Host "Restored version files and release notes. Nothing was pushed." -ForegroundColor Red
      } else {
        Write-Host "Could not restore version files. Run: git checkout HEAD -- $($versionFiles -join ' ')" -ForegroundColor Red
      }
      if ($graduateIds.Count -gt 0) {
        Write-Host "The graduation commit ($($graduateIds -join ', ')) is still on local main, not pushed. Run again to finish the release, or undo it with: git revert HEAD" -ForegroundColor Yellow
      }
    }
  }

  & git push origin main
  if ($LASTEXITCODE -ne 0) { throw "git push origin main failed." }

  & git push origin main:release
  if ($LASTEXITCODE -ne 0) {
    throw "git push origin main:release failed (fast-forward rejected or remote diverged). Aborting before creating/pushing tag $tagName. Reconcile 'release' with 'main' without --force and retry."
  }

  # The tag is the last step: main and release are already pushed and are never rolled back (no force push).
  # If tagging or the tag push fails (or Ctrl+C), remove only the tag this run created so a retry is not blocked.
  # The tag did not exist locally or on origin at the start of this run, so any copy of it now belongs to this run.
  $tagCreated = $false
  $tagPushed = $false
  try {
    & git tag $tagName
    if ($LASTEXITCODE -ne 0) { throw "git tag $tagName failed." }
    $tagCreated = $true

    & git push origin $tagName
    if ($LASTEXITCODE -ne 0) { throw "git push origin $tagName failed." }
    $tagPushed = $true
  } finally {
    if (-not $tagPushed) {
      # A rollback problem must not hide the original error, so report instead of throwing here.
      if ($tagCreated) {
        & git tag -d $tagName
        if ($LASTEXITCODE -eq 0) {
          Write-Host "Rolled back local tag $tagName." -ForegroundColor Yellow
        } else {
          Write-Host "Could not delete local tag $tagName. Run: git tag -d $tagName" -ForegroundColor Red
        }
      }
      # A failed push can still have reached origin (e.g. the connection dropped after it was accepted).
      $remoteNow = (& git ls-remote --tags origin "refs/tags/$tagName")
      if ($LASTEXITCODE -ne 0) {
        Write-Host "Could not check origin for tag $tagName. If it exists, delete it with: git push origin :refs/tags/$tagName" -ForegroundColor Red
      } elseif ($remoteNow) {
        Write-Host "Tag $tagName exists on origin. It may already have started the desktop build workflow; deleting it does not cancel a running build." -ForegroundColor Yellow
        $deleteRemote = $false
        if (-not [Console]::IsInputRedirected) {
          $deleteRemote = ((Read-Host "Delete remote tag $tagName from origin? (y/N)").Trim().ToLowerInvariant() -eq "y")
        }
        if ($deleteRemote) {
          & git push origin ":refs/tags/$tagName"
          if ($LASTEXITCODE -eq 0) {
            Write-Host "Deleted remote tag $tagName." -ForegroundColor Yellow
          } else {
            Write-Host "Could not delete remote tag. Run: git push origin :refs/tags/$tagName" -ForegroundColor Red
          }
        } else {
          Write-Host "Remote tag kept. To delete it: git push origin :refs/tags/$tagName" -ForegroundColor Yellow
        }
      }
      Write-Host "main and release were already pushed and are unchanged. Re-run with the same version to retry; the bump commit is skipped." -ForegroundColor Yellow
    }
  }

  Write-Host "[OK] Pushed main, production web (release), and tag $tagName." -ForegroundColor Green
}
finally {
  Pop-Location
}
