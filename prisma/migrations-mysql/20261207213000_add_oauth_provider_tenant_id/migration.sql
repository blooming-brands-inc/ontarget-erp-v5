-- Microsoft (Entra ID) sign-in was hardcoded to the "common" tenant, which Entra
-- rejects for single-tenant app registrations (AADSTS50194). Store the configured
-- directory per provider: "common" or a tenant GUID.
ALTER TABLE `OAuthProviderSetting` ADD COLUMN `tenantId` VARCHAR(191) NULL;

ALTER TABLE `CompanyOAuthSetting` ADD COLUMN `tenantId` VARCHAR(191) NULL;
