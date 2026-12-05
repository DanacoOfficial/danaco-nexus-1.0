// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-update-server/src/update-threats.ts
// Responsibility:   Implements update-threats.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { updateThreatList } from './threats.js';

// Rebuilds THREAT_LIST_FILE from the open sources; run daily by the deployment's timer.
const path = process.env.THREAT_LIST_FILE;
if (!path) {
  process.stderr.write('THREAT_LIST_FILE is required\n');
  process.exit(2);
}
const hosts = await updateThreatList(
  path,
  fetch,
  () => new Date(),
  process.env.THREAT_EXCEPTIONS_FILE,
);
process.stdout.write(`${JSON.stringify({ msg: 'threat list updated', hosts })}\n`);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
