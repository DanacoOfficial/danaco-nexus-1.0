{{- define "nexus.image" -}}
{{ .root.Values.image.registry }}/{{ .name }}:{{ .root.Values.image.tag }}
{{- end -}}

{{- define "nexus.labels" -}}
app.kubernetes.io/name: {{ .name }}
app.kubernetes.io/instance: {{ .root.Release.Name }}
app.kubernetes.io/part-of: nexus-mail
{{- end -}}

{{- define "nexus.securityContext" -}}
runAsNonRoot: true
allowPrivilegeEscalation: false
readOnlyRootFilesystem: true
capabilities:
  drop: [ALL]
{{- end -}}

{{/* Environment of each Node service; secrets are files under /run/secrets. */}}
{{- define "nexus.env" -}}
{{- $v := .root.Values -}}
{{- $issuer := printf "%s/oidc" $v.accountsUrl -}}
{{- if eq .name "accounts" }}
- { name: NODE_ENV, value: production }
- { name: HOST, value: 0.0.0.0 }
- { name: PUBLIC_URL, value: {{ $v.accountsUrl | quote }} }
- { name: ACCOUNT_CENTER_URL, value: "https://konto.{{ $v.domain }}" }
- { name: DATABASE_URL_FILE, value: /run/secrets/accounts_database_url }
- { name: VALKEY_URL, value: "{{ $v.valkeyUrl }}/1" }
- { name: DATA_ENCRYPTION_KEY_FILE, value: /run/secrets/accounts_data_key }
- { name: COOKIE_KEYS_FILE, value: /run/secrets/accounts_cookie_keys }
- { name: OIDC_CLIENTS_FILE, value: /config/clients.json }
- { name: CONTROL_PLANE_URL, value: "http://control-plane:13002" }
- { name: SMTP_HOST, value: stalwart }
- { name: SMTP_PORT, value: "587" }
- { name: SMTP_SECURE, value: "false" }
- { name: SMTP_USER, value: "no-reply@{{ $v.primaryDomain }}" }
- { name: SMTP_PASSWORD_FILE, value: /run/secrets/stalwart_system_password }
- { name: SMTP_CA_FILE, value: /etc/nexus/tls/ca.crt }
- { name: MAIL_FROM, value: "Nexus <no-reply@{{ $v.primaryDomain }}>" }
- { name: CAPTCHA_SECRET_FILE, value: /run/secrets/captcha_secret }
- { name: WEBAUTHN_RP_ID, value: {{ $v.domain | quote }} }
- { name: WEBAUTHN_ORIGINS, value: "{{ $v.accountsUrl }},https://konto.{{ $v.domain }},https://mail.{{ $v.domain }}" }
- { name: ACCOUNT_CENTER_SERVICE_SECRET_FILE, value: /run/secrets/center_service_secret }
- { name: ADMIN_SERVICE_SECRET_FILE, value: /run/secrets/admin_service_secret }
{{- else if eq .name "control-plane" }}
- { name: NODE_ENV, value: production }
- { name: HOST, value: 0.0.0.0 }
- { name: DATABASE_URL_FILE, value: /run/secrets/control_plane_database_url }
- { name: STALWART_URL, value: "http://stalwart:8080" }
- { name: STALWART_API_KEY_FILE, value: /credentials/stalwart_api_key }
- { name: SERVICE_TOKENS_FILE, value: /run/secrets/control_plane_service_token }
- { name: WEBHOOK_SECRET_FILE, value: /run/secrets/webhook_secret }
- { name: ACCOUNTS_ISSUER, value: {{ $issuer | quote }} }
- { name: SYSTEM_DOMAINS, value: {{ $v.mailDomains | quote }} }
- { name: SELF_SERVICE_DOMAINS, value: {{ $v.selfServiceDomains | quote }} }
- { name: MAIL_HOST, value: "mail.{{ $v.domain }}" }
- { name: WEB_HOST, value: "mail.{{ $v.domain }}" }
- { name: REPORT_DOMAIN, value: {{ $v.primaryDomain | quote }} }
- { name: DNS_RESOLVER, value: "1.1.1.1:53" }
{{- else if eq .name "admin-api" }}
- { name: NODE_ENV, value: production }
- { name: HOST, value: 0.0.0.0 }
- { name: DATABASE_URL_FILE, value: /run/secrets/admin_database_url }
- { name: ACCOUNTS_ISSUER, value: {{ $issuer | quote }} }
- { name: ACCOUNTS_URL, value: "http://accounts:13001" }
- { name: CONTROL_PLANE_URL, value: "http://control-plane:13002" }
- { name: CONTROL_PLANE_TOKEN_FILE, value: /run/secrets/control_plane_service_token }
- { name: SERVICE_CLIENT_SECRET_FILE, value: /run/secrets/admin_service_secret }
{{- else if eq .name "web" }}
- { name: PORT, value: "13100" }
- { name: PUBLIC_URL, value: "https://mail.{{ $v.domain }}" }
- { name: ACCOUNTS_ISSUER, value: {{ $issuer | quote }} }
- { name: JMAP_URL, value: "http://stalwart:8080" }
- { name: VALKEY_URL, value: "{{ $v.valkeyUrl }}/2" }
- { name: SESSION_KEY_FILE, value: /run/secrets/web_session_key }
{{- else if eq .name "account-center" }}
- { name: PORT, value: "13101" }
- { name: PUBLIC_URL, value: "https://konto.{{ $v.domain }}" }
- { name: ACCOUNTS_ISSUER, value: {{ $issuer | quote }} }
- { name: ACCOUNTS_URL, value: "http://accounts:13001" }
- { name: SERVICE_CLIENT_SECRET_FILE, value: /run/secrets/center_service_secret }
- { name: CONTROL_PLANE_URL, value: "http://control-plane:13002" }
- { name: WEBMAIL_URL, value: "https://mail.{{ $v.domain }}" }
- { name: MAIL_DOMAINS, value: {{ $v.selfServiceDomains | quote }} }
- { name: VALKEY_URL, value: "{{ $v.valkeyUrl }}/3" }
- { name: SESSION_KEY_FILE, value: /run/secrets/center_session_key }
{{- else if eq .name "admin" }}
- { name: PORT, value: "13102" }
- { name: PUBLIC_URL, value: "https://admin.{{ $v.domain }}" }
- { name: ACCOUNTS_ISSUER, value: {{ $issuer | quote }} }
- { name: ADMIN_API_URL, value: "http://admin-api:13004" }
- { name: VALKEY_URL, value: "{{ $v.valkeyUrl }}/4" }
- { name: SESSION_KEY_FILE, value: /run/secrets/admin_session_key }
{{- end }}
{{- end -}}
