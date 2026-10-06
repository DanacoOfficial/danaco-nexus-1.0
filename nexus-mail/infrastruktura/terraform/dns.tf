# DNS of the primary domain: web hosts, MX, SPF, DKIM (RSA and Ed25519), DMARC, MTA-STS and TLS-RPT —
# the same records the control plane reports for customer domains.

locals {
  ipv4  = hcloud_primary_ip.v4.ip_address
  ipv6  = "${trimsuffix(hcloud_primary_ip.v6.ip_network, "/64")}1"
  hosts = ["mail", "accounts", "konto", "admin", "mta-sts"]
}

resource "cloudflare_dns_record" "a" {
  for_each = toset(local.hosts)
  zone_id  = var.cloudflare_zone_id
  name     = "${each.value}.${var.domain}"
  type     = "A"
  content  = local.ipv4
  ttl      = 300
  proxied  = false
}

resource "cloudflare_dns_record" "aaaa" {
  for_each = toset(local.hosts)
  zone_id  = var.cloudflare_zone_id
  name     = "${each.value}.${var.domain}"
  type     = "AAAA"
  content  = local.ipv6
  ttl      = 300
  proxied  = false
}

resource "cloudflare_dns_record" "mx" {
  zone_id  = var.cloudflare_zone_id
  name     = var.domain
  type     = "MX"
  content  = "mail.${var.domain}"
  priority = 10
  ttl      = 3600
}

resource "cloudflare_dns_record" "txt" {
  for_each = {
    spf     = { name = var.domain, content = "v=spf1 mx -all" }
    dmarc   = { name = "_dmarc.${var.domain}", content = "v=DMARC1; p=${var.dmarc_policy}; rua=mailto:dmarc@${var.domain}; adkim=s; aspf=s" }
    mta_sts = { name = "_mta-sts.${var.domain}", content = "v=STSv1; id=${var.dkim_selector_suffix}" }
    tls_rpt = { name = "_smtp._tls.${var.domain}", content = "v=TLSRPTv1; rua=mailto:tlsrpt@${var.domain}" }
    dkim_r  = { name = "r${var.dkim_selector_suffix}._domainkey.${var.domain}", content = "v=DKIM1; k=rsa; p=${var.dkim_rsa_public_key}" }
    dkim_e  = { name = "e${var.dkim_selector_suffix}._domainkey.${var.domain}", content = "v=DKIM1; k=ed25519; p=${var.dkim_ed25519_public_key}" }
  }
  zone_id = var.cloudflare_zone_id
  name    = each.value.name
  type    = "TXT"
  content = "\"${each.value.content}\""
  ttl     = 3600
}

resource "cloudflare_dns_record" "srv" {
  for_each = {
    submissions = { service = "_submissions._tcp", port = 465 }
    imaps       = { service = "_imaps._tcp", port = 993 }
    pop3s       = { service = "_pop3s._tcp", port = 995 }
  }
  zone_id  = var.cloudflare_zone_id
  name     = "${each.value.service}.${var.domain}"
  type     = "SRV"
  ttl      = 3600
  priority = 0
  data = {
    priority = 0
    weight   = 1
    port     = each.value.port
    target   = "mail.${var.domain}"
  }
}
