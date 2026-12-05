<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-bff/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# @nexus-mail/bff

## Cel
Warstwa serwerowa aplikacji webowych Nexus Mail (sesje, tokeny, przekazywanie żądań do serwera poczty); używana przez
`apps/nexus-mail-web`, `apps/nexus-mail-admin` i `apps/nexus-mail-account-center`.

## Polecenia
```sh
pnpm install --frozen-lockfile                 # w korzeniu repozytorium
pnpm --filter @nexus-mail/bff run build        # kompilacja
pnpm --filter @nexus-mail/bff run typecheck    # kontrola typów
pnpm run test:nexus-mail                       # testy jednostkowe (korzeń repozytorium)
```

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
