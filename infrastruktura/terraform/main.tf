# One host for the Compose deployment (ADR-0026): fixed IPv4/IPv6 with reverse DNS on the mail name
# (required for delivery), a firewall with the mail and web ports only, Docker installed by cloud-init.

resource "hcloud_primary_ip" "v4" {
  name          = "nexus-mail-v4"
  type          = "ipv4"
  location      = var.location
  assignee_type = "server"
  auto_delete   = false
}

resource "hcloud_primary_ip" "v6" {
  name          = "nexus-mail-v6"
  type          = "ipv6"
  location      = var.location
  assignee_type = "server"
  auto_delete   = false
}

resource "hcloud_ssh_key" "deploy" {
  name       = "nexus-mail-deploy"
  public_key = var.ssh_public_key
}

resource "hcloud_firewall" "mail" {
  name = "nexus-mail"

  dynamic "rule" {
    for_each = ["25", "465", "587", "993", "995", "4190", "80", "443"]
    content {
      direction  = "in"
      protocol   = "tcp"
      port       = rule.value
      source_ips = ["0.0.0.0/0", "::/0"]
    }
  }

  rule {
    direction  = "in"
    protocol   = "udp"
    port       = "443"
    source_ips = ["0.0.0.0/0", "::/0"]
  }

  rule {
    direction  = "in"
    protocol   = "tcp"
    port       = "22"
    source_ips = var.admin_networks
  }
}

resource "hcloud_server" "mail" {
  name         = "nexus-mail"
  server_type  = var.server_type
  location     = var.location
  image        = "debian-13"
  ssh_keys     = [hcloud_ssh_key.deploy.id]
  firewall_ids = [hcloud_firewall.mail.id]
  user_data = templatefile("${path.module}/cloud-init.yaml", {
    ssh_public_key = var.ssh_public_key
  })

  public_net {
    ipv4 = hcloud_primary_ip.v4.id
    ipv6 = hcloud_primary_ip.v6.id
  }
}

resource "hcloud_rdns" "v4" {
  primary_ip_id = hcloud_primary_ip.v4.id
  ip_address    = hcloud_primary_ip.v4.ip_address
  dns_ptr       = "mail.${var.domain}"
}

resource "hcloud_rdns" "v6" {
  primary_ip_id = hcloud_primary_ip.v6.id
  ip_address    = "${trimsuffix(hcloud_primary_ip.v6.ip_network, "/64")}1"
  dns_ptr       = "mail.${var.domain}"
}
