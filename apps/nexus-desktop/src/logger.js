// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/src/logger.js
// Responsibility:   Implements logger.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
// Dziennik aplikacji (plik w katalogu danych, rotacja po 2 MB). Polecenia PowerShell
// i decyzje użytkownika trafiają tu jako ślad audytowy.

const fs = require('node:fs');
const path = require('node:path');

const MAX_BYTES = 2 * 1024 * 1024;

class Logger {
  constructor(directory) {
    this.file = path.join(directory, 'logi', 'nexus-desktop.log');
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
  }

  write(level, message, details) {
    const line = `${new Date().toISOString()} ${level} ${message}${details ? ` ${JSON.stringify(details)}` : ''}\n`;
    try {
      if (fs.existsSync(this.file) && fs.statSync(this.file).size > MAX_BYTES) {
        fs.renameSync(this.file, `${this.file}.1`);
      }
      fs.appendFileSync(this.file, line, 'utf8');
    } catch {
      // Dziennik nie może zatrzymać aplikacji.
    }
  }

  info(message, details) {
    this.write('INFO', message, details);
  }

  warn(message, details) {
    this.write('WARN', message, details);
  }

  error(message, details) {
    this.write('ERROR', message, details);
  }
}

module.exports = { Logger };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
