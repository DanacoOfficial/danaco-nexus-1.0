# Branch protection as code for the six Nexus Mail repositories: `main` accepts changes only through pull
# requests with a passing CI and one approval, linear history, signed commits, no force pushes.
terraform {
  required_version = ">= 1.9"
  required_providers {
    github = {
      source  = "integrations/github"
      version = "~> 6.7"
    }
  }
}

variable "owner" {
  description = "GitHub organisation that owns the repositories."
  type        = string
}

provider "github" {
  owner = var.owner
}

locals {
  repositories = {
    "nexus-mail"          = ["verify"]
    "nexus-mail-server"   = ["verify", "integration"]
    "nexus-mail-accounts" = ["verify"]
    "nexus-mail-copilot"  = ["verify", "image"]
    "nexus-mail-admin"    = ["verify", "image"]
    "nexus-mail-infra"    = ["check"]
  }
}

data "github_repository" "repo" {
  for_each = local.repositories
  name     = each.key
}

resource "github_branch_protection" "main" {
  for_each                        = local.repositories
  repository_id                   = data.github_repository.repo[each.key].node_id
  pattern                         = "main"
  enforce_admins                  = true
  require_signed_commits          = true
  required_linear_history         = true
  allows_force_pushes             = false
  allows_deletions                = false
  require_conversation_resolution = true

  required_status_checks {
    strict   = true
    contexts = each.value
  }

  required_pull_request_reviews {
    required_approving_review_count = 1
    dismiss_stale_reviews           = true
    require_code_owner_reviews      = false
  }
}
