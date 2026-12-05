// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/src/agent/powershell-policy.js
// Responsibility:   Implements powershell-policy.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
// Klasyfikacja poleceń PowerShell: „tylko odczyt” (wykonanie od razu) albo „wymaga zgody”.
// Zasada: domyślnie zgoda. Bez niej przechodzi wyłącznie polecenie, w którym każde wywołanie
// jest na białej liście, a składnia nie pozwala uruchomić niczego innego (wywołania metod,
// operator &, przekierowania, podwyrażenia w napisach, zaciemnianie znakiem `).
//
// Odczyt treści plików (Get-Content, Select-String, Get-FileHash, Get-Item -Stream) bez zgody
// tylko wtedy, gdy każda ścieżka jest dosłowna: bez napisu budowanego w poleceniu, zmiennej
// pośredniej, potoku, symboli wieloznacznych, ścieżki sieciowej i dostawcy — i nie wskazuje
// danych poufnych (isSensitivePath). Sama lista podłańcuchów poufnych przepuszcza
// `Get-Content ($env:USERPROFILE + '\.s' + 'sh\id_' + 'rsa')` i profile przeglądarek pod
// $env:APPDATA.

const { hasShortNameAlias, isSensitivePath } = require('./paths');

const READ_ONLY_CMDLETS = new Set(
  [
    'Get-Acl', 'Get-AppxPackage', 'Get-BitLockerVolume', 'Get-ChildItem', 'Get-CimClass', 'Get-CimInstance',
    'Get-Command', 'Get-ComputerInfo', 'Get-Counter', 'Get-Culture', 'Get-Date', 'Get-Disk',
    'Get-DnsClientCache', 'Get-DnsClientServerAddress', 'Get-EventLog', 'Get-FileHash', 'Get-Help',
    'Get-HotFix', 'Get-Host', 'Get-Item', 'Get-ItemProperty', 'Get-ItemPropertyValue', 'Get-LocalGroup',
    'Get-LocalGroupMember', 'Get-LocalUser', 'Get-Location', 'Get-Member', 'Get-Module', 'Get-MpComputerStatus',
    'Get-MpThreatDetection', 'Get-NetAdapter', 'Get-NetAdapterStatistics', 'Get-NetConnectionProfile',
    'Get-NetFirewallProfile', 'Get-NetIPAddress', 'Get-NetIPConfiguration', 'Get-NetRoute',
    'Get-NetTCPConnection', 'Get-NetUDPEndpoint', 'Get-Package', 'Get-Partition', 'Get-PhysicalDisk',
    'Get-PnpDevice', 'Get-Printer', 'Get-PSDrive', 'Get-PSProvider', 'Get-Process', 'Get-ScheduledTask',
    'Get-ScheduledTaskInfo', 'Get-Service', 'Get-SmbShare', 'Get-StartApps', 'Get-StorageReliabilityCounter',
    'Get-TimeZone', 'Get-Uptime', 'Get-Volume', 'Get-WinEvent',
    'Get-WmiObject', 'Get-WULastInstallationDate', 'ConvertFrom-Json', 'ConvertTo-Csv', 'ConvertTo-Html',
    'ConvertTo-Json', 'Format-List', 'Format-Table', 'Format-Wide', 'ForEach-Object', 'Group-Object',
    'Join-Path', 'Measure-Object', 'Out-Null', 'Out-String', 'Resolve-DnsName', 'Resolve-Path', 'Select-Object',
    'Select-String', 'Sort-Object', 'Split-Path', 'Test-Connection', 'Test-NetConnection', 'Test-Path',
    'Where-Object', 'Write-Output',
  ].map((name) => name.toLowerCase()),
);

const ALIASES = {
  ls: 'get-childitem', dir: 'get-childitem', gci: 'get-childitem', cat: 'get-content', gc: 'get-content',
  type: 'get-content', ps: 'get-process', gps: 'get-process', gsv: 'get-service', gi: 'get-item',
  gp: 'get-itemproperty', gpv: 'get-itempropertyvalue', gcim: 'get-ciminstance', gwmi: 'get-wmiobject',
  select: 'select-object', where: 'where-object', '?': 'where-object', sort: 'sort-object',
  group: 'group-object', measure: 'measure-object', foreach: 'foreach-object', '%': 'foreach-object',
  ft: 'format-table', fl: 'format-list', fw: 'format-wide', sls: 'select-string', pwd: 'get-location',
  gl: 'get-location', echo: 'write-output', write: 'write-output', gcm: 'get-command', gm: 'get-member',
  rvpa: 'resolve-path', tnc: 'test-netconnection', gdr: 'get-psdrive', gv: 'get-variable',
};

// Get-Content osobno: czytanie plików jest dozwolone, ale nie plików z danymi logowania (niżej).
READ_ONLY_CMDLETS.add('get-content');

// Programy konsolowe tylko do odczytu; wartość: dozwolone argumenty (null = dowolne).
const READ_ONLY_PROGRAMS = {
  ipconfig: new Set(['/all', '/displaydns']),
  netstat: null,
  ping: null,
  tracert: null,
  pathping: null,
  nslookup: null,
  systeminfo: null,
  whoami: null,
  hostname: new Set(),
  tasklist: null,
  driverquery: null,
  getmac: null,
  powercfg: new Set([
    '/l', '/list', '/q', '/query', '/a', '/availablesleepstates', '/getactivescheme', '/requests', '/lastwake',
  ]),
};

const KEYWORDS = new Set([
  'if', 'else', 'elseif', 'switch', 'foreach', 'for', 'while', 'do', 'until', 'try', 'catch', 'finally',
  'return', 'break', 'continue', 'in', 'begin', 'process', 'end', 'param', 'exit',
]);
const DEFINITION_KEYWORDS = new Set(['function', 'filter', 'workflow', 'class', 'enum', 'trap', 'configuration']);

// Metody bez skutków ubocznych (napisy, daty, odczyt rejestru).
const SAFE_METHODS = new Set(
  [
    'ToString', 'Trim', 'TrimStart', 'TrimEnd', 'ToUpper', 'ToLower', 'ToUpperInvariant', 'ToLowerInvariant',
    'Substring', 'Split', 'Replace', 'Contains', 'StartsWith', 'EndsWith', 'IndexOf', 'LastIndexOf', 'PadLeft',
    'PadRight', 'GetType', 'Equals', 'CompareTo', 'ToShortDateString', 'ToLongDateString', 'ToShortTimeString',
    'AddDays', 'AddHours', 'AddMinutes', 'AddSeconds', 'AddMonths', 'AddYears', 'ToLocalTime', 'ToUniversalTime',
    'GetValue', 'GetValueNames', 'GetSubKeyNames', 'GetString', 'GetBytes', 'Normalize', 'Insert', 'Remove',
    'Where',
  ].map((name) => name.toLowerCase()),
);
// Remove/Insert działają na napisach i listach w pamięci; treść .Where({…}) jest sprawdzana
// jak każde inne polecenie. Metoda .ForEach('Nazwa') wywołuje dowolną metodę, więc jej tu nie ma.

const SAFE_STATIC = {
  math: null,
  datetime: new Set(['now', 'today', 'utcnow', 'parse', 'daysinmonth', 'isleapyear']),
  timespan: new Set(['fromseconds', 'fromminutes', 'fromhours', 'fromdays', 'frommilliseconds']),
  string: new Set(['join', 'isnullorempty', 'isnullorwhitespace', 'format', 'concat', 'empty']),
  environment: new Set([
    'osversion', 'machinename', 'username', 'userdomainname', 'processorcount', 'is64bitoperatingsystem',
    'tickcount', 'tickcount64', 'getfolderpath', 'getenvironmentvariable', 'getenvironmentvariables',
    'getlogicaldrives', 'systemdirectory', 'version', 'newline',
  ]),
  'io.path': new Set([
    'getfilename', 'getextension', 'getdirectoryname', 'combine', 'getfilenamewithoutextension', 'gettemppath',
    'getfullpath',
  ]),
  'io.driveinfo': new Set(['getdrives']),
  'net.dns': new Set(['gethostname', 'gethostentry', 'gethostaddresses']),
  convert: new Set(['tostring', 'toint32', 'toint64', 'todouble', 'tobase64string', 'frombase64string']),
  'text.encoding': new Set(['utf8', 'unicode', 'ascii', 'default']),
};

// Czasowniki poleceń zmieniających stan – takie słowo nawet jako argument wymaga zgody.
const CHANGING_VERBS = new Set(
  [
    'add', 'block', 'clear', 'close', 'compress', 'copy', 'disable', 'dismount', 'edit', 'enable', 'enter',
    'exit', 'expand', 'export', 'format', 'grant', 'import', 'initialize', 'install', 'invoke', 'lock', 'mount',
    'move', 'new', 'optimize', 'out', 'protect', 'publish', 'push', 'pop', 'register', 'remove', 'rename',
    'repair', 'reset', 'resize', 'restart', 'restore', 'resume', 'revoke', 'save', 'send', 'set', 'start',
    'stop', 'suspend', 'sync', 'tee', 'unblock', 'uninstall', 'unlock', 'unprotect', 'unregister', 'update',
    'use', 'wait', 'write',
  ],
);

const SENSITIVE = [
  '.ssh', 'id_rsa', 'id_ed25519', 'id_ecdsa', '.gnupg', '.kdbx', 'login data', 'web data', 'cookies',
  'credentials', 'microsoft\\protect', 'microsoft\\vault', '.pfx', '.p12', '.pem', 'wallet.dat',
  '.git-credentials', '_netrc', '.netrc', 'system32\\config', 'klucz-urzadzenia', 'get-clipboard',
  'consolehost_history',
  // Linie poleceń procesów (Get-Process / Win32_Process) często zawierają hasła i tokeny w argumentach.
  'commandline',
];

const DANGER = [
  [/format-volume|clear-disk|initialize-disk|remove-partition|\bdiskpart\b/i, 'Operacje na dyskach i partycjach mogą usunąć dane.'],
  [/\bbcdedit\b|\bbootrec\b/i, 'Zmiana konfiguracji rozruchu systemu.'],
  [/vssadmin\s+delete|wbadmin\s+delete|disable-computerrestore/i, 'Usuwanie kopii zapasowych lub punktów przywracania.'],
  [/remove-item[^|;]*-recurse|\b(rd|rmdir)\s+\/s|\bdel\s+\/s|\bri\b[^|;]*-r/i, 'Rekurencyjne usuwanie plików i katalogów.'],
  [/\breg(\.exe)?\s+(delete|add|import)|remove-itemproperty|set-itemproperty|new-itemproperty/i, 'Zmiany w rejestrze systemu.'],
  [/set-executionpolicy|set-mppreference|add-mppreference|netsh\s+advfirewall|set-netfirewall|disable-netfirewall/i, 'Osłabienie zabezpieczeń systemu (Defender, zapora, zasady wykonywania).'],
  [/stop-computer|restart-computer|\bshutdown(\.exe)?\b/i, 'Wyłączenie lub ponowne uruchomienie komputera.'],
  [/\btakeown\b|\bicacls\b|set-acl/i, 'Zmiana właściciela lub uprawnień plików.'],
  [/remove-appxpackage|uninstall-package|\bmsiexec\b[^|;]*\/x/i, 'Odinstalowanie programów.'],
  [/invoke-webrequest|invoke-restmethod|\biwr\b|\birm\b|downloadstring|downloadfile|start-bitstransfer|\bcurl\b|\bwget\b/i, 'Pobieranie danych z internetu.'],
];

const QUOTES_SINGLE = new Set(["'", '‘', '’', '‚', '‛']);
const QUOTES_DOUBLE = new Set(['"', '“', '”', '„']);
const WORD_STOP = new Set([' ', '\t', '\r', '\n', '|', ';', '(', ')', '{', '}', '=', ',', '`', '$', '<', '>', '&']);

function tokenize(source) {
  const tokens = [];
  const flags = new Set();
  const src = source;
  let i = 0;
  let start = 0;
  const push = (t, v, extra = {}) => tokens.push({ t, v, pos: start, ...extra });
  // Koniec tokenu (`end`) to miejsce, w którym zaczyna się następny krok pętli: tokeny bez
  // odstępu między sobą (`$env:USERPROFILE\.ssh`) są jednym argumentem polecenia.
  const domknij = () => {
    for (let k = tokens.length - 1; k >= 0 && tokens[k].end === undefined; k -= 1) tokens[k].end = i;
  };
  while (i < src.length) {
    domknij();
    start = i;
    const c = src[i];
    const next = src[i + 1];
    if (c === ' ' || c === '\t' || c === '\r') {
      i += 1;
    } else if (c === '\n') {
      push('op', ';');
      i += 1;
    } else if (c === '<' && next === '#') {
      const end = src.indexOf('#>', i + 2);
      i = end < 0 ? src.length : end + 2;
    } else if (c === '#') {
      while (i < src.length && src[i] !== '\n') i += 1;
    } else if (c === '@' && (QUOTES_SINGLE.has(next) || QUOTES_DOUBLE.has(next))) {
      flags.add('herestring');
      domknij();
      return { tokens, flags };
    } else if (QUOTES_SINGLE.has(c)) {
      let value = '';
      i += 1;
      while (i < src.length) {
        if (QUOTES_SINGLE.has(src[i])) {
          if (QUOTES_SINGLE.has(src[i + 1])) {
            value += "'";
            i += 2;
            continue;
          }
          break;
        }
        value += src[i];
        i += 1;
      }
      i += 1;
      push('str', value, { callNext: src[i] === '.', quote: 'single' });
    } else if (QUOTES_DOUBLE.has(c)) {
      let value = '';
      i += 1;
      while (i < src.length && !QUOTES_DOUBLE.has(src[i])) {
        if (src[i] === '`') {
          value += src[i + 1] || '';
          i += 2;
          continue;
        }
        if (src[i] === '$' && src[i + 1] === '(') flags.add('subexpression');
        value += src[i];
        i += 1;
      }
      i += 1;
      push('str', value, { quote: 'double' });
    } else if (c === '`') {
      flags.add('backtick');
      i += 2;
    } else if (c === '$') {
      if (next === '(') {
        push('op', '$(');
        i += 2;
        continue;
      }
      let name = '$';
      i += 1;
      if (src[i] === '{') {
        const end = src.indexOf('}', i);
        name += src.slice(i, end < 0 ? src.length : end + 1);
        i = end < 0 ? src.length : end + 1;
      } else {
        while (i < src.length && /[\w:?^$]/.test(src[i])) {
          name += src[i];
          i += 1;
        }
      }
      while (src[i] === '.' && /[A-Za-z_]/.test(src[i + 1] || '')) {
        name += '.';
        i += 1;
        while (i < src.length && /\w/.test(src[i])) {
          name += src[i];
          i += 1;
        }
      }
      push('var', name, { callNext: src[i] === '(' });
    } else if (c === '@' && (next === '(' || next === '{')) {
      push('op', `@${next}`);
      i += 2;
    } else if (c === '[') {
      let depth = 0;
      let j = i;
      for (; j < src.length; j += 1) {
        if (src[j] === '[') depth += 1;
        if (src[j] === ']') {
          depth -= 1;
          if (depth === 0) break;
        }
      }
      push('type', src.slice(i + 1, j).trim());
      i = j + 1;
    } else if (c === ':' && next === ':') {
      push('op', '::');
      i += 2;
    } else if ((c === '|' || c === '&') && next === c) {
      push('op', c + c);
      i += 2;
    } else if ('|;(){},'.includes(c)) {
      push('op', c);
      i += 1;
    } else if (c === '&') {
      push('op', '&');
      i += 1;
    } else if (c === '=') {
      push('op', '=');
      i += 1;
    } else if (c === '>' || c === '<') {
      // Dozwolone jedynie wyciszenie: 2>&1, >$null, 2>$null, *>$null.
      const rest = src.slice(i);
      const harmless = /^>\s*\$null\b/i.exec(rest) || /^>&1/.exec(rest);
      if (c === '>' && harmless) {
        if (tokens.length && /^[12*]$/.test(tokens[tokens.length - 1].v)) tokens.pop();
        i += harmless[0].length;
      } else {
        flags.add('redirect');
        i += 1;
      }
    } else {
      let word = '';
      while (i < src.length && !WORD_STOP.has(src[i]) && !QUOTES_SINGLE.has(src[i]) && !QUOTES_DOUBLE.has(src[i])) {
        if (src[i] === '[' && word) break;
        // Operatory przypisania złożonego (+=, -=…) kończą słowo.
        if ('+-*/%'.includes(src[i]) && src[i + 1] === '=' && word) break;
        word += src[i];
        i += 1;
      }
      if (!word) {
        word = src[i];
        i += 1;
      }
      if (/^[+\-*/%]$/.test(word) && src[i] === '=') {
        push('op', '=');
        i += 1;
        continue;
      }
      push('word', word, { callNext: src[i] === '(' });
    }
  }
  domknij();
  return { tokens, flags };
}

const STATEMENT_START = new Set([';', '|', '||', '&&', '(', '{', '$(', '@(', '@{', '=']);
const STATEMENT_END = new Set([';', '|', '||', '&&', ')', '}']);

function normalizeType(name) {
  return name.toLowerCase().replace(/^system\./, '');
}

function commandName(word) {
  const lower = word.toLowerCase();
  if (ALIASES[lower]) return ALIASES[lower];
  return lower.replace(/\.exe$/, '');
}

// --- Ścieżki w argumentach: odczyt treści plików i wyliczanie katalogów ---

const PATH_PARAMS = ['path', 'literalpath', 'pspath', 'lp'];
const COMMON_VALUE_PARAMS = [
  'erroraction', 'ea', 'warningaction', 'wa', 'informationaction', 'infa', 'errorvariable', 'ev',
  'warningvariable', 'wv', 'informationvariable', 'iv', 'outvariable', 'ov', 'outbuffer', 'ob',
  'pipelinevariable', 'pv', 'progressaction', 'proga',
];
const COMMON_SWITCH_PARAMS = ['verbose', 'vb', 'debug', 'db'];

// Polecenia czytające treść pliku: parametry pozycyjne w kolejności i parametry z wartością.
// Parametr spoza tabeli oznacza zgodę — nie wiadomo, co wtedy trafi do ścieżki.
const READERS = {
  'get-content': {
    positional: ['path'],
    values: ['readcount', 'totalcount', 'first', 'head', 'tail', 'last', 'delimiter', 'filter', 'include',
      'exclude', 'credential', 'encoding', 'stream'],
    switches: ['force', 'raw', 'wait', 'asbytestream', 'usetransaction', 'usetx'],
  },
  'select-string': {
    positional: ['pattern', 'path'],
    values: ['pattern', 'inputobject', 'include', 'exclude', 'encoding', 'context', 'culture'],
    switches: ['simplematch', 'casesensitive', 'quiet', 'list', 'allmatches', 'notmatch', 'raw', 'noemphasis'],
  },
  'get-filehash': { positional: ['path'], values: ['algorithm', 'inputstream'], switches: [] },
};
// Polecenia wyliczające pliki: ścieżka niesie nazwy, a w potoku — obiekty plików dla czytnika.
const ENUMERATORS = {
  'get-childitem': {
    positional: ['path', 'filter'],
    values: ['filter', 'include', 'exclude', 'depth', 'attributes', 'credential', 'stream'],
    switches: ['recurse', 'force', 'name', 'directory', 'file', 'hidden', 'readonly', 'system', 'followsymlink',
      'ad', 'af', 'ah', 'as', 'usetransaction', 'usetx'],
  },
  'get-item': {
    positional: ['path'],
    values: ['filter', 'include', 'exclude', 'credential', 'stream'],
    switches: ['force', 'usetransaction', 'usetx'],
  },
  'resolve-path': { positional: ['path'], values: ['relativebasepath', 'credential'], switches: ['relative', 'force'] },
  'get-itemproperty': {
    positional: ['path', 'name'],
    values: ['name', 'filter', 'include', 'exclude', 'credential'],
    switches: ['usetransaction', 'usetx'],
  },
  'get-itempropertyvalue': {
    positional: ['path', 'name'],
    values: ['name', 'filter', 'include', 'exclude', 'credential'],
    switches: ['usetransaction', 'usetx'],
  },
};
// Czytnik za tymi poleceniami w potoku dostaje obiekty plików (Path, PSPath) — czyta pliki.
// Get-ItemPropertyValue zwraca wartości, a nie obiekty plików — nie jest źródłem ścieżek w potoku.
const PATH_EMITTERS = new Set(
  [...Object.keys(ENUMERATORS), 'select-string', 'get-filehash', 'get-acl'].filter((nazwa) => nazwa !== 'get-itempropertyvalue'),
);

// Znane zmienne rozwijane kanonicznie. Katalog domowy nie musi być prawdziwy: isSensitivePath
// porównuje wzorce ścieżek (\.ssh\, \appdata\roaming\mozilla\…), a nie istnienie plików.
const HOME = 'C:\\Users\\uzytkownik';
const KNOWN_VARIABLES = new Map([
  ['$env:userprofile', HOME],
  ['${env:userprofile}', HOME],
  ['$home', HOME],
  ['$env:appdata', `${HOME}\\AppData\\Roaming`],
  ['${env:appdata}', `${HOME}\\AppData\\Roaming`],
  ['$env:localappdata', `${HOME}\\AppData\\Local`],
  ['${env:localappdata}', `${HOME}\\AppData\\Local`],
]);
const KNOWN_IN_STRING = /^\$(\{env:(userprofile|appdata|localappdata)\}|env:(userprofile|appdata|localappdata)\b|home\b)/i;
// Katalogi z danymi logowania i kluczami: symbol wieloznaczny, który może do nich trafić,
// wymaga zgody także przy samym wyliczaniu nazw.
const SENSITIVE_DIRS = [
  '.ssh', '.gnupg', '.aws', '.azure', '.kube', '.docker', 'user data', 'mozilla', 'firefox', 'protect',
  'vault', 'credentials', 'bitwarden', '1password', 'keepass', 'opera software', 'bravesoftware',
];
const OPENERS = new Set(['(', '{', '$(', '@(', '@{']);

function resolveParameter(spec, raw) {
  const kinds = [
    [PATH_PARAMS, 'path'],
    [[...spec.values, ...COMMON_VALUE_PARAMS], 'value'],
    [[...spec.switches, ...COMMON_SWITCH_PARAMS], 'switch'],
  ];
  const exact = [];
  const prefixed = [];
  for (const [names, kind] of kinds) {
    for (const name of names) {
      if (name === raw) exact.push({ name, kind });
      else if (raw && name.startsWith(raw)) prefixed.push({ name, kind });
    }
  }
  if (exact.length) return exact[0];
  // Skrót parametru działa w PowerShell tylko wtedy, gdy jest jednoznaczny.
  return prefixed.length === 1 ? prefixed[0] : null;
}

// Argumenty polecenia do końca instrukcji. Tokeny bez odstępu między sobą to jeden argument;
// nawias z zawartością to jeden argument; przecinek to kolejny element tej samej wartości.
function argumentGroups(tokens, from) {
  const groups = [];
  let group = null;
  let depth = 0;
  for (let j = from; j < tokens.length; j += 1) {
    const token = tokens[j];
    const isOp = token.t === 'op';
    if (depth === 0 && isOp && STATEMENT_END.has(token.v)) break;
    if (depth === 0 && isOp && token.v === ',') {
      groups.push({ comma: true, tokens: [] });
      group = null;
      continue;
    }
    const previous = tokens[j - 1];
    const attached = depth > 0 || (group !== null && previous && previous.end === token.pos);
    if (!attached) {
      group = { tokens: [] };
      groups.push(group);
    }
    group.tokens.push(token);
    if (isOp && OPENERS.has(token.v)) depth += 1;
    else if (isOp && (token.v === ')' || token.v === '}')) depth -= 1;
  }
  return groups;
}

// Wartości parametrów ścieżki (nazwanych i pozycyjnych) oraz nieznane parametry.
function bindPaths(spec, groups) {
  const paths = [];
  const unknown = [];
  let usesStream = false;
  let positional = 0;
  let pending = null;
  let lastTarget = null;
  let listContinues = false;
  for (const group of groups) {
    if (group.comma) {
      listContinues = true;
      continue;
    }
    const first = group.tokens[0];
    if (!listContinues && first.t === 'word' && /^-[A-Za-z]/.test(first.v)) {
      let raw = first.v.slice(1);
      let inline = null;
      const colon = raw.indexOf(':');
      if (colon >= 0) {
        inline = { tokens: [{ ...first, v: raw.slice(colon + 1) }, ...group.tokens.slice(1)] };
        raw = raw.slice(0, colon);
      }
      const parameter = resolveParameter(spec, raw.toLowerCase());
      pending = null;
      lastTarget = null;
      if (!parameter) {
        unknown.push(first.v);
        continue;
      }
      if (parameter.name === 'stream') usesStream = true;
      if (parameter.kind === 'switch') continue;
      if (inline) {
        if (parameter.kind === 'path') paths.push(inline);
        lastTarget = parameter;
      } else {
        pending = parameter;
      }
      continue;
    }
    let target;
    if (listContinues && lastTarget) target = lastTarget;
    else if (pending) target = pending;
    else {
      const name = spec.positional[positional];
      positional += 1;
      // Nadmiarowy argument pozycyjny: nie wiadomo, gdzie trafi — oceniany jak ścieżka.
      target = name ? resolveParameter(spec, name) : { name: 'pozycyjny', kind: 'path' };
    }
    if (target.kind === 'path') paths.push(group);
    lastTarget = target;
    pending = null;
    listContinues = false;
  }
  return { paths, unknown, usesStream };
}

// Ścieżka dosłowna po kanonicznym rozwinięciu znanych zmiennych albo powód, dla którego nie jest.
function literalPath(group) {
  let text = '';
  for (let k = 0; k < group.tokens.length; k += 1) {
    const token = group.tokens[k];
    if (token.t === 'op' || token.t === 'type') return { ok: false, kind: 'built' };
    if (token.t === 'var') {
      const expanded = KNOWN_VARIABLES.get(token.v.toLowerCase());
      if (k > 0 || expanded === undefined) return { ok: false, kind: 'variable' };
      text += expanded;
    } else if (token.t === 'str') {
      let value = token.v;
      if (token.quote === 'double') {
        const known = KNOWN_IN_STRING.exec(value);
        if (known && k === 0) value = KNOWN_VARIABLES.get(known[0].toLowerCase()) + value.slice(known[0].length);
        if (value.includes('$')) return { ok: false, kind: 'variable' };
      }
      text += value;
    } else {
      if (/[$`{}@"']/.test(token.v)) return { ok: false, kind: 'built' };
      text += token.v;
    }
  }
  text = text.replace(/\//g, '\\');
  if (text === '~' || text.startsWith('~\\')) text = HOME + text.slice(1);
  if (/^\\\\/.test(text)) return { ok: false, kind: 'unc', path: text };
  // Krótka nazwa 8.3 (USERDA~1, SSH~1) omija leksykalną listę danych poufnych — wymaga zgody.
  if (hasShortNameAlias(text)) return { ok: false, kind: 'short', path: text };
  if (/[*?[\]]/.test(text)) return { ok: false, kind: 'wildcard', path: text };
  // Dysk to jedna litera; inne „nazwa:” to dostawcy PowerShell (FileSystem::, Env:, HKLM:, Cert:),
  // a dwukropek dalej w ścieżce to strumień alternatywny pliku (plik.txt:ukryte).
  const withoutDrive = /^[A-Za-z]:\\/.test(text) ? text.slice(2) : text;
  if (withoutDrive.includes(':')) return { ok: false, kind: 'provider', path: text };
  return { ok: true, path: text };
}

function wildcardMayHitSensitive(pathText) {
  if (!/^[A-Za-z]:\\|^[^:]*$/.test(pathText)) return false;
  return pathText
    .toLowerCase()
    .split('\\')
    .filter((part) => /[*?[\]]/.test(part))
    .some((part) => {
      const source = part.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
      let pattern;
      try {
        pattern = new RegExp(`^${source}$`);
      } catch {
        return true;
      }
      return SENSITIVE_DIRS.some((name) => pattern.test(name));
    });
}

const READER_REASONS = {
  built: 'Ścieżka czytanego pliku jest budowana w poleceniu (nawias, łączenie napisów, wywołanie).',
  variable: 'Ścieżka czytanego pliku pochodzi ze zmiennej, a nie jest podana wprost.',
  wildcard: 'Ścieżka czytanego pliku zawiera symbole wieloznaczne (* ? [ ]).',
  provider: 'Ścieżka czytanego pliku wskazuje dostawcę PowerShell albo strumień alternatywny zamiast pliku.',
  unc: 'Ścieżka sieciowa (UNC) — dostęp do innego komputera.',
  short: 'Ścieżka zawiera krótką nazwę 8.3 (np. USERDA~1) — nie da się ocenić, dokąd prowadzi.',
};
const SENSITIVE_REASON = 'Ścieżka wskazuje dane poufne (klucze, hasła, profile przeglądarek).';
const REMOTE_REASON = 'Polecenie działa na innym komputerze (-ComputerName, -CimSession, /s).';

// Czytnik: każda ścieżka dosłowna i niepoufna; bez ścieżek z potoku i bez wyliczania w potoku.
function checkReader(name, spec, tokens, index, pipeline, reasons) {
  const { paths, unknown } = bindPaths(spec, argumentGroups(tokens, index + 1));
  for (const parameter of unknown) {
    reasons.push(`Nieznany parametr „${parameter}” polecenia czytającego plik — nie da się ocenić ścieżki.`);
  }
  for (const group of paths) {
    const result = literalPath(group);
    if (!result.ok) reasons.push(READER_REASONS[result.kind]);
    else if (isSensitivePath(result.path)) reasons.push(SENSITIVE_REASON);
  }
  if (pipeline.head === null) return;
  if (pipeline.head !== 'command' || pipeline.upstream.some((command) => PATH_EMITTERS.has(command))) {
    reasons.push('Czytanie plików wskazanych w potoku (wyliczenie albo wartość na wejściu czytnika).');
  } else if (!paths.length && name !== 'select-string') {
    reasons.push('Ścieżka czytanego pliku z potoku, a nie podana wprost.');
  }
}

const ENUMERATOR_PROVIDER_REASON =
  'Wyliczanie dostawcy innego niż system plików (Env:, rejestr, Variable:, Cert:…) może ujawnić sekrety.';

// Wyliczanie: katalog z danymi poufnymi, ścieżka budowana albo sieciowa wymaga zgody.
function checkEnumerator(spec, tokens, index, reasons) {
  const { paths } = bindPaths(spec, argumentGroups(tokens, index + 1));
  for (const group of paths) {
    const result = literalPath(group);
    if (result.kind === 'built') {
      reasons.push('Ścieżka wyliczanego katalogu jest budowana w poleceniu.');
    } else if (result.kind === 'unc') {
      reasons.push(READER_REASONS.unc);
    } else if (result.kind === 'short') {
      reasons.push(READER_REASONS.short);
    } else if (result.kind === 'provider') {
      // Env:, HKLM:, HKCU:, Registry::, Variable:, Cert:, Function:, Alias:, WSMan: — nie system plików.
      reasons.push(ENUMERATOR_PROVIDER_REASON);
    } else if (result.path && (isSensitivePath(result.path) || wildcardMayHitSensitive(result.path))) {
      reasons.push('Wyliczanie katalogu z danymi poufnymi (.ssh, profile przeglądarek, magazyn kluczy).');
    }
  }
}

/**
 * Klasyfikuje polecenie PowerShell.
 * @param {string} command
 * @returns {{readOnly: boolean, reasons: string[], warnings: string[], commands: string[]}}
 */
function classifyPowerShell(command) {
  const reasons = [];
  const warnings = [];
  const commands = [];
  const text = String(command || '');
  if (!text.trim()) return { readOnly: false, reasons: ['Puste polecenie.'], warnings, commands };
  if (text.length > 8000) reasons.push('Polecenie jest zbyt długie do automatycznej oceny.');
  for (const [pattern, message] of DANGER) {
    if (pattern.test(text)) warnings.push(message);
  }
  const lower = text.toLowerCase();
  const sensitive = SENSITIVE.find((item) => lower.includes(item));
  if (sensitive) reasons.push(`Polecenie dotyczy danych poufnych („${sensitive}”).`);

  const { tokens, flags } = tokenize(text);
  if (flags.has('herestring')) reasons.push('Napisy wielowierszowe (here-string) wymagają zgody.');
  if (flags.has('subexpression')) reasons.push('Podwyrażenie $( ) wewnątrz napisu.');
  if (flags.has('backtick')) reasons.push('Znak ` (możliwe zaciemnienie polecenia).');
  if (flags.has('redirect')) reasons.push('Przekierowanie wyjścia do pliku (> lub <).');
  // Samo sięgnięcie do \\komputer\udział wysyła temu komputerowi dane logowania Windows (NTLM).
  // Także za prefiksem dostawcy (FileSystem::\\komputer\udział).
  if (tokens.some((token) => (token.t === 'word' || token.t === 'str') && /(^|::)(\\\\|\/\/)[\w.-]+([\\/]|$)/.test(token.v))) {
    reasons.push(READER_REASONS.unc);
  }
  if (tokens.some((token) => token.t === 'word' && /^-(computername|cn|cimsession|session)(:|$)/i.test(token.v))) {
    reasons.push(REMOTE_REASON);
  }
  if (/\b(systeminfo|tasklist|driverquery|getmac)(\.exe)?\b[^|;\n]*\s\/s(\s|$)/i.test(text)) {
    reasons.push(REMOTE_REASON);
  }

  // Stan potoku na każdym poziomie zagnieżdżenia: czym się zaczął (polecenie albo wartość)
  // i jakie polecenia stoją przed bieżącym — czytnik za wyliczeniem czyta wyliczone pliki.
  const pipelines = [{ head: null, upstream: [] }];
  const pipeline = () => pipelines[pipelines.length - 1];
  const resetPipeline = () => Object.assign(pipeline(), { head: null, upstream: [] });

  let expectCommand = true;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const nextToken = tokens[index + 1];
    const previous = tokens[index - 1];
    if (token.t !== 'op' && token.t !== 'word' && expectCommand && pipeline().head === null) {
      pipeline().head = 'value';
    }
    if (token.t === 'op') {
      if (OPENERS.has(token.v)) {
        if (expectCommand && pipeline().head === null) pipeline().head = 'value';
        pipelines.push({ head: null, upstream: [] });
      } else if ((token.v === ')' || token.v === '}') && pipelines.length > 1) {
        pipelines.pop();
      } else if (token.v !== '|' && STATEMENT_START.has(token.v)) {
        resetPipeline();
      }
      if (token.v === '&') reasons.push('Operator wywołania & uruchamia dowolny program lub blok.');
      if (token.v === '=') {
        const target = previous;
        const beforeTarget = tokens[index - 2];
        const simpleVariable = target && target.t === 'var' && !target.v.slice(1).includes('.');
        const hashKey = target && target.t === 'word' && !(beforeTarget && beforeTarget.v === '::');
        const quotedKey = target && target.t === 'str';
        if (!simpleVariable && !hashKey && !quotedKey) {
          reasons.push('Przypisanie do właściwości obiektu lub składowej statycznej zmienia stan.');
        }
      }
      if (token.v === '::') {
        const typeToken = previous && previous.t === 'type' ? normalizeType(previous.v) : '';
        const member = nextToken && nextToken.t === 'word' ? nextToken.v.toLowerCase() : '';
        const allowed = Object.prototype.hasOwnProperty.call(SAFE_STATIC, typeToken) ? SAFE_STATIC[typeToken] : undefined;
        if (allowed === undefined || (allowed !== null && !allowed.has(member.split('.')[0]))) {
          reasons.push(`Wywołanie .NET [${previous ? previous.v : '?'}]::${member || '?'}.`);
        }
        if (nextToken && nextToken.t === 'word') index += 1;
        const memberCall = nextToken && nextToken.v.includes('.') && nextToken.callNext;
        if (memberCall) checkMethod(nextToken.v.split('.').pop(), reasons);
        expectCommand = false;
        continue;
      }
      if (STATEMENT_START.has(token.v)) expectCommand = true;
      else expectCommand = false;
      continue;
    }
    if (token.t === 'var') {
      if (token.callNext) checkMethod(token.v.split('.').pop(), reasons);
      expectCommand = false;
      continue;
    }
    if (token.t === 'str') {
      if (token.callNext && nextToken && nextToken.t === 'word' && nextToken.callNext) {
        checkMethod(nextToken.v.replace(/^\./, ''), reasons);
        index += 1;
      }
      expectCommand = false;
      continue;
    }
    if (token.t === 'type') {
      expectCommand = false;
      continue;
    }
    // Słowo.
    const word = token.v;
    const attached = token.pos > 0 && !/\s/.test(text[token.pos - 1]);
    const memberOf = previous && (previous.t !== 'op' || previous.v === ')' || previous.v === '}');
    if (word.startsWith('.') && word.length > 1 && attached && memberOf) {
      if (token.callNext) checkMethod(word.slice(1).split('.').pop(), reasons);
      expectCommand = false;
      continue;
    }
    if (expectCommand) {
      expectCommand = false;
      if (word === '.') {
        reasons.push('Uruchamianie skryptu kropką (dot-sourcing).');
        continue;
      }
      if (nextToken && nextToken.t === 'op' && nextToken.v === '=') continue;
      if (word.startsWith('-') || word === '!' || /^[\d.]+([kmgtp]b)?$/i.test(word)) continue;
      const lowerWord = word.toLowerCase();
      if (DEFINITION_KEYWORDS.has(lowerWord)) {
        reasons.push(`Definicja „${word}” wymaga zgody.`);
        continue;
      }
      if (KEYWORDS.has(lowerWord) && !(lowerWord === 'foreach' && previous && previous.v === '|')) {
        if (lowerWord === 'in' || lowerWord === 'return' || lowerWord === 'exit') {
          expectCommand = true;
          resetPipeline();
        }
        continue;
      }
      const name = commandName(word);
      if (READ_ONLY_CMDLETS.has(name)) {
        commands.push(name);
        if (name === 'foreach-object' && invokesMember(tokens, index + 1)) {
          reasons.push('ForEach-Object z nazwą metody może wywołać dowolną metodę obiektów.');
        }
        const stan = pipeline();
        const wPotoku = { head: stan.head, upstream: [...stan.upstream] };
        if (READERS[name]) {
          checkReader(name, READERS[name], tokens, index, wPotoku, reasons);
        } else if (ENUMERATORS[name]) {
          const wiazanie = bindPaths(ENUMERATORS[name], argumentGroups(tokens, index + 1));
          // Get-Item/Get-ChildItem z -Stream czyta strumienie pliku — jak czytnik.
          if (wiazanie.usesStream) checkReader(name, ENUMERATORS[name], tokens, index, wPotoku, reasons);
          else checkEnumerator(ENUMERATORS[name], tokens, index, reasons);
        }
        if (stan.head === null) stan.head = 'command';
        stan.upstream.push(name);
        continue;
      }
      if (Object.prototype.hasOwnProperty.call(READ_ONLY_PROGRAMS, name)) {
        commands.push(name);
        if (pipeline().head === null) pipeline().head = 'command';
        pipeline().upstream.push(name);
        const allowedArgs = READ_ONLY_PROGRAMS[name];
        if (allowedArgs !== null) {
          for (let j = index + 1; j < tokens.length; j += 1) {
            const arg = tokens[j];
            if (arg.t === 'op' && STATEMENT_END.has(arg.v)) break;
            if (!allowedArgs.has(String(arg.v).toLowerCase())) {
              reasons.push(`Program ${name} z argumentem „${arg.v}” może zmieniać system.`);
              break;
            }
          }
        }
        continue;
      }
      reasons.push(`Polecenie „${word}” nie jest na liście poleceń tylko do odczytu.`);
      continue;
    }
    const verbNoun = /^([A-Za-z]+)-([A-Za-z][\w]*)$/.exec(word);
    if (verbNoun && CHANGING_VERBS.has(verbNoun[1].toLowerCase()) && !READ_ONLY_CMDLETS.has(word.toLowerCase())) {
      reasons.push(`Nazwa polecenia zmieniającego stan w argumentach („${word}”).`);
    }
  }
  const unique = [...new Set(reasons)];
  return { readOnly: unique.length === 0, reasons: unique, warnings: [...new Set(warnings)], commands: [...new Set(commands)] };
}

// ForEach-Object -MemberName X albo ForEach-Object X (bez bloku { }) wywołuje metodę X.
function invokesMember(tokens, from) {
  for (let j = from; j < tokens.length; j += 1) {
    const arg = tokens[j];
    if (arg.t === 'op' && (STATEMENT_END.has(arg.v) || arg.v === '{')) return false;
    if (arg.t === 'str') return true;
    if (arg.t === 'word') {
      const lowerArg = arg.v.toLowerCase();
      if (!lowerArg.startsWith('-')) return true;
      if (lowerArg.length > 2 && 'membername'.startsWith(lowerArg.slice(1))) return true;
      if (lowerArg === '-m') return true;
    }
  }
  return false;
}

function checkMethod(name, reasons) {
  if (!SAFE_METHODS.has(String(name).toLowerCase())) {
    reasons.push(`Wywołanie metody .${name}() może zmieniać stan.`);
  }
}

module.exports = { classifyPowerShell, tokenize, READ_ONLY_CMDLETS, READ_ONLY_PROGRAMS };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
