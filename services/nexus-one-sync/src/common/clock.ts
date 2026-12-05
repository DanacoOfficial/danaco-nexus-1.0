// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
/** Injectable time source so expiry logic is testable without sleeping. */
export class Clock {
  now(): Date {
    return new Date();
  }
}
