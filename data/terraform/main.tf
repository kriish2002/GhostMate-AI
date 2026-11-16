# GhostMate AI - Azure Infrastructure Configuration
terraform {
  required_version = ">= 1.5.0"
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 3.90.0"
    }
  }
}

provider "azurerm" {
  features {}
}

# Resource Group
resource "azurerm_resource_group" "main" {
  name     = "rg-test-infra"
  location = "centralindia"

  tags = {
    Environment = "Development"
    ManagedBy   = "GhostMate-AI"
    Project     = "GhostMate-DevOps"
  }
}

# Virtual Network
resource "azurerm_virtual_network" "vnet" {
  name                = "vnet-ghostmate"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  address_space       = ["10.0.0.0/16"]
}

# App Subnet
resource "azurerm_subnet" "subnet" {
  name                 = "snet-ghostmate-apps"
  resource_group_name  = azurerm_resource_group.main.name
  virtual_network_name = azurerm_virtual_network.vnet.name
  address_prefixes     = ["10.0.1.0/24"]
}

output "resource_group_id" {
  value       = azurerm_resource_group.main.id
  description = "The ID of the provisioned Azure Resource Group."
}
