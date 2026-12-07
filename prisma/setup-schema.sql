-- CreateTable
CREATE TABLE `Account` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(191) NOT NULL,
    `providerAccountId` VARCHAR(191) NOT NULL,
    `refresh_token` TEXT NULL,
    `access_token` TEXT NULL,
    `expires_at` INTEGER NULL,
    `token_type` VARCHAR(191) NULL,
    `scope` VARCHAR(191) NULL,
    `id_token` TEXT NULL,
    `session_state` VARCHAR(191) NULL,
    `isPrimary` BOOLEAN NOT NULL DEFAULT false,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `lastUsedAt` DATETIME(3) NULL,
    `timesUsed` INTEGER NOT NULL DEFAULT 0,
    `linkedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `email` VARCHAR(191) NULL,
    `displayName` VARCHAR(191) NULL,
    `profileUrl` VARCHAR(191) NULL,
    `avatarUrl` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Account_userId_idx`(`userId`),
    INDEX `Account_provider_idx`(`provider`),
    INDEX `Account_isPrimary_idx`(`isPrimary`),
    INDEX `Account_lastUsedAt_idx`(`lastUsedAt`),
    UNIQUE INDEX `Account_provider_providerAccountId_key`(`provider`, `providerAccountId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Session` (
    `id` VARCHAR(191) NOT NULL,
    `sessionToken` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `expires` DATETIME(3) NOT NULL,
    `sessionIpAddress` VARCHAR(191) NULL,
    `sessionIpv4` VARCHAR(191) NULL,
    `sessionIpv6` VARCHAR(191) NULL,
    `sessionCity` VARCHAR(191) NULL,
    `sessionState` VARCHAR(191) NULL,
    `sessionCountry` VARCHAR(191) NULL,
    `sessionCountryFlag` VARCHAR(191) NULL,
    `sessionUserAgent` VARCHAR(191) NULL,

    UNIQUE INDEX `Session_sessionToken_key`(`sessionToken`),
    INDEX `Session_userId_idx`(`userId`),
    INDEX `Session_userId_expires_idx`(`userId`, `expires`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `emailVerified` DATETIME(3) NULL,
    `image` LONGTEXT NULL,
    `password` VARCHAR(191) NULL,
    `authMethod` VARCHAR(191) NOT NULL DEFAULT 'credentials',
    `role` ENUM('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF', 'ERP_CUSTOMER', 'COMPANY_CUSTOMER', 'CONTRACTOR', 'SUPPLIER') NOT NULL DEFAULT 'ERP_CUSTOMER',
    `plan` ENUM('SUPER_USER', 'GUEST', 'ERP_CUSTOMER', 'COMPANY_CUSTOMER', 'ESSENTIAL', 'GROWTH', 'ENTERPRISE', 'COMPANY_STAFF', 'TRIAL') NOT NULL DEFAULT 'GUEST',
    `billingCycle` ENUM('MONTHLY', 'ANNUAL') NOT NULL DEFAULT 'MONTHLY',
    `trialEndsAt` DATETIME(3) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `canSetupPersonalEmail` BOOLEAN NOT NULL DEFAULT false,
    `dashboardPreferences` JSON NULL,
    `verificationToken` VARCHAR(191) NULL,
    `verificationTokenExpires` DATETIME(3) NULL,
    `mfaEnabled` BOOLEAN NOT NULL DEFAULT false,
    `mfaSecret` VARCHAR(191) NULL,
    `mfaBackupCodes` JSON NULL,
    `mfaSetupAt` DATETIME(3) NULL,
    `addressLine1` VARCHAR(191) NULL,
    `addressLine2` VARCHAR(191) NULL,
    `city` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `countryCode` VARCHAR(191) NULL,
    `postalCode` VARCHAR(191) NULL,
    `latitude` DOUBLE NULL,
    `longitude` DOUBLE NULL,
    `capturedIpAddress` VARCHAR(191) NULL,
    `capturedCity` VARCHAR(191) NULL,
    `capturedState` VARCHAR(191) NULL,
    `capturedCountry` VARCHAR(191) NULL,
    `capturedCountryFlag` VARCHAR(191) NULL,
    `lastLoginIpAddress` VARCHAR(191) NULL,
    `lastLoginCity` VARCHAR(191) NULL,
    `lastLoginState` VARCHAR(191) NULL,
    `lastLoginCountry` VARCHAR(191) NULL,
    `lastLoginCountryFlag` VARCHAR(191) NULL,
    `lastLoginAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    UNIQUE INDEX `User_verificationToken_key`(`verificationToken`),
    INDEX `User_role_idx`(`role`),
    INDEX `User_email_idx`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CustomerPaymentProvider` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `provider` ENUM('STRIPE', 'PAYPAL', 'OTHER') NOT NULL,
    `externalId` VARCHAR(191) NOT NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CustomerPaymentProvider_userId_idx`(`userId`),
    UNIQUE INDEX `CustomerPaymentProvider_provider_externalId_key`(`provider`, `externalId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VerificationToken` (
    `identifier` VARCHAR(191) NOT NULL,
    `token` VARCHAR(191) NOT NULL,
    `expires` DATETIME(3) NOT NULL,

    UNIQUE INDEX `VerificationToken_token_key`(`token`),
    UNIQUE INDEX `VerificationToken_identifier_token_key`(`identifier`, `token`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PasswordReset` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `token` VARCHAR(191) NOT NULL,
    `expires` DATETIME(3) NOT NULL,
    `used` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `PasswordReset_token_key`(`token`),
    INDEX `PasswordReset_userId_idx`(`userId`),
    INDEX `PasswordReset_token_idx`(`token`),
    INDEX `PasswordReset_expires_idx`(`expires`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Company` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slogan` VARCHAR(191) NULL,
    `description` TEXT NULL,
    `industry` ENUM('SOFTWARE_DEVELOPMENT', 'SAAS', 'IT_SERVICES', 'CYBERSECURITY', 'AI_ML', 'CLOUD_COMPUTING', 'MOBILE_APPS', 'WEB_DEVELOPMENT', 'GAME_DEVELOPMENT', 'BLOCKCHAIN', 'HEALTHCARE', 'MEDICAL_DEVICES', 'PHARMACEUTICALS', 'TELEHEALTH', 'HEALTH_INSURANCE', 'DENTAL', 'VETERINARY', 'FITNESS', 'BANKING', 'FINTECH', 'INSURANCE', 'ACCOUNTING', 'INVESTMENT', 'CRYPTOCURRENCY', 'PAYMENT_PROCESSING', 'ECOMMERCE', 'RETAIL', 'FASHION', 'JEWELRY', 'BEAUTY', 'GROCERY', 'FURNITURE', 'ELECTRONICS', 'MANUFACTURING', 'AUTOMOTIVE', 'AEROSPACE', 'CONSTRUCTION', 'INDUSTRIAL_EQUIPMENT', 'CHEMICALS', 'TEXTILES', 'PACKAGING', 'RESTAURANT', 'CAFE', 'CATERING', 'FOOD_PRODUCTION', 'BREWERY', 'REAL_ESTATE', 'PROPERTY_MANAGEMENT', 'CONSTRUCTION_DEVELOPMENT', 'ARCHITECTURE', 'INTERIOR_DESIGN', 'CONSULTING', 'LEGAL', 'MARKETING', 'PR', 'HR', 'RECRUITMENT', 'BUSINESS_SERVICES', 'EDUCATION', 'ELEARNING', 'TRAINING', 'TUTORING', 'CHILDCARE', 'MEDIA', 'ENTERTAINMENT', 'FILM', 'MUSIC', 'GAMING', 'PODCASTING', 'LOGISTICS', 'SHIPPING', 'TRANSPORTATION', 'DELIVERY', 'WAREHOUSING', 'HOTEL', 'TRAVEL', 'EVENT_PLANNING', 'ENERGY', 'RENEWABLE_ENERGY', 'OIL_GAS', 'SOLAR', 'AGRICULTURE', 'ENVIRONMENTAL', 'SUSTAINABILITY', 'TELECOM', 'ISP', 'NON_PROFIT', 'CHARITY', 'SOCIAL_ENTERPRISE', 'OTHER') NULL,
    `logo` LONGTEXT NULL,
    `logoLight` LONGTEXT NULL,
    `logoDark` LONGTEXT NULL,
    `uploadedLogos` JSON NULL,
    `website` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `salesEmail` VARCHAR(191) NULL,
    `supportEmail` VARCHAR(191) NULL,
    `isRoot` BOOLEAN NOT NULL DEFAULT false,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `slug` VARCHAR(191) NULL,
    `subdomain` VARCHAR(191) NULL,
    `customDomain` VARCHAR(191) NULL,
    `isStoreEnabled` BOOLEAN NOT NULL DEFAULT false,
    `storeTheme` VARCHAR(191) NULL DEFAULT 'default',
    `storeBanner` VARCHAR(191) NULL,
    `storeMetadata` JSON NULL,
    `storeBlogEnabled` BOOLEAN NOT NULL DEFAULT false,
    `storeConfiguredAt` DATETIME(3) NULL,
    `storeConfiguredBy` VARCHAR(191) NULL,
    `aiStorefrontEnabled` BOOLEAN NOT NULL DEFAULT false,
    `aiStorefrontSpec` JSON NULL,
    `addressLine1` VARCHAR(191) NULL,
    `addressLine2` VARCHAR(191) NULL,
    `city` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `countryCode` VARCHAR(191) NULL,
    `postalCode` VARCHAR(191) NULL,
    `latitude` DOUBLE NULL,
    `longitude` DOUBLE NULL,
    `ownerId` VARCHAR(191) NOT NULL,
    `stripeConnectedAccountId` VARCHAR(191) NULL,
    `stripeAccountStatus` VARCHAR(191) NULL DEFAULT 'not_connected',
    `stripeOnboardedAt` DATETIME(3) NULL,
    `customPlatformFeePercent` DECIMAL(5, 2) NULL,
    `storageBackupEnabled` BOOLEAN NOT NULL DEFAULT true,
    `storageUsedGB` DOUBLE NOT NULL DEFAULT 0,
    `storageProvider` VARCHAR(191) NULL DEFAULT 'INHERIT',
    `storageConfig` JSON NULL,
    `storageConfiguredAt` DATETIME(3) NULL,
    `storageConfiguredBy` VARCHAR(191) NULL,
    `foundedYear` INTEGER NULL,
    `employeeCount` INTEGER NULL,
    `instagramFollowers` INTEGER NULL,
    `facebookLikes` INTEGER NULL,
    `linkedinFollowers` INTEGER NULL,
    `youtubeSubscribers` INTEGER NULL,
    `trustpilotRating` DOUBLE NULL,
    `googleRating` DOUBLE NULL,
    `certifications` JSON NULL,
    `awards` JSON NULL,
    `facebookUrl` VARCHAR(191) NULL,
    `twitterUrl` VARCHAR(191) NULL,
    `instagramUrl` VARCHAR(191) NULL,
    `linkedinUrl` VARCHAR(191) NULL,
    `youtubeUrl` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Company_slug_key`(`slug`),
    UNIQUE INDEX `Company_subdomain_key`(`subdomain`),
    UNIQUE INDEX `Company_customDomain_key`(`customDomain`),
    UNIQUE INDEX `Company_stripeConnectedAccountId_key`(`stripeConnectedAccountId`),
    INDEX `Company_ownerId_idx`(`ownerId`),
    INDEX `Company_name_idx`(`name`),
    INDEX `Company_isRoot_idx`(`isRoot`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CompanyTaxInfo` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `legalEntity` ENUM('SOLE_PROPRIETOR', 'SINGLE_MEMBER_LLC', 'LLC', 'S_CORP', 'C_CORP', 'GENERAL_PARTNERSHIP', 'LIMITED_PARTNERSHIP', 'LLP', 'NON_PROFIT', 'LTD', 'PLC', 'GMBH', 'AG', 'UG', 'KG', 'OHG', 'SARL', 'SA', 'SAS', 'SASU', 'EURL', 'SNC', 'SL', 'SA_SPAIN', 'LDA', 'SA_PORTUGAL', 'SRL', 'SPA', 'SRLS', 'BV', 'NV', 'VOF', 'AB', 'AS', 'APS', 'AS_DENMARK', 'OY', 'SPZOO', 'SA_POLAND', 'SRO', 'AS_CZECH', 'PTY_LTD', 'PVT_LTD', 'PUBLIC_LTD', 'SDN_BHD', 'BHD', 'PTE_LTD', 'KK', 'GK', 'SA_LATIN', 'SRL_LATIN', 'LTDA', 'SA_BRAZIL', 'EIRELI', 'MEI', 'LLC_MENA', 'FZE', 'FZCO', 'WLL', 'COOPERATIVE', 'TRUST', 'FOUNDATION', 'ASSOCIATION', 'JOINT_VENTURE', 'BRANCH', 'OTHER') NOT NULL,
    `taxIdType` ENUM('SSN', 'EIN', 'ITIN', 'VAT', 'GST', 'ABN', 'ACN', 'TFN', 'NINO', 'UTR', 'CRN', 'TVA', 'NIF', 'CIF', 'SIREN', 'SIRET', 'CNPJ', 'CPF', 'RFC', 'RUT', 'CUIT', 'PAN', 'GSTIN', 'TIN', 'TRN', 'OTHER') NOT NULL,
    `taxId` VARCHAR(191) NOT NULL,
    `taxCountry` VARCHAR(191) NULL,
    `vatNumber` VARCHAR(191) NULL,
    `verifiedAt` DATETIME(3) NULL,
    `verifiedBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `CompanyTaxInfo_companyId_key`(`companyId`),
    INDEX `CompanyTaxInfo_companyId_idx`(`companyId`),
    INDEX `CompanyTaxInfo_taxCountry_idx`(`taxCountry`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AiStorefrontGenerationLog` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `plan` ENUM('SUPER_USER', 'GUEST', 'ERP_CUSTOMER', 'COMPANY_CUSTOMER', 'ESSENTIAL', 'GROWTH', 'ENTERPRISE', 'COMPANY_STAFF', 'TRIAL') NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AiStorefrontGenerationLog_companyId_createdAt_idx`(`companyId`, `createdAt`),
    INDEX `AiStorefrontGenerationLog_userId_createdAt_idx`(`userId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `V4Conversation` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `phase` VARCHAR(191) NOT NULL DEFAULT 'greeting',
    `heroStyle` VARCHAR(191) NULL,
    `primaryColor` VARCHAR(191) NULL,
    `secondaryColor` VARCHAR(191) NULL,
    `accentColor` VARCHAR(191) NULL,
    `fontPairing` VARCHAR(191) NULL,
    `designStyle` VARCHAR(191) NULL,
    `sections` JSON NULL,
    `isComplete` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `V4Conversation_companyId_idx`(`companyId`),
    INDEX `V4Conversation_userId_idx`(`userId`),
    INDEX `V4Conversation_companyId_isComplete_idx`(`companyId`, `isComplete`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `V4Message` (
    `id` VARCHAR(191) NOT NULL,
    `conversationId` VARCHAR(191) NOT NULL,
    `role` VARCHAR(191) NOT NULL,
    `content` TEXT NOT NULL,
    `phase` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `V4Message_conversationId_idx`(`conversationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `V4Website` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `conversationId` VARCHAR(191) NULL,
    `userId` VARCHAR(191) NOT NULL,
    `websiteData` JSON NOT NULL,
    `preferences` JSON NOT NULL,
    `qualityScore` DOUBLE NOT NULL DEFAULT 0,
    `creativityScore` DOUBLE NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT false,
    `publishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `V4Website_companyId_idx`(`companyId`),
    INDEX `V4Website_conversationId_idx`(`conversationId`),
    INDEX `V4Website_userId_idx`(`userId`),
    INDEX `V4Website_companyId_isActive_idx`(`companyId`, `isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StorefrontPost` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `authorId` VARCHAR(191) NULL,
    `title` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `excerpt` TEXT NULL,
    `content` TEXT NOT NULL,
    `heroImage` VARCHAR(191) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'DRAFT',
    `tags` TEXT NULL,
    `seoTitle` VARCHAR(191) NULL,
    `seoDescription` TEXT NULL,
    `publishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `StorefrontPost_companyId_idx`(`companyId`),
    INDEX `StorefrontPost_status_idx`(`status`),
    UNIQUE INDEX `StorefrontPost_companyId_slug_key`(`companyId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SupportArticle` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `authorId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `summary` TEXT NULL,
    `category` VARCHAR(191) NULL,
    `tags` TEXT NULL,
    `featuredImage` LONGTEXT NULL,
    `content` LONGTEXT NOT NULL,
    `isGlobal` BOOLEAN NOT NULL DEFAULT false,
    `readTimeMinutes` INTEGER NOT NULL DEFAULT 5,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PUBLISHED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `SupportArticle_companyId_idx`(`companyId`),
    INDEX `SupportArticle_authorId_idx`(`authorId`),
    INDEX `SupportArticle_status_idx`(`status`),
    UNIQUE INDEX `SupportArticle_companyId_slug_key`(`companyId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Testimonial` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `customerName` VARCHAR(191) NOT NULL,
    `customerEmail` VARCHAR(191) NOT NULL,
    `customerTitle` VARCHAR(191) NULL,
    `customerPhoto` LONGTEXT NULL,
    `rating` INTEGER NOT NULL DEFAULT 5,
    `testimonial` TEXT NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `approvedBy` VARCHAR(191) NULL,
    `approvedAt` DATETIME(3) NULL,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `displayOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Testimonial_companyId_idx`(`companyId`),
    INDEX `Testimonial_status_idx`(`status`),
    INDEX `Testimonial_isFeatured_idx`(`isFeatured`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Subscription` (
    `id` VARCHAR(191) NOT NULL,
    `rootCompanyId` VARCHAR(191) NOT NULL,
    `subscriberCompanyId` VARCHAR(191) NOT NULL,
    `plan` ENUM('SUPER_USER', 'GUEST', 'ERP_CUSTOMER', 'COMPANY_CUSTOMER', 'ESSENTIAL', 'GROWTH', 'ENTERPRISE', 'COMPANY_STAFF', 'TRIAL') NOT NULL DEFAULT 'ESSENTIAL',
    `status` ENUM('TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELLED') NOT NULL DEFAULT 'TRIAL',
    `billingCycle` ENUM('MONTHLY', 'ANNUAL') NOT NULL DEFAULT 'MONTHLY',
    `trialEndsAt` DATETIME(3) NULL,
    `billingCycleStart` DATETIME(3) NULL,
    `billingCycleEnd` DATETIME(3) NULL,
    `externalSubscriptionId` VARCHAR(191) NULL,
    `promoCodeId` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Subscription_rootCompanyId_idx`(`rootCompanyId`),
    INDEX `Subscription_subscriberCompanyId_idx`(`subscriberCompanyId`),
    INDEX `Subscription_status_idx`(`status`),
    INDEX `Subscription_plan_idx`(`plan`),
    INDEX `Subscription_trialEndsAt_idx`(`trialEndsAt`),
    INDEX `Subscription_promoCodeId_idx`(`promoCodeId`),
    INDEX `Subscription_subscriberCompanyId_status_idx`(`subscriberCompanyId`, `status`),
    UNIQUE INDEX `Subscription_rootCompanyId_subscriberCompanyId_key`(`rootCompanyId`, `subscriberCompanyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CompanyLocation` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `type` ENUM('HEADQUARTERS', 'BRANCH', 'OFFICE', 'WAREHOUSE') NOT NULL DEFAULT 'BRANCH',
    `isMain` BOOLEAN NOT NULL DEFAULT false,
    `addressLine1` VARCHAR(191) NOT NULL,
    `addressLine2` VARCHAR(191) NULL,
    `city` VARCHAR(191) NOT NULL,
    `state` VARCHAR(191) NULL,
    `country` VARCHAR(191) NOT NULL,
    `postalCode` VARCHAR(191) NULL,
    `latitude` DOUBLE NOT NULL,
    `longitude` DOUBLE NOT NULL,
    `phone` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `hours` TEXT NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CompanyLocation_companyId_idx`(`companyId`),
    INDEX `CompanyLocation_isMain_idx`(`isMain`),
    INDEX `CompanyLocation_companyId_isMain_idx`(`companyId`, `isMain`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CompanyMember` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `role` ENUM('ADMIN', 'MANAGER', 'STAFF', 'CONTRACTOR', 'SUPPLIER', 'COMPANY_CUSTOMER', 'ERP_CUSTOMER', 'GUEST', 'AUDITOR') NOT NULL DEFAULT 'STAFF',
    `joinedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CompanyMember_userId_idx`(`userId`),
    INDEX `CompanyMember_companyId_idx`(`companyId`),
    INDEX `CompanyMember_role_idx`(`role`),
    INDEX `CompanyMember_companyId_role_idx`(`companyId`, `role`),
    UNIQUE INDEX `CompanyMember_userId_companyId_key`(`userId`, `companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CompanyStaff` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `role` ENUM('ADMIN', 'MANAGER', 'STAFF', 'CONTRACTOR', 'SUPPLIER', 'COMPANY_CUSTOMER', 'ERP_CUSTOMER', 'GUEST', 'AUDITOR') NOT NULL DEFAULT 'STAFF',
    `jobTitle` VARCHAR(191) NULL,
    `employmentType` ENUM('FULL_TIME', 'PART_TIME', 'CONTRACTOR_1099', 'SEASONAL') NOT NULL DEFAULT 'FULL_TIME',
    `status` ENUM('ACTIVE', 'ON_LEAVE', 'TERMINATED', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
    `hireDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `terminationDate` DATETIME(3) NULL,
    `city` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `countryCode` VARCHAR(191) NULL,
    `countryFlag` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `bio` TEXT NULL,
    `displayOrder` INTEGER NULL DEFAULT 0,
    `onboardingComplete` BOOLEAN NOT NULL DEFAULT false,
    `canReceivePayroll` BOOLEAN NOT NULL DEFAULT false,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `payrollJurisdictionId` VARCHAR(191) NULL,
    `employmentClassification` VARCHAR(191) NULL,
    `payRate` DECIMAL(10, 2) NULL,
    `payFrequency` VARCHAR(191) NULL DEFAULT 'HOURLY',
    `currency` VARCHAR(191) NULL DEFAULT 'USD',
    `taxWithholdingConfig` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CompanyStaff_userId_idx`(`userId`),
    INDEX `CompanyStaff_companyId_idx`(`companyId`),
    INDEX `CompanyStaff_role_idx`(`role`),
    INDEX `CompanyStaff_employmentType_idx`(`employmentType`),
    INDEX `CompanyStaff_status_idx`(`status`),
    INDEX `CompanyStaff_hireDate_idx`(`hireDate`),
    INDEX `CompanyStaff_payrollJurisdictionId_idx`(`payrollJurisdictionId`),
    INDEX `CompanyStaff_jobTitle_idx`(`jobTitle`),
    UNIQUE INDEX `CompanyStaff_userId_companyId_key`(`userId`, `companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditLog` (
    `id` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `entityType` VARCHAR(191) NULL,
    `entityId` VARCHAR(191) NULL,
    `description` TEXT NULL,
    `metadata` TEXT NULL,
    `userId` VARCHAR(191) NULL,
    `companyId` VARCHAR(191) NULL,
    `ipAddress` VARCHAR(191) NULL,
    `ipv4` VARCHAR(191) NULL,
    `ipv6` VARCHAR(191) NULL,
    `city` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `countryFlag` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditLog_userId_idx`(`userId`),
    INDEX `AuditLog_companyId_idx`(`companyId`),
    INDEX `AuditLog_action_idx`(`action`),
    INDEX `AuditLog_entityType_idx`(`entityType`),
    INDEX `AuditLog_createdAt_idx`(`createdAt`),
    INDEX `AuditLog_companyId_createdAt_idx`(`companyId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GeoTrackingSetting` (
    `id` VARCHAR(191) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `provider` VARCHAR(191) NOT NULL DEFAULT 'IP_API',
    `apiKey` TEXT NULL,
    `apiUrl` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `GeoTrackingSetting_enabled_idx`(`enabled`),
    INDEX `GeoTrackingSetting_provider_idx`(`provider`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GeoLocationRecord` (
    `id` VARCHAR(191) NOT NULL,
    `ip` VARCHAR(191) NOT NULL,
    `ipv4` VARCHAR(191) NULL,
    `ipv6` VARCHAR(191) NULL,
    `provider` VARCHAR(191) NOT NULL,
    `providerRaw` JSON NOT NULL,
    `city` VARCHAR(191) NULL,
    `region` VARCHAR(191) NULL,
    `regionName` VARCHAR(191) NULL,
    `district` VARCHAR(191) NULL,
    `zip` VARCHAR(191) NULL,
    `countryName` VARCHAR(191) NULL,
    `countryCode` VARCHAR(191) NULL,
    `continent` VARCHAR(191) NULL,
    `continentCode` VARCHAR(191) NULL,
    `isp` VARCHAR(191) NULL,
    `org` VARCHAR(191) NULL,
    `as` VARCHAR(191) NULL,
    `asName` VARCHAR(191) NULL,
    `mobile` BOOLEAN NULL,
    `proxy` BOOLEAN NULL,
    `hosting` BOOLEAN NULL,
    `dnsGeo` VARCHAR(191) NULL,
    `dnsIp` VARCHAR(191) NULL,
    `latitude` DECIMAL(11, 8) NULL,
    `longitude` DECIMAL(11, 8) NULL,
    `timezone` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `GeoLocationRecord_ip_idx`(`ip`),
    INDEX `GeoLocationRecord_countryCode_idx`(`countryCode`),
    INDEX `GeoLocationRecord_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OAuthProviderSetting` (
    `id` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(191) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `clientId` VARCHAR(191) NULL,
    `clientSecret` VARCHAR(191) NULL,
    `tenantId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `OAuthProviderSetting_provider_key`(`provider`),
    INDEX `OAuthProviderSetting_provider_idx`(`provider`),
    INDEX `OAuthProviderSetting_enabled_idx`(`enabled`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CompanyOAuthSetting` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(191) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `clientId` VARCHAR(191) NULL,
    `clientSecret` VARCHAR(191) NULL,
    `tenantId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CompanyOAuthSetting_companyId_idx`(`companyId`),
    INDEX `CompanyOAuthSetting_provider_idx`(`provider`),
    INDEX `CompanyOAuthSetting_enabled_idx`(`enabled`),
    UNIQUE INDEX `CompanyOAuthSetting_companyId_provider_key`(`companyId`, `provider`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VisitorTracking` (
    `id` VARCHAR(191) NOT NULL,
    `ipAddress` VARCHAR(191) NOT NULL,
    `ipv4` VARCHAR(191) NULL,
    `ipv6` VARCHAR(191) NULL,
    `city` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `countryFlag` VARCHAR(191) NULL,
    `userAgent` VARCHAR(191) NULL,
    `referrer` VARCHAR(191) NULL,
    `landingPage` VARCHAR(191) NULL,
    `visitedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `VisitorTracking_ipAddress_idx`(`ipAddress`),
    INDEX `VisitorTracking_visitedAt_idx`(`visitedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Product` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `price` DECIMAL(10, 2) NOT NULL,
    `unitCost` DECIMAL(13, 2) NULL,
    `markupPercent` DECIMAL(5, 2) NULL,
    `markupAmount` DECIMAL(13, 2) NULL,
    `profitMarginPercent` DECIMAL(5, 2) NULL,
    `sku` VARCHAR(191) NULL,
    `category` VARCHAR(191) NULL,
    `isPublished` BOOLEAN NOT NULL DEFAULT true,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `quantity` INTEGER NOT NULL DEFAULT 0,
    `lowStockAlert` INTEGER NULL DEFAULT 10,
    `trackInventory` BOOLEAN NOT NULL DEFAULT true,
    `addressLine1` VARCHAR(191) NULL,
    `addressLine2` VARCHAR(191) NULL,
    `city` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `countryCode` VARCHAR(191) NULL,
    `postalCode` VARCHAR(191) NULL,
    `latitude` DOUBLE NULL,
    `longitude` DOUBLE NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Product_companyId_idx`(`companyId`),
    INDEX `Product_name_idx`(`name`),
    INDEX `Product_category_idx`(`category`),
    INDEX `Product_isPublished_idx`(`isPublished`),
    INDEX `Product_isFeatured_idx`(`isFeatured`),
    INDEX `Product_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProductImage` (
    `id` VARCHAR(191) NOT NULL,
    `url` LONGTEXT NOT NULL,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `order` INTEGER NOT NULL DEFAULT 0,
    `productId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ProductImage_productId_idx`(`productId`),
    INDEX `ProductImage_isFeatured_idx`(`isFeatured`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Service` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `price` DECIMAL(10, 2) NOT NULL,
    `unitCost` DECIMAL(13, 2) NULL,
    `markupPercent` DECIMAL(5, 2) NULL,
    `markupAmount` DECIMAL(13, 2) NULL,
    `profitMarginPercent` DECIMAL(5, 2) NULL,
    `duration` VARCHAR(191) NULL,
    `category` VARCHAR(191) NULL,
    `isPublished` BOOLEAN NOT NULL DEFAULT true,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `addressLine1` VARCHAR(191) NULL,
    `addressLine2` VARCHAR(191) NULL,
    `city` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `countryCode` VARCHAR(191) NULL,
    `postalCode` VARCHAR(191) NULL,
    `latitude` DOUBLE NULL,
    `longitude` DOUBLE NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Service_companyId_idx`(`companyId`),
    INDEX `Service_name_idx`(`name`),
    INDEX `Service_category_idx`(`category`),
    INDEX `Service_isPublished_idx`(`isPublished`),
    INDEX `Service_isFeatured_idx`(`isFeatured`),
    INDEX `Service_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ServiceImage` (
    `id` VARCHAR(191) NOT NULL,
    `url` LONGTEXT NOT NULL,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `order` INTEGER NOT NULL DEFAULT 0,
    `serviceId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ServiceImage_serviceId_idx`(`serviceId`),
    INDEX `ServiceImage_isFeatured_idx`(`isFeatured`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Cart` (
    `id` VARCHAR(191) NOT NULL,
    `sessionId` VARCHAR(191) NULL,
    `userId` VARCHAR(191) NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `expiresAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Cart_sessionId_key`(`sessionId`),
    INDEX `Cart_sessionId_idx`(`sessionId`),
    INDEX `Cart_userId_idx`(`userId`),
    INDEX `Cart_companyId_idx`(`companyId`),
    INDEX `Cart_expiresAt_idx`(`expiresAt`),
    INDEX `Cart_userId_companyId_idx`(`userId`, `companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CartItem` (
    `id` VARCHAR(191) NOT NULL,
    `cartId` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NULL,
    `serviceId` VARCHAR(191) NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `price` DECIMAL(10, 2) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CartItem_cartId_idx`(`cartId`),
    INDEX `CartItem_productId_idx`(`productId`),
    INDEX `CartItem_serviceId_idx`(`serviceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StorefrontOrder` (
    `id` VARCHAR(191) NOT NULL,
    `orderNumber` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `customerEmail` VARCHAR(191) NOT NULL,
    `customerName` VARCHAR(191) NOT NULL,
    `customerPhone` VARCHAR(191) NULL,
    `shippingAddress` JSON NULL,
    `billingAddress` JSON NULL,
    `status` ENUM('PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELED', 'REFUNDED') NOT NULL DEFAULT 'PENDING',
    `paymentStatus` ENUM('PENDING', 'PAID', 'FAILED', 'REFUNDED') NOT NULL DEFAULT 'PENDING',
    `subtotal` DECIMAL(10, 2) NOT NULL,
    `tax` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `shipping` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `discount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `total` DECIMAL(10, 2) NOT NULL,
    `paymentMethod` VARCHAR(191) NULL,
    `paymentId` VARCHAR(191) NULL,
    `shippedAt` DATETIME(3) NULL,
    `deliveredAt` DATETIME(3) NULL,
    `canceledAt` DATETIME(3) NULL,
    `customerNotes` TEXT NULL,
    `internalNotes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `StorefrontOrder_orderNumber_key`(`orderNumber`),
    INDEX `StorefrontOrder_companyId_idx`(`companyId`),
    INDEX `StorefrontOrder_userId_idx`(`userId`),
    INDEX `StorefrontOrder_orderNumber_idx`(`orderNumber`),
    INDEX `StorefrontOrder_status_idx`(`status`),
    INDEX `StorefrontOrder_paymentStatus_idx`(`paymentStatus`),
    INDEX `StorefrontOrder_customerEmail_idx`(`customerEmail`),
    INDEX `StorefrontOrder_createdAt_idx`(`createdAt`),
    INDEX `StorefrontOrder_companyId_status_idx`(`companyId`, `status`),
    INDEX `StorefrontOrder_companyId_createdAt_idx`(`companyId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StorefrontOrderItem` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NULL,
    `serviceId` VARCHAR(191) NULL,
    `itemName` VARCHAR(191) NOT NULL,
    `itemSku` VARCHAR(191) NULL,
    `quantity` INTEGER NOT NULL,
    `price` DECIMAL(10, 2) NOT NULL,
    `total` DECIMAL(10, 2) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `StorefrontOrderItem_orderId_idx`(`orderId`),
    INDEX `StorefrontOrderItem_productId_idx`(`productId`),
    INDEX `StorefrontOrderItem_serviceId_idx`(`serviceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaymentGateway` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(191) NOT NULL,
    `isEnabled` BOOLEAN NOT NULL DEFAULT false,
    `isTestMode` BOOLEAN NOT NULL DEFAULT true,
    `publicKey` TEXT NULL,
    `secretKey` TEXT NULL,
    `webhookSecret` TEXT NULL,
    `merchantId` VARCHAR(191) NULL,
    `stripeConnectClientId` TEXT NULL,
    `config` JSON NULL,
    `configuredBy` VARCHAR(191) NULL,
    `lastTestedAt` DATETIME(3) NULL,
    `lastTestResult` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `PaymentGateway_companyId_idx`(`companyId`),
    INDEX `PaymentGateway_provider_idx`(`provider`),
    INDEX `PaymentGateway_isEnabled_idx`(`isEnabled`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PlaidAccount` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `accessToken` TEXT NOT NULL,
    `itemId` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `accountName` VARCHAR(191) NULL,
    `accountMask` VARCHAR(191) NULL,
    `accountType` VARCHAR(191) NULL,
    `accountSubtype` VARCHAR(191) NULL,
    `institutionId` VARCHAR(191) NULL,
    `institutionName` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `linkedBy` VARCHAR(191) NULL,
    `lastSyncAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `PlaidAccount_companyId_idx`(`companyId`),
    INDEX `PlaidAccount_accountId_idx`(`accountId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Invoice` (
    `id` VARCHAR(191) NOT NULL,
    `invoiceNumber` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `externalInvoiceId` VARCHAR(191) NULL,
    `externalInvoiceUrl` VARCHAR(191) NULL,
    `type` ENUM('SUBSCRIPTION', 'TRIAL_SUBSCRIPTION', 'STOREFRONT', 'CUSTOM', 'RECURRING') NOT NULL DEFAULT 'CUSTOM',
    `status` ENUM('DRAFT', 'SENT', 'VIEWED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED', 'REFUNDED') NOT NULL DEFAULT 'DRAFT',
    `customerEmail` VARCHAR(191) NULL,
    `customerName` VARCHAR(191) NULL,
    `customerPhone` VARCHAR(191) NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `tax` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `discount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `total` DECIMAL(10, 2) NOT NULL,
    `items` JSON NOT NULL,
    `issueDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `dueDate` DATETIME(3) NOT NULL,
    `paidAt` DATETIME(3) NULL,
    `paymentMethod` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `terms` TEXT NULL,
    `internalNotes` TEXT NULL,
    `createdBy` VARCHAR(191) NULL,
    `sentAt` DATETIME(3) NULL,
    `fileRecordId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Invoice_invoiceNumber_key`(`invoiceNumber`),
    UNIQUE INDEX `Invoice_fileRecordId_key`(`fileRecordId`),
    INDEX `Invoice_companyId_idx`(`companyId`),
    INDEX `Invoice_userId_idx`(`userId`),
    INDEX `Invoice_invoiceNumber_idx`(`invoiceNumber`),
    INDEX `Invoice_status_idx`(`status`),
    INDEX `Invoice_type_idx`(`type`),
    INDEX `Invoice_dueDate_idx`(`dueDate`),
    INDEX `Invoice_fileRecordId_idx`(`fileRecordId`),
    UNIQUE INDEX `Invoice_externalInvoiceId_key`(`externalInvoiceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Payment` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `gatewayId` VARCHAR(191) NULL,
    `invoiceId` VARCHAR(191) NULL,
    `orderId` VARCHAR(191) NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `currency` VARCHAR(191) NOT NULL DEFAULT 'USD',
    `status` ENUM('PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELED', 'REFUNDED', 'PARTIALLY_REFUNDED') NOT NULL DEFAULT 'PENDING',
    `paymentMethod` VARCHAR(191) NULL,
    `gatewayReference` VARCHAR(191) NULL,
    `gatewayResponse` JSON NULL,
    `customerEmail` VARCHAR(191) NULL,
    `customerName` VARCHAR(191) NULL,
    `processedAt` DATETIME(3) NULL,
    `failedAt` DATETIME(3) NULL,
    `refundedAt` DATETIME(3) NULL,
    `refundAmount` DECIMAL(10, 2) NULL,
    `refundReason` VARCHAR(191) NULL,
    `refundReference` VARCHAR(191) NULL,
    `description` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Payment_companyId_idx`(`companyId`),
    INDEX `Payment_gatewayId_idx`(`gatewayId`),
    INDEX `Payment_invoiceId_idx`(`invoiceId`),
    INDEX `Payment_orderId_idx`(`orderId`),
    INDEX `Payment_status_idx`(`status`),
    INDEX `Payment_paymentMethod_idx`(`paymentMethod`),
    INDEX `Payment_gatewayReference_idx`(`gatewayReference`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaymentWebhook` (
    `id` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(191) NOT NULL,
    `eventType` VARCHAR(191) NOT NULL,
    `eventId` VARCHAR(191) NULL,
    `payload` JSON NOT NULL,
    `signature` VARCHAR(191) NULL,
    `processed` BOOLEAN NOT NULL DEFAULT false,
    `processedAt` DATETIME(3) NULL,
    `processingError` TEXT NULL,
    `paymentId` VARCHAR(191) NULL,
    `ipAddress` VARCHAR(191) NULL,
    `userAgent` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `PaymentWebhook_eventId_key`(`eventId`),
    INDEX `PaymentWebhook_provider_idx`(`provider`),
    INDEX `PaymentWebhook_eventType_idx`(`eventType`),
    INDEX `PaymentWebhook_processed_idx`(`processed`),
    INDEX `PaymentWebhook_eventId_idx`(`eventId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FailedLoginAttempt` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `ipAddress` VARCHAR(191) NOT NULL,
    `ipv4` VARCHAR(191) NULL,
    `ipv6` VARCHAR(191) NULL,
    `city` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `countryCode` VARCHAR(191) NULL,
    `countryFlag` VARCHAR(191) NULL,
    `latitude` DOUBLE NULL,
    `longitude` DOUBLE NULL,
    `timezone` VARCHAR(191) NULL,
    `userAgent` VARCHAR(191) NULL,
    `attemptedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `userId` VARCHAR(191) NULL,

    INDEX `FailedLoginAttempt_email_idx`(`email`),
    INDEX `FailedLoginAttempt_ipAddress_idx`(`ipAddress`),
    INDEX `FailedLoginAttempt_attemptedAt_idx`(`attemptedAt`),
    INDEX `FailedLoginAttempt_userId_idx`(`userId`),
    INDEX `FailedLoginAttempt_ipAddress_attemptedAt_idx`(`ipAddress`, `attemptedAt`),
    INDEX `FailedLoginAttempt_email_attemptedAt_idx`(`email`, `attemptedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IpBlacklist` (
    `id` VARCHAR(191) NOT NULL,
    `ipAddress` VARCHAR(191) NOT NULL,
    `ipv4` VARCHAR(191) NULL,
    `ipv6` VARCHAR(191) NULL,
    `city` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `countryCode` VARCHAR(191) NULL,
    `countryFlag` VARCHAR(191) NULL,
    `latitude` DOUBLE NULL,
    `longitude` DOUBLE NULL,
    `reason` VARCHAR(191) NOT NULL,
    `failedAttempts` INTEGER NOT NULL DEFAULT 0,
    `blockedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `blockedUntil` DATETIME(3) NOT NULL,
    `blockedById` VARCHAR(191) NULL,
    `isAutoBlocked` BOOLEAN NOT NULL DEFAULT true,
    `isPermanent` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `IpBlacklist_ipAddress_key`(`ipAddress`),
    INDEX `IpBlacklist_ipAddress_idx`(`ipAddress`),
    INDEX `IpBlacklist_blockedUntil_idx`(`blockedUntil`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StorageProvider` (
    `id` VARCHAR(191) NOT NULL,
    `provider` ENUM('LOCAL', 'GOOGLE_DRIVE', 'ONEDRIVE', 'AWS_S3', 'DIGITALOCEAN') NOT NULL DEFAULT 'LOCAL',
    `isActive` BOOLEAN NOT NULL DEFAULT false,
    `config` TEXT NULL,
    `lastTestedAt` DATETIME(3) NULL,
    `isConnected` BOOLEAN NOT NULL DEFAULT false,
    `lastError` TEXT NULL,
    `scope` VARCHAR(191) NOT NULL DEFAULT 'GLOBAL',
    `companyId` VARCHAR(191) NULL,
    `enableGlobalBackup` BOOLEAN NOT NULL DEFAULT false,
    `createdById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `StorageProvider_provider_idx`(`provider`),
    INDEX `StorageProvider_isActive_idx`(`isActive`),
    INDEX `StorageProvider_scope_idx`(`scope`),
    INDEX `StorageProvider_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VideoProviderConfig` (
    `id` VARCHAR(191) NOT NULL,
    `scope` VARCHAR(191) NOT NULL DEFAULT 'GLOBAL',
    `ltxApiKey` TEXT NULL,
    `ltxSecret` TEXT NULL,
    `ltxEnabled` BOOLEAN NOT NULL DEFAULT false,
    `hfApiToken` TEXT NULL,
    `hfEnabled` BOOLEAN NOT NULL DEFAULT false,
    `primaryProvider` VARCHAR(191) NULL DEFAULT 'ltx',
    `lastTestedAt` DATETIME(3) NULL,
    `isConnected` BOOLEAN NOT NULL DEFAULT false,
    `lastError` TEXT NULL,
    `createdById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `VideoProviderConfig_scope_idx`(`scope`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VideoGenerationJob` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `sectionId` VARCHAR(191) NOT NULL,
    `variantId` VARCHAR(191) NOT NULL,
    `prompt` TEXT NOT NULL,
    `duration` INTEGER NULL DEFAULT 4,
    `resolution` VARCHAR(191) NULL DEFAULT '1920x1080',
    `status` VARCHAR(191) NOT NULL DEFAULT 'QUEUED',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `provider` VARCHAR(191) NULL,
    `resultUrl` TEXT NULL,
    `error` TEXT NULL,
    `startedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `VideoGenerationJob_companyId_idx`(`companyId`),
    INDEX `VideoGenerationJob_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VideoGenerationLog` (
    `id` VARCHAR(191) NOT NULL,
    `jobId` VARCHAR(191) NOT NULL,
    `level` VARCHAR(191) NOT NULL DEFAULT 'info',
    `message` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `VideoGenerationLog_jobId_idx`(`jobId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StorefrontConversation` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `createdBy` VARCHAR(191) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
    `lastMessageAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `StorefrontConversation_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StorefrontMessage` (
    `id` VARCHAR(191) NOT NULL,
    `conversationId` VARCHAR(191) NOT NULL,
    `role` VARCHAR(191) NOT NULL,
    `content` TEXT NULL,
    `toolsUsed` JSON NULL,
    `specVersionId` VARCHAR(191) NULL,
    `isApplied` BOOLEAN NOT NULL DEFAULT false,
    `isPreviewOnly` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `StorefrontMessage_conversationId_idx`(`conversationId`),
    INDEX `StorefrontMessage_specVersionId_idx`(`specVersionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StorefrontSpecVersion` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `spec` JSON NULL,
    `createdBy` VARCHAR(191) NULL,
    `messageId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `appliedAt` DATETIME(3) NULL,
    `title` VARCHAR(191) NULL,
    `source` VARCHAR(191) NULL DEFAULT 'ai',

    INDEX `StorefrontSpecVersion_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TelemetryEvent` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `eventType` VARCHAR(191) NOT NULL,
    `payload` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `TelemetryEvent_companyId_idx`(`companyId`),
    INDEX `TelemetryEvent_eventType_idx`(`eventType`),
    INDEX `TelemetryEvent_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Lead` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `source` VARCHAR(191) NULL,
    `message` TEXT NULL,
    `data` JSON NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'NEW',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Lead_companyId_idx`(`companyId`),
    INDEX `Lead_email_idx`(`email`),
    INDEX `Lead_phone_idx`(`phone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WebhookConfig` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `url` TEXT NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `secret` TEXT NULL,
    `events` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `WebhookConfig_companyId_idx`(`companyId`),
    INDEX `WebhookConfig_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WebhookDelivery` (
    `id` VARCHAR(191) NOT NULL,
    `webhookId` VARCHAR(191) NOT NULL,
    `payload` JSON NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `responseCode` INTEGER NULL,
    `responseBody` TEXT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `lastAttemptAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `WebhookDelivery_webhookId_idx`(`webhookId`),
    INDEX `WebhookDelivery_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StorefrontWebsiteV3` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `websiteData` JSON NOT NULL,
    `qualityScore` INTEGER NOT NULL,
    `seoCompliant` BOOLEAN NOT NULL DEFAULT false,
    `accessibilityCompliant` BOOLEAN NOT NULL DEFAULT false,
    `validationWarnings` JSON NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT false,
    `generatedBy` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `publishedAt` DATETIME(3) NULL,

    INDEX `StorefrontWebsiteV3_companyId_idx`(`companyId`),
    INDEX `StorefrontWebsiteV3_companyId_isActive_idx`(`companyId`, `isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ImageProvider` (
    `id` VARCHAR(191) NOT NULL,
    `provider` ENUM('UNSPLASH', 'PEXELS') NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT false,
    `scope` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `apiKey` TEXT NULL,
    `apiSecret` TEXT NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ImageProvider_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailProvider` (
    `id` VARCHAR(191) NOT NULL,
    `provider` ENUM('NODEMAILER', 'SMTP', 'GMAIL', 'GOOGLE_OAUTH', 'OFFICE365', 'SENDGRID', 'MAILGUN', 'AWS_SES', 'RESEND') NOT NULL DEFAULT 'SMTP',
    `isActive` BOOLEAN NOT NULL DEFAULT false,
    `smtpHost` VARCHAR(191) NULL,
    `smtpPort` INTEGER NULL DEFAULT 587,
    `smtpUsername` VARCHAR(191) NULL,
    `smtpPassword` TEXT NULL,
    `smtpSecure` BOOLEAN NOT NULL DEFAULT true,
    `sendgridApiKey` TEXT NULL,
    `mailgunApiKey` TEXT NULL,
    `mailgunDomain` VARCHAR(191) NULL,
    `awsRegion` VARCHAR(191) NULL,
    `awsAccessKey` TEXT NULL,
    `awsSecretKey` TEXT NULL,
    `resendApiKey` TEXT NULL,
    `office365TenantId` VARCHAR(191) NULL,
    `office365ClientId` VARCHAR(191) NULL,
    `office365ClientSecret` TEXT NULL,
    `office365FromEmail` VARCHAR(191) NULL,
    `googleClientId` VARCHAR(191) NULL,
    `googleClientSecret` TEXT NULL,
    `googleFromEmail` VARCHAR(191) NULL,
    `googleRefreshToken` TEXT NULL,
    `fromEmail` VARCHAR(191) NULL,
    `fromName` VARCHAR(191) NULL,
    `replyToEmail` VARCHAR(191) NULL,
    `lastTestedAt` DATETIME(3) NULL,
    `isConnected` BOOLEAN NOT NULL DEFAULT false,
    `lastError` TEXT NULL,
    `scope` VARCHAR(191) NOT NULL DEFAULT 'GLOBAL',
    `companyId` VARCHAR(191) NULL,
    `createdById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `EmailProvider_provider_idx`(`provider`),
    INDEX `EmailProvider_isActive_idx`(`isActive`),
    INDEX `EmailProvider_scope_idx`(`scope`),
    INDEX `EmailProvider_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CaptchaProvider` (
    `id` VARCHAR(191) NOT NULL,
    `provider` ENUM('GOOGLE_RECAPTCHA') NOT NULL DEFAULT 'GOOGLE_RECAPTCHA',
    `isActive` BOOLEAN NOT NULL DEFAULT false,
    `siteKey` VARCHAR(191) NULL,
    `secretKey` TEXT NULL,
    `scope` VARCHAR(191) NOT NULL DEFAULT 'GLOBAL',
    `companyId` VARCHAR(191) NULL,
    `createdById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CaptchaProvider_provider_idx`(`provider`),
    INDEX `CaptchaProvider_isActive_idx`(`isActive`),
    INDEX `CaptchaProvider_scope_idx`(`scope`),
    INDEX `CaptchaProvider_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UserEmailProvider` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `provider` ENUM('NODEMAILER', 'SMTP', 'GMAIL', 'GOOGLE_OAUTH', 'OFFICE365', 'SENDGRID', 'MAILGUN', 'AWS_SES', 'RESEND') NOT NULL DEFAULT 'SMTP',
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `canSendAdHoc` BOOLEAN NOT NULL DEFAULT true,
    `canSendMarketing` BOOLEAN NOT NULL DEFAULT false,
    `smtpHost` VARCHAR(191) NULL,
    `smtpPort` INTEGER NULL DEFAULT 587,
    `smtpUsername` VARCHAR(191) NULL,
    `smtpPassword` TEXT NULL,
    `smtpSecure` BOOLEAN NOT NULL DEFAULT true,
    `office365TenantId` VARCHAR(191) NULL,
    `office365ClientId` VARCHAR(191) NULL,
    `office365ClientSecret` TEXT NULL,
    `office365AccessToken` TEXT NULL,
    `office365RefreshToken` TEXT NULL,
    `office365TokenExpiry` DATETIME(3) NULL,
    `office365FromEmail` VARCHAR(191) NULL,
    `googleClientId` VARCHAR(191) NULL,
    `googleClientSecret` TEXT NULL,
    `googleAccessToken` TEXT NULL,
    `googleRefreshToken` TEXT NULL,
    `googleTokenExpiry` DATETIME(3) NULL,
    `googleFromEmail` VARCHAR(191) NULL,
    `fromEmail` VARCHAR(191) NULL,
    `fromName` VARCHAR(191) NULL,
    `replyToEmail` VARCHAR(191) NULL,
    `lastTestedAt` DATETIME(3) NULL,
    `isConnected` BOOLEAN NOT NULL DEFAULT false,
    `lastError` TEXT NULL,
    `lastUsedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `UserEmailProvider_userId_idx`(`userId`),
    INDEX `UserEmailProvider_isActive_idx`(`isActive`),
    INDEX `UserEmailProvider_provider_idx`(`provider`),
    UNIQUE INDEX `UserEmailProvider_userId_provider_key`(`userId`, `provider`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AiProviderSetting` (
    `id` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(191) NOT NULL DEFAULT 'openai',
    `scope` VARCHAR(191) NOT NULL DEFAULT 'GLOBAL',
    `apiKey` TEXT NOT NULL,
    `model` VARCHAR(191) NULL,
    `apiBase` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `AiProviderSetting_scope_provider_idx`(`scope`, `provider`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `HederaSetting` (
    `id` VARCHAR(191) NOT NULL,
    `scope` VARCHAR(191) NOT NULL DEFAULT 'GLOBAL',
    `hederaAccount` TEXT NULL,
    `topicId` VARCHAR(191) NULL,
    `evmAddress` VARCHAR(191) NULL,
    `keyType` VARCHAR(191) NULL,
    `hederaHexKey` TEXT NULL,
    `hederaDerKey` TEXT NULL,
    `hederaDerPub` TEXT NULL,
    `hashSalt` TEXT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT false,
    `network` ENUM('MAINNET', 'PREVIEWNET', 'TESTNET') NOT NULL DEFAULT 'TESTNET',
    `currentBalance` DECIMAL(20, 8) NULL,
    `lowBalanceThreshold` DECIMAL(20, 8) NOT NULL DEFAULT 10,
    `lastBalanceCheck` DATETIME(3) NULL,
    `balanceAlertSent` BOOLEAN NOT NULL DEFAULT false,
    `estimatedCostPerTx` DECIMAL(20, 8) NOT NULL DEFAULT 0.0001,
    `totalTransactions` INTEGER NOT NULL DEFAULT 0,
    `totalCostHbar` DECIMAL(20, 8) NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `HederaSetting_scope_idx`(`scope`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CompanyHederaSetting` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `historicalAnchored` BOOLEAN NOT NULL DEFAULT false,
    `historicalJobId` VARCHAR(191) NULL,
    `enabledById` VARCHAR(191) NULL,
    `enabledAt` DATETIME(3) NULL,
    `monthlyBudgetHbar` DECIMAL(20, 8) NULL,
    `currentMonthSpent` DECIMAL(20, 8) NOT NULL DEFAULT 0,
    `budgetResetDate` DATETIME(3) NULL,
    `budgetExceeded` BOOLEAN NOT NULL DEFAULT false,
    `transactionCount` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `CompanyHederaSetting_companyId_key`(`companyId`),
    INDEX `CompanyHederaSetting_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `HederaCompanyAudit` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `actorId` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `details` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `HederaCompanyAudit_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `HederaTransaction` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `hash` VARCHAR(191) NOT NULL,
    `topicId` VARCHAR(191) NOT NULL,
    `transactionId` VARCHAR(191) NULL,
    `consensusTimestamp` DATETIME(3) NULL,
    `costHbar` DECIMAL(20, 8) NULL,
    `balanceAfter` DECIMAL(20, 8) NULL,
    `auditLogId` VARCHAR(191) NULL,
    `outboxJobId` VARCHAR(191) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `HederaTransaction_hash_key`(`hash`),
    INDEX `HederaTransaction_companyId_idx`(`companyId`),
    INDEX `HederaTransaction_hash_idx`(`hash`),
    INDEX `HederaTransaction_status_idx`(`status`),
    INDEX `HederaTransaction_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `HederaCostAlert` (
    `id` VARCHAR(191) NOT NULL,
    `alertType` VARCHAR(191) NOT NULL,
    `severity` VARCHAR(191) NOT NULL,
    `message` TEXT NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `acknowledged` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `HederaCostAlert_alertType_idx`(`alertType`),
    INDEX `HederaCostAlert_acknowledged_idx`(`acknowledged`),
    INDEX `HederaCostAlert_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OutboxJob` (
    `id` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `payload` JSON NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `lastError` TEXT NULL,
    `runAt` DATETIME(3) NULL,
    `lockedAt` DATETIME(3) NULL,
    `lockId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `OutboxJob_status_idx`(`status`),
    INDEX `OutboxJob_runAt_idx`(`runAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailTemplate` (
    `id` VARCHAR(191) NOT NULL,
    `type` ENUM('PASSWORD_RESET', 'WELCOME_CUSTOMER', 'WELCOME_STAFF', 'ACCOUNT_VERIFICATION', 'VERIFY_EMAIL', 'PASSWORD_CHANGED', 'INVOICE_SENT', 'PAYMENT_RECEIVED', 'APPOINTMENT_REMINDER', 'BLACK_FRIDAY_SALE', 'CHRISTMAS_SALE', 'NEW_YEAR_SALE', 'VALENTINES_DAY_SALE', 'SPRING_SALE', 'SUMMER_SALE', 'FALL_SALE', 'CYBER_MONDAY_SALE', 'MEMORIAL_DAY_SALE', 'INDEPENDENCE_DAY_SALE', 'LABOR_DAY_SALE', 'THANKSGIVING_SALE', 'CUSTOM') NOT NULL,
    `category` ENUM('TRANSACTIONAL', 'MARKETING', 'SEASONAL', 'BUSINESS', 'CUSTOM') NOT NULL DEFAULT 'TRANSACTIONAL',
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `subject` VARCHAR(191) NOT NULL,
    `bodyHtml` TEXT NOT NULL,
    `bodyText` TEXT NULL,
    `contentBlocks` JSON NULL,
    `variables` JSON NULL,
    `scope` VARCHAR(191) NOT NULL DEFAULT 'GLOBAL',
    `companyId` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `isDefault` BOOLEAN NOT NULL DEFAULT false,
    `isSystem` BOOLEAN NOT NULL DEFAULT false,
    `isCustomHtml` BOOLEAN NOT NULL DEFAULT false,
    `createdById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `EmailTemplate_type_idx`(`type`),
    INDEX `EmailTemplate_category_idx`(`category`),
    INDEX `EmailTemplate_isActive_idx`(`isActive`),
    INDEX `EmailTemplate_scope_idx`(`scope`),
    INDEX `EmailTemplate_companyId_idx`(`companyId`),
    UNIQUE INDEX `EmailTemplate_type_scope_companyId_key`(`type`, `scope`, `companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Team` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Team_companyId_idx`(`companyId`),
    INDEX `Team_name_idx`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TeamMember` (
    `id` VARCHAR(191) NOT NULL,
    `teamId` VARCHAR(191) NOT NULL,
    `staffId` VARCHAR(191) NOT NULL,
    `role` ENUM('ADMIN', 'MANAGER', 'STAFF', 'CONTRACTOR') NOT NULL DEFAULT 'STAFF',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `TeamMember_teamId_idx`(`teamId`),
    INDEX `TeamMember_staffId_idx`(`staffId`),
    INDEX `TeamMember_role_idx`(`role`),
    UNIQUE INDEX `TeamMember_teamId_staffId_key`(`teamId`, `staffId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Project` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `teamId` VARCHAR(191) NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `subscriberCompanyId` VARCHAR(191) NULL,
    `customerId` VARCHAR(191) NULL,
    `projectManagerId` VARCHAR(191) NULL,
    `teamLeadId` VARCHAR(191) NULL,
    `status` ENUM('PLANNING', 'IN_PROGRESS', 'ON_HOLD', 'BLOCKED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PLANNING',
    `projectType` ENUM('INTERNAL', 'COMPANY_CUSTOMER') NOT NULL DEFAULT 'INTERNAL',
    `category` ENUM('INTERNAL', 'WEB_DEVELOPMENT', 'MOBILE_APP', 'ECOMMERCE', 'BRANDING', 'MARKETING', 'SEO', 'SOCIAL_MEDIA', 'CONTENT_CREATION', 'VIDEO_PRODUCTION', 'GRAPHIC_DESIGN', 'UI_UX_DESIGN', 'SOFTWARE_DEVELOPMENT', 'CONSULTING', 'REAL_ESTATE', 'CONSTRUCTION', 'ARCHITECTURE', 'ENGINEERING', 'MANUFACTURING', 'HEALTHCARE', 'EDUCATION', 'FINANCE', 'LEGAL', 'HOSPITALITY', 'RETAIL', 'LOGISTICS', 'EVENT_PLANNING', 'OTHER') NOT NULL DEFAULT 'INTERNAL',
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `currency` VARCHAR(191) NOT NULL DEFAULT 'USD',
    `estimatedCost` DECIMAL(13, 2) NULL,
    `estimatedMarkup` DECIMAL(13, 2) NULL,
    `featuredImage` LONGTEXT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `startDate` DATETIME(3) NULL,
    `endDate` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Project_teamId_idx`(`teamId`),
    INDEX `Project_companyId_idx`(`companyId`),
    INDEX `Project_subscriberCompanyId_idx`(`subscriberCompanyId`),
    INDEX `Project_customerId_idx`(`customerId`),
    INDEX `Project_projectManagerId_idx`(`projectManagerId`),
    INDEX `Project_teamLeadId_idx`(`teamLeadId`),
    INDEX `Project_status_idx`(`status`),
    INDEX `Project_companyId_status_idx`(`companyId`, `status`),
    INDEX `Project_companyId_status_sortOrder_idx`(`companyId`, `status`, `sortOrder`),
    INDEX `Project_projectType_idx`(`projectType`),
    INDEX `Project_isFeatured_idx`(`isFeatured`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Task` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `createdById` VARCHAR(191) NOT NULL,
    `assignedToId` VARCHAR(191) NULL,
    `status` ENUM('TODO', 'IN_PROGRESS', 'IN_REVIEW', 'BLOCKED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'TODO',
    `priority` ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT') NOT NULL DEFAULT 'MEDIUM',
    `dueDate` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `timeEntry` INTEGER NOT NULL DEFAULT 0,
    `isPrivate` BOOLEAN NOT NULL DEFAULT false,
    `order` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Task_projectId_idx`(`projectId`),
    INDEX `Task_createdById_idx`(`createdById`),
    INDEX `Task_assignedToId_idx`(`assignedToId`),
    INDEX `Task_status_idx`(`status`),
    INDEX `Task_priority_idx`(`priority`),
    INDEX `Task_order_idx`(`order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProjectNote` (
    `id` VARCHAR(191) NOT NULL,
    `content` TEXT NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `authorId` VARCHAR(191) NOT NULL,
    `timeEntry` INTEGER NOT NULL DEFAULT 0,
    `isPrivate` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProjectNote_projectId_idx`(`projectId`),
    INDEX `ProjectNote_authorId_idx`(`authorId`),
    INDEX `ProjectNote_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProjectDocument` (
    `id` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `url` LONGTEXT NOT NULL,
    `storageProvider` VARCHAR(191) NOT NULL,
    `documentType` ENUM('SSN_CARD', 'DRIVERS_LICENSE', 'PASSPORT', 'BIRTH_CERTIFICATE', 'WORK_AUTHORIZATION', 'W4_TAX_FORM', 'STATE_TAX_FORM', 'I9_FORM', 'DIRECT_DEPOSIT_FORM', 'EMPLOYEE_HANDBOOK_SIGNED', 'NDA_SIGNED', 'CONTRACT_SIGNED', 'INSURANCE_CARD', 'OTHER') NULL,
    `notes` TEXT NULL,
    `uploadedById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProjectDocument_projectId_idx`(`projectId`),
    INDEX `ProjectDocument_uploadedById_idx`(`uploadedById`),
    INDEX `ProjectDocument_storageProvider_idx`(`storageProvider`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProjectFinancialEntry` (
    `id` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `entryType` ENUM('EXPENSE', 'PURCHASE') NOT NULL,
    `description` TEXT NULL,
    `vendor` VARCHAR(191) NULL,
    `referenceId` VARCHAR(191) NULL,
    `amount` DECIMAL(13, 2) NOT NULL,
    `cost` DECIMAL(13, 2) NOT NULL,
    `markupPercent` DECIMAL(5, 2) NULL,
    `markupAmount` DECIMAL(13, 2) NULL,
    `currency` VARCHAR(191) NOT NULL DEFAULT 'USD',
    `occurrenceDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `receiptUrl` LONGTEXT NULL,
    `notes` TEXT NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProjectFinancialEntry_projectId_idx`(`projectId`),
    INDEX `ProjectFinancialEntry_entryType_idx`(`entryType`),
    INDEX `ProjectFinancialEntry_createdById_idx`(`createdById`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmploymentDocument` (
    `id` VARCHAR(191) NOT NULL,
    `staffId` VARCHAR(191) NOT NULL,
    `docType` ENUM('SSN_CARD', 'DRIVERS_LICENSE', 'PASSPORT', 'BIRTH_CERTIFICATE', 'WORK_AUTHORIZATION', 'W4_TAX_FORM', 'STATE_TAX_FORM', 'I9_FORM', 'DIRECT_DEPOSIT_FORM', 'EMPLOYEE_HANDBOOK_SIGNED', 'NDA_SIGNED', 'CONTRACT_SIGNED', 'INSURANCE_CARD', 'OTHER') NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `fileSize` INTEGER NOT NULL,
    `mimeType` VARCHAR(191) NOT NULL,
    `primaryPath` VARCHAR(191) NOT NULL,
    `backupPath` VARCHAR(191) NULL,
    `storageProvider` VARCHAR(191) NOT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
    `uploadedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewedAt` DATETIME(3) NULL,
    `reviewedBy` VARCHAR(191) NULL,
    `rejectionReason` TEXT NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `EmploymentDocument_staffId_idx`(`staffId`),
    INDEX `EmploymentDocument_status_idx`(`status`),
    INDEX `EmploymentDocument_docType_idx`(`docType`),
    INDEX `EmploymentDocument_uploadedAt_idx`(`uploadedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OnboardingToken` (
    `id` VARCHAR(191) NOT NULL,
    `token` VARCHAR(191) NOT NULL,
    `staffId` VARCHAR(191) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `usedAt` DATETIME(3) NULL,
    `isUsed` BOOLEAN NOT NULL DEFAULT false,
    `step1Complete` BOOLEAN NOT NULL DEFAULT false,
    `step2Complete` BOOLEAN NOT NULL DEFAULT false,
    `step3Complete` BOOLEAN NOT NULL DEFAULT false,
    `step4Complete` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `OnboardingToken_token_key`(`token`),
    UNIQUE INDEX `OnboardingToken_staffId_key`(`staffId`),
    INDEX `OnboardingToken_token_idx`(`token`),
    INDEX `OnboardingToken_staffId_idx`(`staffId`),
    INDEX `OnboardingToken_expiresAt_idx`(`expiresAt`),
    INDEX `OnboardingToken_isUsed_idx`(`isUsed`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OAuthOnboarding` (
    `id` VARCHAR(191) NOT NULL,
    `token` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `requestedPlan` VARCHAR(191) NULL,
    `context` VARCHAR(191) NOT NULL DEFAULT 'root',
    `companyId` VARCHAR(191) NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `usedAt` DATETIME(3) NULL,
    `isUsed` BOOLEAN NOT NULL DEFAULT false,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `OAuthOnboarding_token_key`(`token`),
    UNIQUE INDEX `OAuthOnboarding_userId_key`(`userId`),
    INDEX `OAuthOnboarding_token_idx`(`token`),
    INDEX `OAuthOnboarding_userId_idx`(`userId`),
    INDEX `OAuthOnboarding_expiresAt_idx`(`expiresAt`),
    INDEX `OAuthOnboarding_isUsed_idx`(`isUsed`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TimeEntry` (
    `id` VARCHAR(191) NOT NULL,
    `staffId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `clockIn` DATETIME(3) NOT NULL,
    `clockOut` DATETIME(3) NULL,
    `breakStart` DATETIME(3) NULL,
    `breakEnd` DATETIME(3) NULL,
    `breakMinutes` INTEGER NOT NULL DEFAULT 0,
    `totalMinutes` INTEGER NULL,
    `totalHours` DECIMAL(5, 2) NULL,
    `status` ENUM('CLOCKED_IN', 'ON_BREAK', 'CLOCKED_OUT') NOT NULL DEFAULT 'CLOCKED_IN',
    `notes` TEXT NULL,
    `ipAddress` VARCHAR(191) NULL,
    `location` VARCHAR(191) NULL,
    `isApproved` BOOLEAN NOT NULL DEFAULT false,
    `approvedBy` VARCHAR(191) NULL,
    `approvedAt` DATETIME(3) NULL,
    `payrollEntryId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `TimeEntry_staffId_idx`(`staffId`),
    INDEX `TimeEntry_companyId_idx`(`companyId`),
    INDEX `TimeEntry_clockIn_idx`(`clockIn`),
    INDEX `TimeEntry_status_idx`(`status`),
    INDEX `TimeEntry_isApproved_idx`(`isApproved`),
    INDEX `TimeEntry_payrollEntryId_idx`(`payrollEntryId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FileFolder` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `path` VARCHAR(191) NOT NULL,
    `parentId` VARCHAR(191) NULL,
    `type` ENUM('SHARED', 'EMPLOYEE', 'CONTRACTOR', 'CUSTOM') NOT NULL DEFAULT 'CUSTOM',
    `ownerId` VARCHAR(191) NULL,
    `isPasswordProtected` BOOLEAN NOT NULL DEFAULT false,
    `passwordHash` VARCHAR(191) NULL,
    `fileCount` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `FileFolder_companyId_idx`(`companyId`),
    INDEX `FileFolder_parentId_idx`(`parentId`),
    INDEX `FileFolder_type_idx`(`type`),
    INDEX `FileFolder_ownerId_idx`(`ownerId`),
    UNIQUE INDEX `FileFolder_companyId_path_key`(`companyId`, `path`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FileRecord` (
    `id` VARCHAR(191) NOT NULL,
    `folderId` VARCHAR(191) NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `fileSize` INTEGER NOT NULL,
    `mimeType` VARCHAR(191) NOT NULL,
    `primaryPath` VARCHAR(191) NOT NULL,
    `backupPath` VARCHAR(191) NULL,
    `storageProvider` VARCHAR(191) NOT NULL,
    `uploadedById` VARCHAR(191) NULL,
    `description` TEXT NULL,
    `tags` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `FileRecord_folderId_idx`(`folderId`),
    INDEX `FileRecord_uploadedById_idx`(`uploadedById`),
    INDEX `FileRecord_fileName_idx`(`fileName`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Ledger` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `totalRevenue` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `totalExpenses` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `totalPayroll` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `currentBalance` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `plaidAccessToken` TEXT NULL,
    `plaidItemId` VARCHAR(191) NULL,
    `plaidAccountId` VARCHAR(191) NULL,
    `bankName` VARCHAR(191) NULL,
    `accountLast4` VARCHAR(191) NULL,
    `accountType` VARCHAR(191) NULL,
    `stripeAccountId` VARCHAR(191) NULL,
    `stripeConnectedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Ledger_companyId_key`(`companyId`),
    UNIQUE INDEX `Ledger_stripeAccountId_key`(`stripeAccountId`),
    INDEX `Ledger_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Order` (
    `id` VARCHAR(191) NOT NULL,
    `orderNumber` VARCHAR(191) NOT NULL,
    `ledgerId` VARCHAR(191) NOT NULL,
    `customerEmail` VARCHAR(191) NULL,
    `customerName` VARCHAR(191) NULL,
    `status` ENUM('PENDING', 'CONFIRMED', 'PROCESSING', 'FULFILLED', 'CANCELLED', 'REFUNDED') NOT NULL DEFAULT 'PENDING',
    `totalAmount` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `taxAmount` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `taxRegion` VARCHAR(191) NULL,
    `taxRate` DECIMAL(5, 2) NULL,
    `items` JSON NOT NULL,
    `notes` TEXT NULL,
    `orderedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `fulfilledAt` DATETIME(3) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Order_orderNumber_key`(`orderNumber`),
    INDEX `Order_ledgerId_idx`(`ledgerId`),
    INDEX `Order_status_idx`(`status`),
    INDEX `Order_orderedAt_idx`(`orderedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LedgerInvoice` (
    `id` VARCHAR(191) NOT NULL,
    `invoiceNumber` VARCHAR(191) NOT NULL,
    `ledgerId` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NULL,
    `customerEmail` VARCHAR(191) NULL,
    `customerName` VARCHAR(191) NULL,
    `status` ENUM('DRAFT', 'SENT', 'VIEWED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED', 'REFUNDED') NOT NULL DEFAULT 'DRAFT',
    `totalAmount` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `paidAmount` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `taxAmount` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `paymentMethod` VARCHAR(191) NULL,
    `paidAt` DATETIME(3) NULL,
    `dueDate` DATETIME(3) NULL,
    `stripePaymentIntentId` VARCHAR(191) NULL,
    `stripeChargeId` VARCHAR(191) NULL,
    `pdfUrl` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `issuedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `LedgerInvoice_invoiceNumber_key`(`invoiceNumber`),
    INDEX `LedgerInvoice_ledgerId_idx`(`ledgerId`),
    INDEX `LedgerInvoice_orderId_idx`(`orderId`),
    INDEX `LedgerInvoice_status_idx`(`status`),
    INDEX `LedgerInvoice_dueDate_idx`(`dueDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PayrollJurisdiction` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `countryCode` VARCHAR(191) NOT NULL,
    `regionCode` VARCHAR(191) NULL,
    `taxConfig` JSON NOT NULL,
    `requiredForms` JSON NULL,
    `filingFrequency` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `PayrollJurisdiction_code_key`(`code`),
    INDEX `PayrollJurisdiction_countryCode_idx`(`countryCode`),
    INDEX `PayrollJurisdiction_code_idx`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PayrollEntry` (
    `id` VARCHAR(191) NOT NULL,
    `ledgerId` VARCHAR(191) NOT NULL,
    `staffId` VARCHAR(191) NOT NULL,
    `periodStart` DATETIME(3) NOT NULL,
    `periodEnd` DATETIME(3) NOT NULL,
    `payDate` DATETIME(3) NOT NULL,
    `grossAmount` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `taxWithheld` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `deductions` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `netAmount` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `taxRegion` VARCHAR(191) NULL,
    `taxBreakdown` JSON NULL,
    `status` ENUM('PENDING', 'PROCESSING', 'PAID', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `paidAt` DATETIME(3) NULL,
    `stripeTransferId` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `jurisdictionId` VARCHAR(191) NULL,
    `currency` VARCHAR(191) NOT NULL DEFAULT 'USD',
    `hoursWorked` DECIMAL(8, 2) NULL,
    `overtimeHours` DECIMAL(8, 2) NULL,
    `deductionsBreakdown` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `PayrollEntry_ledgerId_idx`(`ledgerId`),
    INDEX `PayrollEntry_staffId_idx`(`staffId`),
    INDEX `PayrollEntry_periodStart_periodEnd_idx`(`periodStart`, `periodEnd`),
    INDEX `PayrollEntry_status_idx`(`status`),
    INDEX `PayrollEntry_jurisdictionId_idx`(`jurisdictionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ExpenseEntry` (
    `id` VARCHAR(191) NOT NULL,
    `ledgerId` VARCHAR(191) NOT NULL,
    `staffId` VARCHAR(191) NULL,
    `category` ENUM('TRAVEL', 'MEALS', 'OFFICE_SUPPLIES', 'EQUIPMENT', 'SOFTWARE', 'UTILITIES', 'RENT', 'INSURANCE', 'MARKETING', 'PROFESSIONAL_SERVICES', 'TAXES', 'PAYROLL', 'OTHER') NOT NULL,
    `amount` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `description` VARCHAR(191) NOT NULL,
    `notes` TEXT NULL,
    `receiptUrl` VARCHAR(191) NULL,
    `receiptUrls` JSON NULL,
    `expenseDate` DATETIME(3) NOT NULL,
    `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `approvedAt` DATETIME(3) NULL,
    `rejectedAt` DATETIME(3) NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'REIMBURSED') NOT NULL DEFAULT 'PENDING',
    `approvedBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ExpenseEntry_ledgerId_idx`(`ledgerId`),
    INDEX `ExpenseEntry_staffId_idx`(`staffId`),
    INDEX `ExpenseEntry_category_idx`(`category`),
    INDEX `ExpenseEntry_status_idx`(`status`),
    INDEX `ExpenseEntry_expenseDate_idx`(`expenseDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AccountingEntry` (
    `id` VARCHAR(191) NOT NULL,
    `ledgerId` VARCHAR(191) NOT NULL,
    `entryDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `description` VARCHAR(191) NOT NULL,
    `referenceNumber` VARCHAR(191) NULL,
    `accountType` ENUM('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE') NOT NULL,
    `accountName` VARCHAR(191) NOT NULL,
    `debitAmount` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `creditAmount` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `category` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `AccountingEntry_ledgerId_idx`(`ledgerId`),
    INDEX `AccountingEntry_entryDate_idx`(`entryDate`),
    INDEX `AccountingEntry_accountType_idx`(`accountType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PlanPricing` (
    `id` VARCHAR(191) NOT NULL,
    `plan` VARCHAR(191) NOT NULL,
    `monthlyPrice` DOUBLE NOT NULL,
    `monthlyPromoPrice` DOUBLE NULL,
    `annualPrice` DOUBLE NOT NULL,
    `annualPriceMonthly` DOUBLE NOT NULL,
    `transactionFeePercent` DOUBLE NOT NULL,
    `transactionFeeFixed` DOUBLE NOT NULL,
    `baseStorageGB` INTEGER NOT NULL,
    `extraStoragePricePer100GB` DOUBLE NOT NULL,
    `extraStoragePricePerGB` DOUBLE NOT NULL,
    `isPopular` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdBy` VARCHAR(191) NULL,

    UNIQUE INDEX `PlanPricing_plan_key`(`plan`),
    INDEX `PlanPricing_plan_idx`(`plan`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PromoCode` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `discountType` VARCHAR(191) NOT NULL,
    `flatFeeAmount` DECIMAL(10, 2) NULL,
    `percentageOff` INTEGER NULL,
    `freeTrialDays` INTEGER NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `expiresAt` DATETIME(3) NULL,
    `maxUses` INTEGER NULL,
    `timesUsed` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdBy` VARCHAR(191) NULL,

    UNIQUE INDEX `PromoCode_code_key`(`code`),
    INDEX `PromoCode_code_idx`(`code`),
    INDEX `PromoCode_isActive_idx`(`isActive`),
    INDEX `PromoCode_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Persona` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `promptTemplate` TEXT NULL,
    `defaultModel` VARCHAR(191) NULL,
    `promptVersion` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Persona_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CompanyVocabulary` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `key` VARCHAR(191) NOT NULL,
    `singularLabel` VARCHAR(191) NOT NULL,
    `pluralLabel` VARCHAR(191) NOT NULL,
    `schemaOverrides` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CompanyVocabulary_companyId_idx`(`companyId`),
    UNIQUE INDEX `CompanyVocabulary_companyId_key_key`(`companyId`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GeneratedSection` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `pageId` VARCHAR(191) NULL,
    `personaId` VARCHAR(191) NULL,
    `kind` ENUM('HERO', 'ABOUT', 'FOOD_MENU', 'LOGGED_IN_TOP_NAVBAR', 'LOGGED_OUT_TOP_NAVBAR', 'LOGGED_IN_SIDE_NAVBAR', 'LOGGED_OUT_SIDE_NAVBAR', 'LOGGED_IN_MOBILE_NAVBAR', 'LOGGED_OUT_MOBILE_NAVBAR', 'TESTIMONIAL', 'CTA', 'GALLERY', 'SERVICES', 'FEEDBACK', 'CUSTOM', 'PRODUCTS', 'TEAM', 'PRICING', 'FAQ', 'CONTACT', 'VALUE_PROP', 'CTA_PRIMARY', 'LEAD_CAPTURE', 'COMPARISON', 'CASE_STUDIES', 'CLIENT_LOGOS') NOT NULL,
    `layout` ENUM('IMAGE_LEFT', 'IMAGE_RIGHT', 'IMAGE_CENTER', 'SPLIT', 'TEXT_ONLY', 'CTA_GRID', 'MEDIA_COVER') NULL,
    `background` ENUM('SOLID_COLOR', 'GRADIENT', 'IMAGE_COVER', 'IMAGE_COVER_OVERLAY', 'TRANSPARENT') NULL,
    `backgroundConfig` JSON NULL,
    `componentName` VARCHAR(191) NULL,
    `schema` JSON NOT NULL,
    `props` JSON NULL,
    `variants` JSON NULL,
    `assets` JSON NULL,
    `status` ENUM('PENDING', 'GENERATED', 'ACCEPTED', 'REJECTED', 'EDITED') NOT NULL DEFAULT 'PENDING',
    `generatedBy` VARCHAR(191) NULL,
    `generatedAt` DATETIME(3) NULL,
    `acceptedAt` DATETIME(3) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `GeneratedSection_companyId_idx`(`companyId`),
    INDEX `GeneratedSection_pageId_idx`(`pageId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GeneratedPageDraft` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `pageId` VARCHAR(191) NULL,
    `pageSlug` VARCHAR(191) NULL,
    `pageTitle` VARCHAR(191) NULL,
    `name` VARCHAR(191) NULL,
    `sections` JSON NOT NULL,
    `meta` JSON NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdBy` VARCHAR(191) NULL,
    `status` ENUM('DRAFT', 'PUBLISHED') NOT NULL DEFAULT 'DRAFT',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `GeneratedPageDraft_companyId_idx`(`companyId`),
    INDEX `GeneratedPageDraft_pageId_idx`(`pageId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GenerationJob` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `sectionKind` ENUM('HERO', 'ABOUT', 'FOOD_MENU', 'LOGGED_IN_TOP_NAVBAR', 'LOGGED_OUT_TOP_NAVBAR', 'LOGGED_IN_SIDE_NAVBAR', 'LOGGED_OUT_SIDE_NAVBAR', 'LOGGED_IN_MOBILE_NAVBAR', 'LOGGED_OUT_MOBILE_NAVBAR', 'TESTIMONIAL', 'CTA', 'GALLERY', 'SERVICES', 'FEEDBACK', 'CUSTOM', 'PRODUCTS', 'TEAM', 'PRICING', 'FAQ', 'CONTACT', 'VALUE_PROP', 'CTA_PRIMARY', 'LEAD_CAPTURE', 'COMPARISON', 'CASE_STUDIES', 'CLIENT_LOGOS') NOT NULL,
    `personaId` VARCHAR(191) NULL,
    `inputPrompt` TEXT NOT NULL,
    `status` ENUM('QUEUED', 'IN_PROGRESS', 'COMPLETED', 'FAILED') NOT NULL DEFAULT 'QUEUED',
    `logs` JSON NULL,
    `startedAt` DATETIME(3) NULL,
    `finishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `GenerationJob_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Page` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `meta` JSON NULL,
    `publishedDraftId` VARCHAR(191) NULL,
    `createdBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Page_companyId_idx`(`companyId`),
    UNIQUE INDEX `Page_companyId_slug_key`(`companyId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `NavigationItem` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL,
    `pageId` VARCHAR(191) NULL,
    `url` VARCHAR(191) NULL,
    `order` INTEGER NOT NULL DEFAULT 0,
    `parentId` VARCHAR(191) NULL,
    `visible` BOOLEAN NOT NULL DEFAULT true,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `NavigationItem_companyId_idx`(`companyId`),
    INDEX `NavigationItem_pageId_idx`(`pageId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ServiceSchedule` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `serviceId` VARCHAR(191) NULL,
    `title` VARCHAR(191) NOT NULL,
    `timezone` VARCHAR(191) NULL,
    `recurrence` JSON NULL,
    `slots` JSON NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ServiceSchedule_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Booking` (
    `id` VARCHAR(191) NOT NULL,
    `scheduleId` VARCHAR(191) NOT NULL,
    `customerName` VARCHAR(191) NOT NULL,
    `customerEmail` VARCHAR(191) NOT NULL,
    `slotStart` DATETIME(3) NOT NULL,
    `slotEnd` DATETIME(3) NOT NULL,
    `status` ENUM('PENDING', 'CONFIRMED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Booking_scheduleId_idx`(`scheduleId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Asset` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `url` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Asset_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_CompanyToPayrollJurisdiction` (
    `A` VARCHAR(191) NOT NULL,
    `B` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `_CompanyToPayrollJurisdiction_AB_unique`(`A`, `B`),
    INDEX `_CompanyToPayrollJurisdiction_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Account` ADD CONSTRAINT `Account_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Session` ADD CONSTRAINT `Session_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CustomerPaymentProvider` ADD CONSTRAINT `CustomerPaymentProvider_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PasswordReset` ADD CONSTRAINT `PasswordReset_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Company` ADD CONSTRAINT `Company_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CompanyTaxInfo` ADD CONSTRAINT `CompanyTaxInfo_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AiStorefrontGenerationLog` ADD CONSTRAINT `AiStorefrontGenerationLog_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AiStorefrontGenerationLog` ADD CONSTRAINT `AiStorefrontGenerationLog_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `V4Conversation` ADD CONSTRAINT `V4Conversation_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `V4Conversation` ADD CONSTRAINT `V4Conversation_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `V4Message` ADD CONSTRAINT `V4Message_conversationId_fkey` FOREIGN KEY (`conversationId`) REFERENCES `V4Conversation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `V4Website` ADD CONSTRAINT `V4Website_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `V4Website` ADD CONSTRAINT `V4Website_conversationId_fkey` FOREIGN KEY (`conversationId`) REFERENCES `V4Conversation`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `V4Website` ADD CONSTRAINT `V4Website_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorefrontPost` ADD CONSTRAINT `StorefrontPost_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorefrontPost` ADD CONSTRAINT `StorefrontPost_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SupportArticle` ADD CONSTRAINT `SupportArticle_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SupportArticle` ADD CONSTRAINT `SupportArticle_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Testimonial` ADD CONSTRAINT `Testimonial_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Subscription` ADD CONSTRAINT `Subscription_rootCompanyId_fkey` FOREIGN KEY (`rootCompanyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Subscription` ADD CONSTRAINT `Subscription_subscriberCompanyId_fkey` FOREIGN KEY (`subscriberCompanyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Subscription` ADD CONSTRAINT `Subscription_promoCodeId_fkey` FOREIGN KEY (`promoCodeId`) REFERENCES `PromoCode`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CompanyLocation` ADD CONSTRAINT `CompanyLocation_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CompanyMember` ADD CONSTRAINT `CompanyMember_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CompanyMember` ADD CONSTRAINT `CompanyMember_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CompanyStaff` ADD CONSTRAINT `CompanyStaff_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CompanyStaff` ADD CONSTRAINT `CompanyStaff_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CompanyStaff` ADD CONSTRAINT `CompanyStaff_payrollJurisdictionId_fkey` FOREIGN KEY (`payrollJurisdictionId`) REFERENCES `PayrollJurisdiction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CompanyOAuthSetting` ADD CONSTRAINT `CompanyOAuthSetting_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Product` ADD CONSTRAINT `Product_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProductImage` ADD CONSTRAINT `ProductImage_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Service` ADD CONSTRAINT `Service_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ServiceImage` ADD CONSTRAINT `ServiceImage_serviceId_fkey` FOREIGN KEY (`serviceId`) REFERENCES `Service`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Cart` ADD CONSTRAINT `Cart_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Cart` ADD CONSTRAINT `Cart_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CartItem` ADD CONSTRAINT `CartItem_cartId_fkey` FOREIGN KEY (`cartId`) REFERENCES `Cart`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CartItem` ADD CONSTRAINT `CartItem_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CartItem` ADD CONSTRAINT `CartItem_serviceId_fkey` FOREIGN KEY (`serviceId`) REFERENCES `Service`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorefrontOrder` ADD CONSTRAINT `StorefrontOrder_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorefrontOrder` ADD CONSTRAINT `StorefrontOrder_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorefrontOrderItem` ADD CONSTRAINT `StorefrontOrderItem_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `StorefrontOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorefrontOrderItem` ADD CONSTRAINT `StorefrontOrderItem_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorefrontOrderItem` ADD CONSTRAINT `StorefrontOrderItem_serviceId_fkey` FOREIGN KEY (`serviceId`) REFERENCES `Service`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentGateway` ADD CONSTRAINT `PaymentGateway_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PlaidAccount` ADD CONSTRAINT `PlaidAccount_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_fileRecordId_fkey` FOREIGN KEY (`fileRecordId`) REFERENCES `FileRecord`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_gatewayId_fkey` FOREIGN KEY (`gatewayId`) REFERENCES `PaymentGateway`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `StorefrontOrder`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FailedLoginAttempt` ADD CONSTRAINT `FailedLoginAttempt_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IpBlacklist` ADD CONSTRAINT `IpBlacklist_blockedById_fkey` FOREIGN KEY (`blockedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VideoGenerationLog` ADD CONSTRAINT `VideoGenerationLog_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `VideoGenerationJob`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorefrontConversation` ADD CONSTRAINT `StorefrontConversation_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorefrontMessage` ADD CONSTRAINT `StorefrontMessage_conversationId_fkey` FOREIGN KEY (`conversationId`) REFERENCES `StorefrontConversation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorefrontMessage` ADD CONSTRAINT `StorefrontMessage_specVersionId_fkey` FOREIGN KEY (`specVersionId`) REFERENCES `StorefrontSpecVersion`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorefrontSpecVersion` ADD CONSTRAINT `StorefrontSpecVersion_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TelemetryEvent` ADD CONSTRAINT `TelemetryEvent_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Lead` ADD CONSTRAINT `Lead_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WebhookConfig` ADD CONSTRAINT `WebhookConfig_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WebhookDelivery` ADD CONSTRAINT `WebhookDelivery_webhookId_fkey` FOREIGN KEY (`webhookId`) REFERENCES `WebhookConfig`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorefrontWebsiteV3` ADD CONSTRAINT `StorefrontWebsiteV3_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UserEmailProvider` ADD CONSTRAINT `UserEmailProvider_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CompanyHederaSetting` ADD CONSTRAINT `CompanyHederaSetting_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailTemplate` ADD CONSTRAINT `EmailTemplate_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Team` ADD CONSTRAINT `Team_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamMember` ADD CONSTRAINT `TeamMember_teamId_fkey` FOREIGN KEY (`teamId`) REFERENCES `Team`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamMember` ADD CONSTRAINT `TeamMember_staffId_fkey` FOREIGN KEY (`staffId`) REFERENCES `CompanyStaff`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Project` ADD CONSTRAINT `Project_teamId_fkey` FOREIGN KEY (`teamId`) REFERENCES `Team`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Project` ADD CONSTRAINT `Project_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Project` ADD CONSTRAINT `Project_subscriberCompanyId_fkey` FOREIGN KEY (`subscriberCompanyId`) REFERENCES `Company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Project` ADD CONSTRAINT `Project_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Project` ADD CONSTRAINT `Project_projectManagerId_fkey` FOREIGN KEY (`projectManagerId`) REFERENCES `CompanyStaff`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Project` ADD CONSTRAINT `Project_teamLeadId_fkey` FOREIGN KEY (`teamLeadId`) REFERENCES `CompanyStaff`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Task` ADD CONSTRAINT `Task_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Task` ADD CONSTRAINT `Task_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `CompanyStaff`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Task` ADD CONSTRAINT `Task_assignedToId_fkey` FOREIGN KEY (`assignedToId`) REFERENCES `CompanyStaff`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProjectNote` ADD CONSTRAINT `ProjectNote_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProjectNote` ADD CONSTRAINT `ProjectNote_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `CompanyStaff`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProjectDocument` ADD CONSTRAINT `ProjectDocument_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProjectDocument` ADD CONSTRAINT `ProjectDocument_uploadedById_fkey` FOREIGN KEY (`uploadedById`) REFERENCES `CompanyStaff`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProjectFinancialEntry` ADD CONSTRAINT `ProjectFinancialEntry_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProjectFinancialEntry` ADD CONSTRAINT `ProjectFinancialEntry_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `CompanyStaff`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmploymentDocument` ADD CONSTRAINT `EmploymentDocument_staffId_fkey` FOREIGN KEY (`staffId`) REFERENCES `CompanyStaff`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OnboardingToken` ADD CONSTRAINT `OnboardingToken_staffId_fkey` FOREIGN KEY (`staffId`) REFERENCES `CompanyStaff`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OAuthOnboarding` ADD CONSTRAINT `OAuthOnboarding_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TimeEntry` ADD CONSTRAINT `TimeEntry_staffId_fkey` FOREIGN KEY (`staffId`) REFERENCES `CompanyStaff`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TimeEntry` ADD CONSTRAINT `TimeEntry_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TimeEntry` ADD CONSTRAINT `TimeEntry_payrollEntryId_fkey` FOREIGN KEY (`payrollEntryId`) REFERENCES `PayrollEntry`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FileFolder` ADD CONSTRAINT `FileFolder_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FileFolder` ADD CONSTRAINT `FileFolder_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `FileFolder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FileRecord` ADD CONSTRAINT `FileRecord_folderId_fkey` FOREIGN KEY (`folderId`) REFERENCES `FileFolder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FileRecord` ADD CONSTRAINT `FileRecord_uploadedById_fkey` FOREIGN KEY (`uploadedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Ledger` ADD CONSTRAINT `Ledger_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_ledgerId_fkey` FOREIGN KEY (`ledgerId`) REFERENCES `Ledger`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerInvoice` ADD CONSTRAINT `LedgerInvoice_ledgerId_fkey` FOREIGN KEY (`ledgerId`) REFERENCES `Ledger`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerInvoice` ADD CONSTRAINT `LedgerInvoice_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PayrollEntry` ADD CONSTRAINT `PayrollEntry_ledgerId_fkey` FOREIGN KEY (`ledgerId`) REFERENCES `Ledger`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PayrollEntry` ADD CONSTRAINT `PayrollEntry_staffId_fkey` FOREIGN KEY (`staffId`) REFERENCES `CompanyStaff`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PayrollEntry` ADD CONSTRAINT `PayrollEntry_jurisdictionId_fkey` FOREIGN KEY (`jurisdictionId`) REFERENCES `PayrollJurisdiction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExpenseEntry` ADD CONSTRAINT `ExpenseEntry_ledgerId_fkey` FOREIGN KEY (`ledgerId`) REFERENCES `Ledger`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExpenseEntry` ADD CONSTRAINT `ExpenseEntry_staffId_fkey` FOREIGN KEY (`staffId`) REFERENCES `CompanyStaff`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AccountingEntry` ADD CONSTRAINT `AccountingEntry_ledgerId_fkey` FOREIGN KEY (`ledgerId`) REFERENCES `Ledger`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CompanyToPayrollJurisdiction` ADD CONSTRAINT `_CompanyToPayrollJurisdiction_A_fkey` FOREIGN KEY (`A`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CompanyToPayrollJurisdiction` ADD CONSTRAINT `_CompanyToPayrollJurisdiction_B_fkey` FOREIGN KEY (`B`) REFERENCES `PayrollJurisdiction`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

