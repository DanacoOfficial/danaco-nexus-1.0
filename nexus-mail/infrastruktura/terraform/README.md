# Terraform

## Cel

Infrastruktura Nexus Mail w Terraform: serwer, DNS, repozytoria.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz bramka wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `github/` | repozytoria GitHub w Terraform | zespół (git) | tak |
| `cloud-init.yaml` | cloud-config | zespół (git) | tak |
| `dns.tf` | DNS of the primary domain: web hosts, MX, SPF, DKIM (RSA and Ed25519), DMARC, MTA-STS and TLS-RPT — | zespół (git) | tak |
| `main.tf` | One host for the Compose deployment (ADR-0026): fixed IPv4/IPv6 with reverse DNS on the mail name | zespół (git) | tak |
| `outputs.tf` | wartości wyjściowe Terraform | zespół (git) | tak |
| `variables.tf` | zmienne wejściowe Terraform | zespół (git) | tak |
| `versions.tf` | wymagane wersje Terraform i dostawców | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
