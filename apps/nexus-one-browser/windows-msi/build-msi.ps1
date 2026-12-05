# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/windows-msi/build-msi.ps1
# Responsibility:   Implements build-msi.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl

<#
.SYNOPSIS
Buduje instalator MSI Nexus One dla organizacji z instalatora przeglądarki (mini_installer.exe) i instalatora aktualizatora (UpdaterSetup.exe).

.DESCRIPTION
Uruchamiany na runnerze Windows z WiX Toolset 4 (wix.exe) i, do podpisu, signtool.exe. Wersja MSI to
MAJOR.(PATCH-1000).BUILD z pliku VERSION: MSI porównuje tylko trzy pierwsze pola wersji, a numer wydania
Nexus (PATCH-1000) mieści się w polu drugim, więc kolejne wydania na tej samej bazie Chromium podnoszą wersję.
Podpis (Authenticode) wymaga certyfikatu w magazynie runnera; bez parametru -OdciskCertyfikatu MSI zostaje
niepodpisany.

.PARAMETER InstalatorPrzegladarki  Ścieżka mini_installer.exe z budowy win-x64.
.PARAMETER InstalatorAktualizatora Ścieżka UpdaterSetup.exe z budowy win-x64 (bez oznaczenia; osadzany w MSI, ADR-0076).
.PARAMETER PlikWersji              Ścieżka overrides/chrome/VERSION.
.PARAMETER Wyjscie                 Katalog wynikowy (domyślnie bieżący).
.PARAMETER OdciskCertyfikatu       Odcisk SHA-1 certyfikatu podpisu kodu; pusty — bez podpisu.
.PARAMETER ServerZnacznikaCzasu    Serwer znacznika czasu RFC 3161 (wymagany przy podpisie).
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$InstalatorPrzegladarki,
    [Parameter(Mandatory)][string]$InstalatorAktualizatora,
    [Parameter(Mandatory)][string]$PlikWersji,
    [string]$Wyjscie = (Get-Location).Path,
    [string]$OdciskCertyfikatu = '',
    [string]$ServerZnacznikaCzasu = ''
)

$ErrorActionPreference = 'Stop'

function Read-VersionField([string[]]$Lines, [string]$Name) {
    $line = $Lines | Where-Object { $_ -match "^$Name=(\d+)$" } | Select-Object -First 1
    if (-not $line) { throw "Brak pola $Name w $PlikWersji." }
    return [int]($line -replace "^$Name=", '')
}

if (-not (Test-Path -LiteralPath $InstalatorPrzegladarki -PathType Leaf)) {
    throw "Nie znaleziono instalatora przeglądarki: $InstalatorPrzegladarki"
}
if (-not (Test-Path -LiteralPath $InstalatorAktualizatora -PathType Leaf)) {
    throw "Nie znaleziono instalatora aktualizatora: $InstalatorAktualizatora"
}
$lines = Get-Content -LiteralPath $PlikWersji
$major = Read-VersionField $lines 'MAJOR'
$minor = Read-VersionField $lines 'MINOR'
$build = Read-VersionField $lines 'BUILD'
$patch = Read-VersionField $lines 'PATCH'
$wydanie = $patch - 1000
if ($wydanie -lt 1 -or $wydanie -gt 255) { throw "PATCH $patch poza zakresem 1001-1255 wersji MSI." }
if ($major -gt 255 -or $build -gt 65535) { throw 'MAJOR albo BUILD poza zakresem wersji MSI.' }

$wersjaMsi = "$major.$wydanie.$build"
$wersjaPrzegladarki = "$major.$minor.$build.$patch"
$sciezkaMsi = Join-Path $Wyjscie "nexus-one-$wersjaPrzegladarki-x64.msi"

& wix build -arch x64 -culture pl-PL `
    -d "ProductVersion=$wersjaMsi" `
    -d "WersjaPrzegladarki=$wersjaPrzegladarki" `
    -d "InstalatorPrzegladarki=$InstalatorPrzegladarki" `
    -d "InstalatorAktualizatora=$InstalatorAktualizatora" `
    -o $sciezkaMsi (Join-Path $PSScriptRoot 'nexus-one.wxs')
if ($LASTEXITCODE -ne 0) { throw "wix build zakończył się kodem $LASTEXITCODE." }

if ($OdciskCertyfikatu) {
    if (-not $ServerZnacznikaCzasu) { throw 'Podpis wymaga parametru -ServerZnacznikaCzasu.' }
    & signtool sign /sha1 $OdciskCertyfikatu /fd sha256 /tr $ServerZnacznikaCzasu /td sha256 $sciezkaMsi
    if ($LASTEXITCODE -ne 0) { throw "signtool zakończył się kodem $LASTEXITCODE." }
}

$skrot = (Get-FileHash -LiteralPath $sciezkaMsi -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -LiteralPath "$sciezkaMsi.sha256" -Value "$skrot  $(Split-Path -Leaf $sciezkaMsi)" -Encoding ascii
Write-Output $sciezkaMsi

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
