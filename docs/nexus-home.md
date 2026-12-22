# Nexus Home

The account behind every Danaco Nexus product. You create it once at [danaco-nexus.pl](https://danaco-nexus.pl) and use the same address and password everywhere.

**Status:** available.

| Area | What it covers |
|---|---|
| Sign-in | one account for Nexus, Nexus One and Nexus Mail, based on OpenID Connect |
| Security | second factor and access keys, list of active sessions, remote sign-out |
| Plans | a free plan without a card and paid plans, changed at any time |
| Payments | subscription and invoices in one panel |
| Family and company | shared accounts with roles and rules |
| Your data | account deletion removes the account and its data |

```mermaid
flowchart LR
    U([You]) --> H["Nexus Home<br/>account, plan, payment"]
    H --> N[Nexus]
    H --> O[Nexus One]
    H --> M[Nexus Mail]
```

[Back to the overview](../README.md)
