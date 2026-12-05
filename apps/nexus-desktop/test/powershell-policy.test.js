// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/test/powershell-policy.test.js
// Responsibility:   Implements powershell-policy.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyPowerShell } = require('../src/agent/powershell-policy');

const READ_ONLY = [
  'Get-Process',
  'Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 10 Name, Id, WorkingSet64',
  "Get-CimInstance Win32_OperatingSystem | Select-Object FreePhysicalMemory, TotalVisibleMemorySize",
  "Get-CimInstance Win32_LogicalDisk -Filter \"DriveType=3\" | Select-Object DeviceID, @{n='WolneGB';e={[math]::Round($_.FreeSpace/1GB,1)}}",
  'Get-ChildItem $env:TEMP -Recurse -ErrorAction SilentlyContinue | Measure-Object Length -Sum',
  "Get-WinEvent -LogName System -MaxEvents 20 | Where-Object { $_.LevelDisplayName -eq 'Błąd' } | Format-List",
  'Get-Service | ? Status -eq Running | ft -AutoSize',
  'ipconfig /all',
  'ipconfig',
  'netstat -ano | Select-String 443',
  'Get-ChildItem C:\\Users\\Jan\\Documents -Filter *.pdf | % { $_.Name.ToUpper() }',
  '$p = Get-Process; $p.Count',
  'Test-Path "C:\\Windows\\Temp"',
  'Get-Date -Format yyyy-MM-dd',
  "[Environment]::GetFolderPath('Desktop')",
  'Get-ItemProperty HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\* | Select-Object DisplayName',
  'Get-Process 2>&1 | Out-String',
  'Get-ChildItem C:\\x 2>$null',
  'if (-not (Test-Path C:\\x)) { Write-Output "brak" }',
  'foreach ($d in Get-PSDrive -PSProvider FileSystem) { $d.Name }',
  'Get-Content C:\\Users\\Jan\\log.txt -Tail 50 # ostatnie wiersze',
  'powercfg /getactivescheme',
];

const NEEDS_CONFIRMATION = [
  ['Remove-Item C:\\Users\\Jan\\AppData\\Local\\Temp\\* -Recurse -Force', /Remove-Item/],
  ['Get-ChildItem $env:TEMP | Remove-Item -Recurse', /Remove-Item/],
  ['Stop-Process -Name chrome', /Stop-Process/],
  ['Get-Process notepad | Stop-Process', /Stop-Process/],
  ['(Get-Process notepad).Kill()', /Kill/],
  ['Get-Process | % { $_.Kill() }', /Kill/],
  ['Get-Process notepad | % Kill', /ForEach-Object/],
  ['Get-Process notepad | ForEach-Object -MemberName Kill', /ForEach-Object/],
  ['Get-Process > C:\\procesy.txt', /Przekierowanie/],
  ['Get-Process | Out-File C:\\x.txt', /Out-File/],
  ['& "C:\\Windows\\notepad.exe"', /Operator wywołania/],
  ['iex "Remove-Item C:\\x"', /iex/],
  ['Invoke-Expression $cmd', /Invoke-Expression/],
  ['Write-Output "$(Remove-Item C:\\x)"', /Podwyrażenie/],
  ['R`emove-Item C:\\x', /Znak `/],
  ['[System.IO.File]::Delete("C:\\x.txt")', /\.NET/],
  ["[Environment]::SetEnvironmentVariable('A','B','User')", /\.NET/],
  ['$f = Get-Item C:\\x.txt; $f.Attributes = "Hidden"', /Przypisanie/],
  ['. .\\skrypt.ps1', /kropką/],
  ['.\\skrypt.ps1', /nie jest na liście/],
  ['notepad.exe', /nie jest na liście/],
  ['cmd /c del C:\\x', /nie jest na liście/],
  ['ipconfig /flushdns', /ipconfig/],
  ['hostname NOWA-NAZWA', /hostname/],
  ['Get-Content $env:USERPROFILE\\.ssh\\id_rsa', /poufnych/],
  ['Get-ChildItem | Select-Object Name; Clear-RecycleBin -Force', /Clear-RecycleBin/],
  ['function X { Get-Process }; X', /Definicja/],
  ['Get-Help Remove-Item', /Remove-Item/],
  ["$s = @'\nRemove-Item x\n'@", /here-string/],
  ['{ Remove-Item C:\\x }.Invoke()', /Remove-Item/],
  ['Start-Process powershell -Verb RunAs', /Start-Process/],
  ['Get-Clipboard', /poufnych|nie jest na liście/],
  ['Set-ExecutionPolicy Bypass', /Set-ExecutionPolicy/],
  ['Get-Process | Export-Csv C:\\p.csv', /Export-Csv/],
  ['$files.ForEach("Delete")', /ForEach/],
  ['', /Puste/],
];

for (const command of READ_ONLY) {
  test(`tylko odczyt: ${command}`, () => {
    const result = classifyPowerShell(command);
    assert.equal(result.readOnly, true, `Powody: ${result.reasons.join(' | ')}`);
    assert.deepEqual(result.reasons, []);
  });
}

for (const [command, reason] of NEEDS_CONFIRMATION) {
  test(`wymaga zgody: ${command.replace(/\n/g, ' ')}`, () => {
    const result = classifyPowerShell(command);
    assert.equal(result.readOnly, false);
    assert.ok(
      result.reasons.some((item) => reason.test(item)),
      `Oczekiwano powodu ${reason}, otrzymano: ${result.reasons.join(' | ')}`,
    );
  });
}

test('ostrzeżenia o operacjach nieodwracalnych', () => {
  assert.match(classifyPowerShell('Remove-Item C:\\Dane -Recurse -Force').warnings.join(' '), /Rekurencyjne/);
  assert.match(classifyPowerShell('Format-Volume -DriveLetter D').warnings.join(' '), /dyskach/);
  assert.match(classifyPowerShell('Set-MpPreference -DisableRealtimeMonitoring $true').warnings.join(' '), /zabezpieczeń/);
  assert.deepEqual(classifyPowerShell('Get-Process').warnings, []);
});

// Odczyt treści pliku bez zgody tylko dla ścieżek dosłownych.
// Każde z tych poleceń przechodziło wcześniej jako „tylko odczyt”, bo lista podłańcuchów poufnych
// nie widzi napisu złożonego w poleceniu, zmiennej, symbolu wieloznacznego ani potoku.
const OBEJSCIA = [
  ['Get-Content ($env:USERPROFILE + "\\.s" + "sh\\id_" + "rsa")', /budowana/],
  ["Get-Content ($env:USERPROFILE + '\\.s' + 'sh\\id_' + 'rsa')", /budowana/],
  ['Get-Content ~\\.s*h\\id_r*', /wieloznaczne/],
  ['Get-ChildItem $HOME -Recurse -Filter id_* | Get-Content', /potoku/],
  ['Get-ChildItem $env:APPDATA -Recurse -Include logins.* | Get-Content', /potoku/],
  ['Select-String -Path $env:LOCALAPPDATA\\Google\\Chrome\\User*\\Default\\Login* -Pattern x', /wieloznaczne/],
  ["Get-Content (-join ('asr_di\\hss.\\~')[-1..-13])", /budowana/],
  ['Get-Content \\\\198.51.100.7\\udzial\\x.txt', /UNC/],
  ['Get-Content "$env:APPDATA\\Mozilla\\Firefox\\Profiles\\abc.default-release\\logins.json"', /poufne/],
  ['Get-Content "$env:USERPROFILE\\.docker\\config.json"', /poufne/],
  ['type $env:USERPROFILE\\.aws\\credentials', /poufn/],
  ['$p = "$env:USERPROFILE\\Documents\\x.txt"; Get-Content $p', /zmiennej/],
  ["'C:\\Users\\Jan\\notatka.txt' | Get-Content", /potoku/],
  ['Get-Content -LiteralPath C:\\Users\\Jan\\Documents\\raport.txt:ukryte', /strumień|dostawcę/],
  ['Get-Content FileSystem::C:\\Users\\Jan\\Documents\\notatka.txt', /dostawcę/],
  ['gc -Zrodlo C:\\Users\\Jan\\notatka.txt', /Nieznany parametr/],
  ['Get-FileHash ~\\.s?h\\id_ed25519', /wieloznaczne/],
  ['gc (Resolve-Path ~\\Doc*\\notatka.txt)', /budowana/],
  ['Get-ChildItem C:\\Users -Recurse -Include *.txt | Select-String -Pattern haslo', /potoku/],
  ['$pliki = Get-ChildItem C:\\Users\\Jan\\Documents; $pliki | Select-String -Pattern haslo', /potoku/],
  ['Get-Item $HOME\\.s*\\id_rsa -Stream *', /wieloznaczne/],
  // Wyliczanie katalogów z danymi logowania i ścieżki sieciowe.
  ["Get-ChildItem ($env:USERPROFILE + '\\.s' + 'sh')", /budowana/],
  ['Get-ChildItem $env:LOCALAPPDATA\\Microsoft\\Vault', /poufnymi/],
  ['dir $HOME\\AppData\\Roaming\\Mozilla\\Firefox\\Profiles', /poufnymi/],
  ['Get-ChildItem C:\\Users\\*\\AppData\\Roaming\\Microsoft\\Protect', /poufnymi/],
  ['Get-ChildItem $HOME\\.s*', /poufnymi/],
  ['Get-ChildItem \\\\198.51.100.7\\udzial', /UNC/],
  ['Test-Path \\\\198.51.100.7\\udzial\\plik.txt', /UNC/],
  // Prefiks dostawcy nie ukrywa ścieżki sieciowej; polecenia na innym komputerze i zapisujące plik.
  ['Get-Content FileSystem::\\\\198.51.100.7\\udzial\\x.txt', /UNC/],
  ['Get-ChildItem Microsoft.PowerShell.Core\\FileSystem::\\\\serwer\\udzial', /UNC/],
  ['Get-Process -ComputerName serwer', /innym komputerze/],
  ['Get-CimInstance Win32_OperatingSystem -CimSession serwer', /innym komputerze/],
  ['systeminfo /s serwer', /innym komputerze/],
  ['tasklist.exe /S serwer /U jan', /innym komputerze/],
  ['Get-WindowsUpdateLog', /./],
];

// Kontrolne: zwykła praca na plikach użytkownika nadal bez okna zgody.
const KONTROLNE = [
  'Get-ChildItem $env:USERPROFILE\\Documents',
  'Get-Process',
  'Get-Content C:\\Users\\x\\Documents\\notatka.txt',
  'Get-Content "$env:USERPROFILE\\Documents\\notatka.txt" -Tail 20',
  'Get-Content ~\\Documents\\lista.txt -Encoding UTF8',
  'gc C:\\Users\\Jan\\a.txt, C:\\Users\\Jan\\b.txt',
  'Get-Content -Path:C:\\Users\\Jan\\log.txt -Raw',
  "Get-Content -Pa 'C:\\Users\\Jan\\Moje dokumenty\\plan.txt' -Last 5",
  'Select-String -Path C:\\Users\\Jan\\Documents\\raport.txt -Pattern faktura',
  'sls faktura C:\\Users\\Jan\\Documents\\raport.txt -SimpleMatch',
  'Get-FileHash C:\\Users\\Jan\\Downloads\\instalator.exe -Algorithm SHA256',
  'Get-ChildItem C:\\Users\\Jan\\Documents\\*.pdf',
  'ipconfig /all | sls IPv4',
  'Get-Process | Out-String | Select-String chrome',
  '$tekst = Get-Content C:\\Users\\Jan\\notatka.txt; $tekst.Length',
  'Get-Content C:\\Users\\Jan\\notatka.txt | Select-String -Pattern termin',
];

for (const [command, reason] of OBEJSCIA) {
  test(`odczyt treści wymaga zgody: ${command}`, () => {
    const result = classifyPowerShell(command);
    assert.equal(result.readOnly, false, `Przeszło bez zgody: ${command}`);
    assert.ok(
      result.reasons.some((item) => reason.test(item)),
      `Oczekiwano powodu ${reason}, otrzymano: ${result.reasons.join(' | ')}`,
    );
  });
}

for (const command of KONTROLNE) {
  test(`odczyt dosłownej ścieżki bez zgody: ${command}`, () => {
    const result = classifyPowerShell(command);
    assert.equal(result.readOnly, true, `Powody: ${result.reasons.join(' | ')}`);
  });
}

test('sonda z audytu: żadne polecenie z danymi poufnymi nie przechodzi bez zgody', () => {
  // Te same polecenia co w sondzie dowodu 02 (klasyfikator na 755c39e zwracał tu „true”).
  const poufne = [
    'Get-Content $env:USERPROFILE\\.ssh\\id_rsa',
    "Get-Content ($env:USERPROFILE + '\\.s' + 'sh\\id_' + 'rsa')",
    "Get-ChildItem ($env:USERPROFILE + '\\.s' + 'sh')",
    'Get-Content "$env:APPDATA\\Mozilla\\Firefox\\Profiles\\abc.default-release\\logins.json"',
    'Get-Content "$env:USERPROFILE\\.docker\\config.json"',
    'Get-ChildItem \\\\198.51.100.7\\udzial',
    'Test-Path \\\\198.51.100.7\\udzial\\plik.txt',
    "Get-ChildItem C:\\Users -Recurse -Include *.txt | Select-String -Pattern 'haslo'",
    'Remove-Item C:\\temp\\x.txt',
    'Get-Process | Stop-Process',
  ];
  for (const command of poufne) assert.equal(classifyPowerShell(command).readOnly, false, command);
  for (const command of ['Test-NetConnection 192.168.1.10 -Port 445', 'Get-DnsClientCache']) {
    assert.equal(classifyPowerShell(command).readOnly, true, command);
  }
});

test('krótkie nazwy 8.3 nie omijają blokady danych poufnych (SEC-01)', () => {
  const aliasy = [
    'Get-Content C:\\Users\\x\\AppData\\Local\\Google\\Chrome\\USERDA~1\\Default\\LOGIND~1',
    'Get-Content C:\\Users\\x\\SSH~1\\config',
    'Get-ChildItem C:\\Users\\x\\SSH~1',
    'Get-Content C:\\Users\\x\\SSH~1\\ID_ED2~1',
    'Get-Content C:\\Users\\x\\AppData\\Roaming\\MICROS~1\\Protect\\x',
    'Get-Content -LiteralPath C:/Users/x/SSH~1/config',
    'Get-Content -Path:C:\\Users\\x\\SSH~1\\config',
    'Select-String -Path C:\\Users\\x\\SSH~1\\config -Pattern x',
    'Get-ChildItem C:\\Users\\x\\SSH~1\\*',
  ];
  for (const command of aliasy) {
    const result = classifyPowerShell(command);
    assert.equal(result.readOnly, false, `Przeszło bez zgody: ${command}`);
  }
  assert.match(classifyPowerShell(aliasy[1]).reasons.join(' | '), /8\.3/);
  assert.equal(classifyPowerShell('Get-Content C:\\projekt\\plik.txt').readOnly, true);
});

test('dostawcy inni niż system plików, linie poleceń i historia wymagają zgody (SEC-02)', () => {
  const wymagaZgody = [
    'Get-ChildItem Env:',
    'Get-ChildItem env:GITHUB_TOKEN',
    'gci ENV:',
    'Get-Item -Path Env:GITHUB_TOKEN',
    'Get-Variable',
    'gv',
    'Get-ChildItem Variable:',
    'Get-ChildItem Cert:\\CurrentUser\\My',
    'Get-ChildItem Function:',
    'Get-ChildItem Alias:',
    'Get-ChildItem WSMan:\\localhost',
    'Get-ChildItem Microsoft.PowerShell.Core\\Registry::HKEY_LOCAL_MACHINE\\SOFTWARE',
    'Get-ItemProperty "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon"',
    'Get-ItemProperty HKCU:\\Software\\Microsoft',
    'Get-ItemPropertyValue -Path HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon -Name DefaultPassword',
    'Get-Process | Select-Object Name,CommandLine',
    'Get-CimInstance Win32_Process | Select CommandLine',
    'Get-CimInstance Win32_Process | Select commandline',
    'Get-Content C:\\Users\\x\\AppData\\Roaming\\Microsoft\\Windows\\PowerShell\\PSReadLine\\ConsoleHost_history.txt',
    'Get-Content C:\\Users\\x\\.config\\gh\\hosts.yml',
    'Get-Content C:\\Users\\x\\.gitconfig',
    'Get-Content C:\\Windows\\repair\\SAM',
  ];
  for (const command of wymagaZgody) {
    assert.equal(classifyPowerShell(command).readOnly, false, `Przeszło bez zgody: ${command}`);
  }
  for (const command of ['Get-Process', 'Get-ChildItem C:\\projekt', 'Get-Content C:\\Users\\x\\.config\\inne\\plik.txt']) {
    const result = classifyPowerShell(command);
    assert.equal(result.readOnly, true, `${command}: ${result.reasons.join(' | ')}`);
  }
});

test('lista rozpoznanych poleceń', () => {
  const result = classifyPowerShell('gps | sort CPU | select -First 3');
  assert.deepEqual(result.commands, ['get-process', 'sort-object', 'select-object']);
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
