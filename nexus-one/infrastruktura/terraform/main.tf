# Deploys the Nexus services into an existing Kubernetes cluster: namespace and the Helm chart in
# ../helm/nexus. Secrets come from the environment's secret store (created outside Terraform).
terraform {
  required_version = ">= 1.9"
  required_providers {
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.38"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 3.0"
    }
  }
}

variable "kubeconfig_path" {
  type        = string
  description = "Kubeconfig of the target cluster."
}

variable "namespace" {
  type    = string
  default = "nexus"
}

variable "domain" {
  type    = string
  default = "nexus-one.app"
}

variable "release_version" {
  type        = string
  description = "Image tag of every service (release-please version)."
}

provider "kubernetes" {
  config_path = var.kubeconfig_path
}

provider "helm" {
  kubernetes = {
    config_path = var.kubeconfig_path
  }
}

resource "kubernetes_namespace_v1" "nexus" {
  metadata {
    name = var.namespace
    labels = {
      "pod-security.kubernetes.io/enforce" = "restricted"
    }
  }
}

locals {
  services = ["account-api", "sync-api", "cloud-api", "assistant-api", "update-server"]
}

resource "helm_release" "nexus" {
  name      = "nexus"
  namespace = kubernetes_namespace_v1.nexus.metadata[0].name
  chart     = "${path.module}/../helm/nexus"
  atomic    = true
  timeout   = 600

  set = concat(
    [{ name = "domain", value = var.domain }],
    [for s in local.services : { name = "services.${s}.tag", value = var.release_version }],
  )
}
