# Danaco Nexus 1.0: Architecture overview

The diagram shows the main parts of the product and the direction of requests. It omits hosts, addresses and implementation details.

```mermaid
flowchart LR
    U([User])
    C0["Clients<br/><small>web, desktop, Android, browser extension, Nexus One</small>"]
    C1["Assistant<br/><small>Nexus API and agent workers</small>"]
    C2["Accounts and billing<br/><small>Nexus Home</small>"]
    C3["Mail<br/><small>Nexus Mail control plane and assistant</small>"]
    C4["Sync and updates<br/><small>Nexus One sync and update services</small>"]
    U --> C0
    C0 --> C1
    C0 --> C2
    C0 --> C3
    C0 --> C4
```

| Part | Role |
|---|---|
| Clients | web, desktop, Android, browser extension, Nexus One |
| Assistant | Nexus API and agent workers |
| Accounts and billing | Nexus Home |
| Mail | Nexus Mail control plane and assistant |
| Sync and updates | Nexus One sync and update services |
