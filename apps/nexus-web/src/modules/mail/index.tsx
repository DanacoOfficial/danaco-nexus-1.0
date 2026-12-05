// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/mail/index.tsx
// Responsibility:   Implements index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Moduł Poczta: skrzynki podłączone przez użytkownika (IMAP/SMTP) – czytanie, odpowiedzi z Nexusem, wysyłanie po zatwierdzeniu.

import { MailIcon } from "../_office/icons";
import type { NexusModule } from "../registry";
import { PocztaPage } from "./mail-page";

export const module: NexusModule = {
  id: "poczta",
  label: "Poczta",
  description: "Skrzynka e-mail: czytanie, wyszukiwanie, odpowiedzi przygotowane przez Nexusa i wysyłanie po Twoim zatwierdzeniu.",
  icon: MailIcon,
  order: 41,
  Page: PocztaPage,
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
