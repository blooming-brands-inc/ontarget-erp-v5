import crypto from "crypto";

/**
 * Derive SES SMTP credentials from an IAM access key pair.
 *
 * Amazon SES does not accept the raw IAM secret as an SMTP password. The SMTP
 * password is a SigV4 signature over "SendRawEmail" with the date pinned to
 * 11111111, base64-encoded with a version byte in front (algorithm documented
 * by AWS as "Converting your SMTP credentials").
 *
 * Using the IAM secret directly — which is what this app did — authenticates as
 * "535 Authentication Credentials Invalid" no matter how correct the keys are,
 * which looks like a broken provider rather than a wrong credential shape.
 */
export function deriveSesSmtpPassword(
  secretAccessKey: string,
  region: string
): string {
  const hmac = (key: crypto.BinaryLike, data: string): Buffer =>
    crypto.createHmac("sha256", key).update(data, "utf8").digest();

  const kDate = hmac(`AWS4${secretAccessKey}`, "11111111");
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, "ses");
  const kSigning = hmac(kService, "aws4_request");
  const signature = hmac(kSigning, "SendRawEmail");

  const version = Buffer.from([0x04]);
  return Buffer.concat([version, signature]).toString("base64");
}
