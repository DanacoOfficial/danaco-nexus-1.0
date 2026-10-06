output "ipv4" {
  value = local.ipv4
}

output "ipv6" {
  value = local.ipv6
}

output "compose_env" {
  description = "Values for compose/.env on the new host."
  value = {
    DOMAIN         = var.domain
    PRIMARY_DOMAIN = var.domain
    MAIL_DOMAINS   = var.domain
    OIDC_DOMAINS   = var.domain
    ACCOUNTS_URL   = "https://accounts.${var.domain}"
    MAIL_HOST_IPV4 = local.ipv4
    MAIL_HOST_IPV6 = local.ipv6
  }
}
