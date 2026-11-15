# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
"""Program kont Nexus Home: konta, logowanie, sesje, OIDC, SSO i SAML (plan wykonawczy, P1 krok 4).

Działa jako osobny proces (konto systemowe ``danaco-nexus-auth``): punkt wejścia ASGI ``nexus_accounts.app``,
polecenie ``nexus-accounts-cli``. Nie importuje planów ani płatności Nexus Home; te rejestrują obsługę
zdarzeń konta w ``nexus_home.account_events``, gdy działają w tym samym procesie (aplikacja Nexus Home).
"""
