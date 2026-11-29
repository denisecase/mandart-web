# ============================================================
# update-engine.ps1
# ============================================================
# Updated: 2026-11-28
#
# WHAT: Install a published MandArt WebAssembly engine release.
#
# WHEN: Adopting a new version of the MandArt Rust engine.
#
# WHY: Keep engine development and application development
#      independent.
# WHY: Establish reproducible engine dependency versions.
# WHY: Support offline operation without runtime dependencies
#      on external artifact hosting.
#
# REQ: Download artifacts from an explicit GitHub Release.
# REQ: Verify SHA-256 checksums before installing artifacts.
# REQ: Verify engine and native reference version agreement.
# REQ: Preserve unrelated application files and artwork.
# REQ: Never modify downloaded computational artifacts.
# REQ: Never create Git commits or tags automatically.
#
# OBS: No local Rust repository or Rust toolchain is required.
# OBS: No GitHub CLI or additional PowerShell modules are required.
# OBS: The web application version is independent of the
#      computational engine version.
#
# RUN:
#   ./update-engine.ps1 -Version 0.2.0
#
# SKILLS: PowerShell, WebAssembly, dependency management,
#         artifact integrity, and reproducible software releases.
# ============================================================

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$')]
    [string]$Version
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# ============================================================
# === A) CONFIGURE ===
# ============================================================

# WHY: Resolve paths relative to this script rather than the
#      current working directory.
$repositoryRoot = $PSScriptRoot

$engineRepository = "denisecase/mandart-engine-rust"
$releaseTag = "v$Version"
$releaseUrl = "https://github.com/$engineRepository/releases/download/$releaseTag"

$packageDestination = Join-Path $repositoryRoot "public/pkg"
$referenceDestination = Join-Path $repositoryRoot `
    "tests/fixtures/numerical-agreement.json"

# REQ: Download the distribution and native reference results
#      from the same versioned release.
$releaseAssets = @(
    "mandart-wasm.zip"
    "numerical-agreement.json"
    "SHA256SUMS.txt"
)

# REQ: Install only the required distribution files.
# WHY: Preserve unrelated files in the destination directory.
$packageFiles = @(
    "mandart_wasm.js"
    "mandart_wasm_bg.wasm"
    "mandart_wasm.d.ts"
    "mandart_wasm_bg.wasm.d.ts"
    "package.json"
)

# WHY: Stage and validate all artifacts before modifying
#      the web application.
$temporaryDirectory = Join-Path `
    ([System.IO.Path]::GetTempPath()) `
    ("mandart-engine-" + [guid]::NewGuid().ToString())

$packageStagingDirectory = Join-Path $temporaryDirectory "pkg"

Write-Host ""
Write-Host "=== MandArt engine update ==="
Write-Host "Engine repository: $engineRepository"
Write-Host "Engine version:    $Version"
Write-Host "Release:           $releaseTag"
Write-Host ""

try {

    # ========================================================
    # === B) DOWNLOAD RELEASE ARTIFACTS ===
    # ========================================================

    Write-Host "=== Download release artifacts ==="

    New-Item -ItemType Directory `
        -Path $temporaryDirectory | Out-Null

    foreach ($asset in $releaseAssets) {

        $assetUrl = "$releaseUrl/$asset"
        $assetPath = Join-Path $temporaryDirectory $asset

        Write-Host "Downloading $asset..."

        Invoke-WebRequest `
            -Uri $assetUrl `
            -OutFile $assetPath

        if (-not (Test-Path $assetPath -PathType Leaf)) {
            throw "Download failed: $asset"
        }

        if ((Get-Item $assetPath).Length -eq 0) {
            throw "Downloaded artifact is empty: $asset"
        }
    }

    # ========================================================
    # === C) VERIFY RELEASE ARTIFACT CHECKSUMS ===
    # ========================================================

    Write-Host ""
    Write-Host "=== Verify SHA-256 checksums ==="

    $checksumPath = Join-Path `
        $temporaryDirectory "SHA256SUMS.txt"

    $checksums = @{}

    # REQ: Accept standard sha256sum output:
    #      <64-character SHA-256 hash>  <filename>
    #
    # OBS: A leading asterisk before the filename indicates
    #      binary-mode hashing and is also accepted.
    foreach ($line in (Get-Content $checksumPath)) {

        if ([string]::IsNullOrWhiteSpace($line)) {
            continue
        }

        if ($line -notmatch '^(?<hash>[a-fA-F0-9]{64})\s+\*?(?<file>.+)$') {
            throw "Invalid checksum entry: $line"
        }

        $filename = $Matches["file"]
        $hash = $Matches["hash"]

        if ($checksums.ContainsKey($filename)) {
            throw "Duplicate checksum entry: $filename"
        }

        $checksums[$filename] = $hash
    }

    $verifiedAssets = @(
        "mandart-wasm.zip"
        "numerical-agreement.json"
    )

    foreach ($asset in $verifiedAssets) {

        if (-not $checksums.ContainsKey($asset)) {
            throw "Missing checksum: $asset"
        }

        $assetPath = Join-Path $temporaryDirectory $asset

        $actualHash = (
            Get-FileHash $assetPath -Algorithm SHA256
        ).Hash

        $expectedHash = $checksums[$asset]

        if ($actualHash -ine $expectedHash) {
            throw "SHA-256 checksum mismatch: $asset"
        }

        Write-Host "PASS: $asset"
    }

    # ========================================================
    # === D) EXTRACT AND VERIFY WASM DISTRIBUTION ===
    # ========================================================

    Write-Host ""
    Write-Host "=== Verify WASM distribution ==="

    $archivePath = Join-Path `
        $temporaryDirectory "mandart-wasm.zip"

    Expand-Archive `
        -LiteralPath $archivePath `
        -DestinationPath $packageStagingDirectory

    # REQ: All distribution files must exist at the archive root.
    foreach ($file in $packageFiles) {

        $filePath = Join-Path $packageStagingDirectory $file

        if (-not (Test-Path $filePath -PathType Leaf)) {
            throw "Missing distribution file: $file"
        }

        if ((Get-Item $filePath).Length -eq 0) {
            throw "Empty distribution file: $file"
        }

        Write-Host "PASS: $file"
    }

    # ========================================================
    # === E) VERIFY ENGINE VERSION ===
    # ========================================================

    Write-Host ""
    Write-Host "=== Verify engine metadata ==="

    $packageMetadataPath = Join-Path `
        $packageStagingDirectory "package.json"

    $package = Get-Content $packageMetadataPath -Raw |
        ConvertFrom-Json

    if ($package.version -cne $Version) {
        throw "Expected engine version $Version; found $($package.version)"
    }

    Write-Host "PASS: Engine version $($package.version)"

    # ========================================================
    # === F) VERIFY NATIVE REFERENCE METADATA ===
    # ========================================================

    Write-Host ""
    Write-Host "=== Verify native reference results ==="

    $referenceSource = Join-Path `
        $temporaryDirectory "numerical-agreement.json"

    $reference = Get-Content $referenceSource -Raw |
        ConvertFrom-Json

    if ($reference.schema_version -ne 1) {
        throw "Unsupported reference schema version"
    }

    if ($reference.engine_version -cne $Version) {
        throw "Native reference version does not match $Version"
    }

    if ($reference.pixel_format -cne "RGBA8") {
        throw "Unsupported reference pixel format"
    }

    if ($reference.pixel_order -cne "row-major") {
        throw "Unsupported reference pixel ordering"
    }

    if (@($reference.fixtures).Count -eq 0 -or
        $null -eq $reference.fixtures) {
        throw "Native reference results contain no fixtures"
    }

    Write-Host "PASS: Reference schema version $($reference.schema_version)"
    Write-Host "PASS: Reference engine version $($reference.engine_version)"
    Write-Host "PASS: Pixel format $($reference.pixel_format)"
    Write-Host "PASS: Pixel order $($reference.pixel_order)"
    Write-Host "Reference target: $($reference.reference_target)"
    Write-Host "Reference fixtures: $(@($reference.fixtures).Count)"

    # ========================================================
    # === G) INSTALL VERIFIED ARTIFACTS ===
    # ========================================================

    Write-Host ""
    Write-Host "=== Install verified engine artifacts ==="

    New-Item -ItemType Directory `
        -Path $packageDestination `
        -Force | Out-Null

    New-Item -ItemType Directory `
        -Path (Split-Path $referenceDestination -Parent) `
        -Force | Out-Null

    # REQ: Install only explicitly identified distribution files.
    # OBS: Generated .gitignore files and unrelated artifacts
    #      are intentionally excluded.
    foreach ($file in $packageFiles) {

        $source = Join-Path $packageStagingDirectory $file
        $destination = Join-Path $packageDestination $file

        Copy-Item `
            -LiteralPath $source `
            -Destination $destination `
            -Force

        Write-Host "Installed: public/pkg/$file"
    }

    Copy-Item `
        -LiteralPath $referenceSource `
        -Destination $referenceDestination `
        -Force

    Write-Host "Installed: tests/fixtures/numerical-agreement.json"

    # ========================================================
    # === H) VERIFY INSTALLED ARTIFACTS ===
    # ========================================================

    Write-Host ""
    Write-Host "=== Verify installed artifacts ==="

    foreach ($file in $packageFiles) {

        $source = Join-Path $packageStagingDirectory $file
        $destination = Join-Path $packageDestination $file

        $sourceHash = (
            Get-FileHash $source -Algorithm SHA256
        ).Hash

        $destinationHash = (
            Get-FileHash $destination -Algorithm SHA256
        ).Hash

        if ($sourceHash -ne $destinationHash) {
            throw "Installed artifact mismatch: $file"
        }

        Write-Host "PASS: public/pkg/$file"
    }

    $referenceHash = (
        Get-FileHash $referenceDestination -Algorithm SHA256
    ).Hash

    if ($referenceHash -ine $checksums["numerical-agreement.json"]) {
        throw "Installed native reference results do not match"
    }

    Write-Host "PASS: tests/fixtures/numerical-agreement.json"

    # ========================================================
    # === I) REPORT RESULTS ===
    # ========================================================

    Write-Host ""
    Write-Host "=== Engine update complete ===" -ForegroundColor Green
    Write-Host ""
    Write-Host "Installed engine: $Version"
    Write-Host "Release source: $releaseUrl"
    Write-Host "Reference fixtures: $(@($reference.fixtures).Count)"
    Write-Host ""
    Write-Host "Next steps:"
    Write-Host "  npm test"
    Write-Host "  git status"
    Write-Host "  git diff --stat"
    Write-Host ""
    Write-Host "Record the adopted engine version in CHANGELOG.md."
}
finally {

    # ========================================================
    # === J) CLEAN UP TEMPORARY ARTIFACTS ===
    # ========================================================

    # WHY: Remove temporary downloads whether the update
    #      succeeds or fails.
    if (Test-Path $temporaryDirectory) {

        Remove-Item `
            -LiteralPath $temporaryDirectory `
            -Recurse `
            -Force
    }
}
