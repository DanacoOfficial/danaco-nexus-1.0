// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/.maestro/scripts/change-latency.js
// Responsibility:   Implements change-latency.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// The time from the change in the second client (second-client-change.js) to the message on the screen of the phone.
const elapsed = Date.now() - Number(output.changedAt);
console.log('latency-ms ' + elapsed);
if (elapsed >= 2000)
  throw new Error('the change reached the phone after ' + elapsed + ' ms (budget 2000 ms)');

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
