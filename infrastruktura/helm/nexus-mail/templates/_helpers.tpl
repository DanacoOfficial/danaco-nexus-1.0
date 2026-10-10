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
{{- if eq .name "control-plane" }}
- { name: NODE_ENV, value: production }
- { name: HOST, value: 0.0.0.0 }
- { name: DATABASE_URL_FILE, value: /run/secrets/control_plane_database_url }
- { name: STALWART_URL, value: "http://stalwart:8080" }
- { name: STALWART_API_KEY_PATH, value: /credentials/stalwart_api_key }
- { name: SERVICE_TOKENS_FILE, value: /run/secrets/control_plane_service_token }
- { name: WEBHOOK_SECRET_FILE, value: /run/secrets/webhook_secret }
- { name: HOME_ISSUER, value: {{ $v.homeUrl | quote }} }
- { name: HOME_APP_KEY_FILE, value: /run/secrets/home_app_key }
- { name: MAIL_TOKEN_ISSUER, value: "http://control-plane:13002/mail-tokens" }
- { name: MAIL_TOKEN_SIGNING_KEY_FILE, value: /run/secrets/mail_token_signing_key }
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
- { name: HOME_ISSUER, value: {{ $v.homeUrl | quote }} }
- { name: HOME_APP_KEY_FILE, value: /run/secrets/home_app_key }
- { name: PLATFORM_OWNERS, value: {{ $v.platformOwners | quote }} }
- { name: CONTROL_PLANE_URL, value: "http://control-plane:13002" }
- { name: CONTROL_PLANE_TOKEN_FILE, value: /run/secrets/control_plane_service_token }
{{- else if eq .name "web" }}
- { name: PORT, value: "13100" }
- { name: PUBLIC_URL, value: "https://mail.{{ $v.domain }}" }
- { name: HOME_ISSUER, value: {{ $v.homeUrl | quote }} }
- { name: CONTROL_PLANE_URL, value: "http://control-plane:13002" }
- { name: ACCOUNT_CENTER_URL, value: "https://konto.{{ $v.domain }}/ustawienia" }
- { name: JMAP_URL, value: "http://stalwart:8080" }
- { name: VALKEY_URL, value: "{{ $v.valkeyUrl }}/2" }
- { name: SESSION_KEY_FILE, value: /run/secrets/web_session_key }
{{- else if eq .name "account-center" }}
- { name: PORT, value: "13101" }
- { name: PUBLIC_URL, value: "https://konto.{{ $v.domain }}/ustawienia" }
- { name: HOME_ISSUER, value: {{ $v.homeUrl | quote }} }
- { name: HOME_ACCOUNT_URL, value: "{{ $v.homeUrl }}/konto" }
- { name: CONTROL_PLANE_URL, value: "http://control-plane:13002" }
- { name: WEBMAIL_URL, value: "https://mail.{{ $v.domain }}" }
- { name: MAIL_DOMAINS, value: {{ $v.selfServiceDomains | quote }} }
- { name: VALKEY_URL, value: "{{ $v.valkeyUrl }}/3" }
- { name: SESSION_KEY_FILE, value: /run/secrets/center_session_key }
{{- else if eq .name "admin" }}
- { name: PORT, value: "13102" }
- { name: PUBLIC_URL, value: "https://admin.{{ $v.domain }}/admin" }
- { name: HOME_ISSUER, value: {{ $v.homeUrl | quote }} }
- { name: ADMIN_API_URL, value: "http://admin-api:13004" }
- { name: VALKEY_URL, value: "{{ $v.valkeyUrl }}/4" }
- { name: SESSION_KEY_FILE, value: /run/secrets/admin_session_key }
{{- end }}
{{- end -}}
