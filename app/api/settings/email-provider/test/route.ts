import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import nodemailer from "nodemailer";
import { Client } from "@microsoft/microsoft-graph-client";
import { ClientSecretCredential } from "@azure/identity";
import { validateSessionForAPI } from "@/lib/validate-session";
import { tryDecrypt } from "@/lib/encryption";
import { deriveSesSmtpPassword } from "@/lib/email/ses-smtp";

const testSchema = z.object({
  provider: z.enum([
    "SMTP",
    "GMAIL",
    "GOOGLE_OAUTH",
    "NODEMAILER",
    "OFFICE365",
    "SENDGRID",
    "MAILGUN",
    "AWS_SES",
    "RESEND",
  ]),
  smtpHost: z.string().optional(),
  smtpPort: z.number().optional(),
  smtpUsername: z.string().optional(),
  smtpPassword: z.string().optional(),
  smtpSecure: z.boolean().optional(),
  googleClientId: z.string().optional(),
  googleClientSecret: z.string().optional(),
  googleFromEmail: z.string().optional(),
  googleRefreshToken: z.string().optional(),
  sendgridApiKey: z.string().optional(),
  mailgunApiKey: z.string().optional(),
  mailgunDomain: z.string().optional(),
  awsRegion: z.string().optional(),
  awsAccessKey: z.string().optional(),
  awsSecretKey: z.string().optional(),
  office365TenantId: z.string().optional(),
  office365ClientId: z.string().optional(),
  office365ClientSecret: z.string().optional(),
  office365FromEmail: z.string().optional(),
  resendApiKey: z.string().optional(),
  fromEmail: z.string(),
});

// POST - Test email provider connection
export async function POST(req: NextRequest) {
  try {
    const validation = await validateSessionForAPI(req);
    if (!validation.valid) {
      return validation.response;
    }

    const body = await req.json();
    const data = testSchema.parse(body);

    // Create test transporter based on provider type
    let transporter;
    const testEmail = validation.user.email || "test@example.com";

    try {
      switch (data.provider) {
        case "NODEMAILER":
        case "SMTP":
          if (!data.smtpHost || !data.smtpPort || !data.smtpUsername) {
            return NextResponse.json(
              { error: "Missing required SMTP fields (host, port, username)" },
              { status: 400 }
            );
          }

          // Check if this is Gmail SMTP (by host)
          const isGmailSMTP = (data.smtpHost as string).includes(
            "smtp.gmail.com"
          );

          transporter = nodemailer.createTransport({
            host: data.smtpHost,
            port: data.smtpPort,
            secure: data.smtpSecure || false,
            auth: {
              user: data.smtpUsername,
              // Remove spaces from Gmail app passwords
              pass: isGmailSMTP
                ? (data.smtpPassword || "").replace(/\s/g, "")
                : data.smtpPassword || "",
            },
            connectionTimeout: 10000,
            socketTimeout: 10000,
          });
          break;

        case "GMAIL":
          if (!data.smtpUsername || !data.smtpPassword) {
            return NextResponse.json(
              { error: "Gmail address and app password are required" },
              { status: 400 }
            );
          }
          transporter = nodemailer.createTransport({
            host: "smtp.gmail.com",
            port: 587,
            secure: false,
            auth: {
              user: data.smtpUsername,
              pass: data.smtpPassword.replace(/\s/g, ""), // Remove spaces from app password
            },
            connectionTimeout: 10000,
            socketTimeout: 10000,
          });
          break;

        case "GOOGLE_OAUTH":
          if (
            !data.googleClientId ||
            !data.googleClientSecret ||
            !data.googleFromEmail ||
            !data.googleRefreshToken
          ) {
            return NextResponse.json(
              {
                error:
                  "Google Client ID, Client Secret, From Email, and Refresh Token are required",
              },
              { status: 400 }
            );
          }
          transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
              type: "OAuth2",
              user: data.googleFromEmail,
              clientId: data.googleClientId,
              clientSecret: data.googleClientSecret,
              refreshToken: data.googleRefreshToken,
            },
            connectionTimeout: 10000,
            socketTimeout: 10000,
          });
          break;

        case "OFFICE365":
          // Use Microsoft Graph with client credentials (app-only) to send mail
          if (
            !data.office365TenantId ||
            !data.office365ClientId ||
            !data.office365ClientSecret ||
            !data.office365FromEmail
          ) {
            return NextResponse.json(
              {
                error:
                  "Office 365 Tenant ID, Client ID, Client Secret, and From Email are required",
              },
              { status: 400 }
            );
          }

          // Create a client credential and Graph client for app-only send
          try {
            // The form posts the secret the operator just typed (plaintext); a
            // value read back from the database is encrypted. Accept both.
            const decryptedSecret = tryDecrypt(
              String(data.office365ClientSecret || "")
            );

            // Trim whitespace to reduce paste errors
            const credential = new ClientSecretCredential(
              data.office365TenantId?.trim(),
              data.office365ClientId?.trim(),
              decryptedSecret.trim()
            );

            const graphClient = Client.initWithMiddleware({
              authProvider: {
                getAccessToken: async () => {
                  const token = await credential.getToken(
                    "https://graph.microsoft.com/.default"
                  );
                  return token?.token || "";
                },
              },
            });

            // Prepare Graph message payload
            const graphMessage = {
              message: {
                subject: "Test Email - OnTarget ERP",
                body: {
                  contentType: "HTML",
                  content: `<div>Test message from OnTarget ERP using Microsoft Graph at ${new Date().toLocaleString()}</div>`,
                },
                toRecipients: [
                  {
                    emailAddress: { address: testEmail },
                  },
                ],
                from: {
                  emailAddress: { address: data.office365FromEmail },
                },
              },
            };

            // Send mail as the mailbox specified
            await graphClient
              .api(`/users/${data.office365FromEmail}/sendMail`)
              .post(graphMessage);

            // Respond success early and skip nodemailer verification
            return NextResponse.json({
              success: true,
              message: `Connection successful! Test email sent to ${testEmail} using Microsoft Graph`,
            });
          } catch (graphErr) {
            // Provide a clearer error message for common Azure AD client secret mistakes
            console.error("Office365 Graph send failed:", graphErr);

            // Extract error details from Graph API response
            const errorObj = graphErr as {
              statusCode?: number;
              code?: string;
              body?: string;
              message?: string;
            };

            const messageBody =
              errorObj?.body || errorObj?.message || String(graphErr);
            const statusCode = errorObj?.statusCode;
            const errorCode = errorObj?.code;

            // Handle specific error cases
            if (typeof messageBody === "string") {
              // AADSTS7000215 -> Invalid client secret
              if (messageBody.includes("7000215")) {
                return NextResponse.json(
                  {
                    error:
                      "Invalid client secret. Ensure you've pasted the client secret VALUE (not the secret ID) and that the secret is active/valid in Azure AD.",
                    details: messageBody,
                  },
                  { status: 400 }
                );
              }

              // 403 Forbidden - most common causes
              if (
                statusCode === 403 ||
                messageBody.includes("403") ||
                errorCode === "Forbidden"
              ) {
                return NextResponse.json(
                  {
                    error: "Permission denied (403). Common causes:",
                    causes: [
                      "1. The app lacks 'Mail.Send' application permission (not delegated)",
                      "2. Admin consent hasn't been granted for the app",
                      "3. The sender email doesn't exist or isn't a valid mailbox",
                      "4. Application permissions require the mailbox to be a shared mailbox or the app needs 'Mail.Send' on that specific mailbox",
                    ],
                    suggestion:
                      "Verify in Azure Portal: App Registration > API Permissions > Ensure 'Mail.Send' (Application) is present and shows 'Granted for [tenant]'",
                    details: messageBody,
                  },
                  { status: 403 }
                );
              }

              // 401 Unauthorized - authentication issue
              if (
                statusCode === 401 ||
                messageBody.includes("401") ||
                errorCode === "Unauthorized"
              ) {
                return NextResponse.json(
                  {
                    error: "Authentication failed (401). Check:",
                    causes: [
                      "1. Tenant ID, Client ID, or Client Secret is incorrect",
                      "2. Client secret has expired",
                      "3. App registration has been deleted or disabled",
                    ],
                    details: messageBody,
                  },
                  { status: 401 }
                );
              }

              // 404 Not Found - mailbox doesn't exist
              if (
                statusCode === 404 ||
                messageBody.includes("404") ||
                errorCode === "ResourceNotFound"
              ) {
                return NextResponse.json(
                  {
                    error: `Mailbox not found (404). The email '${data.office365FromEmail}' doesn't exist or isn't accessible.`,
                    suggestion:
                      "Verify the email address is correct and is a licensed Microsoft 365 mailbox.",
                    details: messageBody,
                  },
                  { status: 404 }
                );
              }
            }

            // Fall-through — return Graph error details for debugging
            return NextResponse.json(
              {
                error: "Office365 Graph send failed",
                statusCode,
                errorCode,
                details: messageBody,
              },
              { status: 500 }
            );
          }
          break;

        case "SENDGRID":
          if (!data.sendgridApiKey) {
            return NextResponse.json(
              { error: "SendGrid API key is required" },
              { status: 400 }
            );
          }
          transporter = nodemailer.createTransport({
            host: "smtp.sendgrid.net",
            port: 587,
            auth: {
              user: "apikey",
              pass: data.sendgridApiKey,
            },
            connectionTimeout: 10000,
            socketTimeout: 10000,
          });
          break;

        case "MAILGUN":
          if (!data.mailgunApiKey || !data.mailgunDomain) {
            return NextResponse.json(
              { error: "Mailgun API key and domain are required" },
              { status: 400 }
            );
          }
          transporter = nodemailer.createTransport({
            host: "smtp.mailgun.org",
            port: 587,
            auth: {
              user: `postmaster@${data.mailgunDomain}`,
              pass: data.mailgunApiKey,
            },
            connectionTimeout: 10000,
            socketTimeout: 10000,
          });
          break;

        case "AWS_SES":
          if (!data.awsRegion || !data.awsAccessKey || !data.awsSecretKey) {
            return NextResponse.json(
              { error: "AWS credentials are required" },
              { status: 400 }
            );
          }
          // SES refuses the raw IAM secret as an SMTP password; derive it.
          transporter = nodemailer.createTransport({
            host: `email-smtp.${data.awsRegion}.amazonaws.com`,
            port: 587,
            secure: false,
            auth: {
              user: data.awsAccessKey,
              pass: deriveSesSmtpPassword(data.awsSecretKey, data.awsRegion),
            },
            connectionTimeout: 10000,
            socketTimeout: 10000,
          });
          break;

        case "RESEND":
          if (!data.resendApiKey) {
            return NextResponse.json(
              { error: "Resend API key is required" },
              { status: 400 }
            );
          }
          if (!data.fromEmail) {
            return NextResponse.json(
              {
                error:
                  "A From Email is required. Resend only sends from a domain you verified in Resend — while testing you can use onboarding@resend.dev.",
              },
              { status: 400 }
            );
          }

          // Resend's HTTP API returns a readable { statusCode, name, message }
          // body, which is what an operator needs when the key or domain is
          // wrong. The SMTP path (smtp.resend.com:465) hides that in a bare SMTP
          // rejection, so testing goes through the API.
          return await (async () => {
            const resendResponse = await fetch(
              "https://api.resend.com/emails",
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${data.resendApiKey}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  from: `OnTarget ERP Test <${data.fromEmail}>`,
                  to: [testEmail],
                  subject: "Test Email - OnTarget ERP",
                  html: `<div>Test message from OnTarget ERP via Resend at ${new Date().toLocaleString()}</div>`,
                }),
              }
            );

            const raw = await resendResponse.text().catch(() => "");

            if (!resendResponse.ok) {
              let detail = raw;
              try {
                const parsed = JSON.parse(raw);
                detail = parsed.message || parsed.error || raw;
              } catch {
                // Non-JSON error body — keep the text.
              }

              const notVerified =
                /not verified|domain/i.test(String(detail)) &&
                resendResponse.status === 403;
              const hint = notVerified
                ? " Verify the sending domain at resend.com/domains, or use onboarding@resend.dev as the From address while testing."
                : "";

              return NextResponse.json(
                {
                  error: `Resend rejected the test (HTTP ${
                    resendResponse.status
                  }): ${detail}${hint}`,
                  details: raw,
                },
                { status: 400 }
              );
            }

            return NextResponse.json({
              success: true,
              message: `Connection successful! Test email sent to ${testEmail} via Resend`,
            });
          })();

        default:
          return NextResponse.json(
            { error: "Unknown provider" },
            { status: 400 }
          );
      }

      // Verify connection
      await transporter.verify();

      // Send test email
      const fromAddress = data.fromEmail
        ? `"OnTarget ERP Test" <${data.fromEmail}>`
        : "noreply@example.com";

      await transporter.sendMail({
        from: fromAddress,
        to: testEmail,
        subject: "Test Email - OnTarget ERP",
        html: `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f4f4f4;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f4; padding: 20px;">
                <tr>
                  <td align="center">
                    <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                      <tr>
                        <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 20px; text-align: center;">
                          <h1 style="color: #ffffff; margin: 0; font-size: 32px;">✅ Test Successful!</h1>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 40px 30px;">
                          <p style="font-size: 16px; color: #333333; margin: 0 0 20px;">Your email provider is configured correctly and working!</p>
                          <p style="font-size: 14px; color: #666666; margin: 0;">
                            <strong>Provider:</strong> ${data.provider}<br>
                            <strong>Time:</strong> ${new Date().toLocaleString()}
                          </p>
                        </td>
                      </tr>
                      <tr>
                        <td style="background-color: #f8f9fa; padding: 20px 30px; text-align: center; border-top: 1px solid #e9ecef;">
                          <p style="margin: 0; font-size: 12px; color: #6c757d;">
                            OnTarget ERP - Email Service Test
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
          </html>
        `,
      });

      return NextResponse.json({
        success: true,
        message: `Connection successful! Test email sent to ${testEmail}`,
      });
    } catch (error) {
      console.error("Email provider test failed:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      return NextResponse.json(
        { error: `Connection test failed: ${errorMessage}` },
        { status: 500 }
      );
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid data", details: error.issues },
        { status: 400 }
      );
    }
    console.error("Error testing email provider:", error);
    return NextResponse.json(
      { error: "Connection test failed" },
      { status: 500 }
    );
  }
}
