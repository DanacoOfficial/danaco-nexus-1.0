variable "domain" {
  description = "Primary mail domain; web hosts are mail., konto. and admin. under it."
  type        = string
}

variable "cloudflare_zone_id" {
  description = "Cloudflare zone of the domain."
  type        = string
}

variable "server_type" {
  description = "Hetzner server type (4 vCPU / 8 GB is enough for ~10k mailboxes)."
  type        = string
  default     = "cx42"
}

variable "location" {
  type    = string
  default = "fsn1"
}

variable "ssh_public_key" {
  description = "Operator key for the `deploy` user."
  type        = string
}

variable "admin_networks" {
  description = "Networks allowed to reach SSH."
  type        = list(string)
}

variable "dkim_selector_suffix" {
  description = "Suffix of the DKIM selectors (r<suffix>, e<suffix>), as DKIM_SELECTOR_SUFFIX in Compose."
  type        = string
  default     = "1"
}

variable "dkim_rsa_public_key" {
  description = "Base64 public key of <domain>/rsa.key (without PEM armour)."
  type        = string
}

variable "dkim_ed25519_public_key" {
  description = "Base64 public key of <domain>/ed25519.key (raw 32 bytes, base64)."
  type        = string
}

variable "dmarc_policy" {
  type    = string
  default = "quarantine"
  validation {
    condition     = contains(["none", "quarantine", "reject"], var.dmarc_policy)
    error_message = "One of none, quarantine, reject."
  }
}

variable "home_url" {
  description = "Nexus Home, where accounts sign in (OIDC issuer of the Nexus Mail clients)."
  type        = string
  default     = "https://danaco-nexus.pl"
}
