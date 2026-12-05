/**
 * Every column this application stores encrypted, as `{ model, fields }`.
 *
 * Shared by the two crypto sweeps — `scripts/migrate-legacy-cbc.ts` (weak
 * primitive) and `scripts/reencrypt-legacy-gcm.ts` (key derivation) — so a
 * column cannot be covered by one and forgotten by the other. A drifted list is
 * a row that never gets migrated and only fails when a customer opens that
 * settings page months later.
 *
 * This is an inventory, not an enforcement. A new encrypted column has to be
 * added here; nothing fails the build if it is not.
 */

export interface EncryptedModel {
  model: string;
  fields: readonly string[];
}

export const ENCRYPTED_COLUMNS: ReadonlyArray<EncryptedModel> = [
  {
    model: "emailProvider",
    fields: [
      "smtpPassword",
      "sendgridApiKey",
      "mailgunApiKey",
      "awsAccessKey",
      "awsSecretKey",
      "resendApiKey",
      "office365ClientSecret",
      "googleClientSecret",
      "googleRefreshToken",
    ],
  },
  {
    model: "userEmailProvider",
    fields: [
      "smtpPassword",
      "office365ClientSecret",
      "office365AccessToken",
      "office365RefreshToken",
      "googleClientSecret",
      "googleAccessToken",
      "googleRefreshToken",
    ],
  },
  {
    model: "paymentGateway",
    fields: ["publicKey", "secretKey", "webhookSecret"],
  },
  { model: "captchaProvider", fields: ["secretKey"] },
  { model: "imageProvider", fields: ["apiKey", "apiSecret"] },
  {
    model: "videoProviderConfig",
    fields: ["ltxApiKey", "ltxSecret", "hfApiToken"],
  },
  { model: "aiProviderSetting", fields: ["apiKey"] },
  {
    model: "hederaSetting",
    fields: [
      "hederaAccount",
      "hederaHexKey",
      "hederaDerKey",
      "hederaDerPub",
      "hashSalt",
    ],
  },
  { model: "companyTaxInfo", fields: ["taxId", "vatNumber"] },
  { model: "plaidAccount", fields: ["accessToken"] },
] as const;
