import "server-only";
import { createSign } from "node:crypto";

export interface AuthProvidersStatus {
  emailPassword: true;
  emailVerificationDelivery: boolean;
  google: boolean;
  apple: boolean;
  phoneOtp: boolean;
}

export function getGoogleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function getAppleConfig() {
  const clientId = process.env.APPLE_CLIENT_ID?.trim();
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  const keyId = process.env.APPLE_KEY_ID?.trim();
  const privateKey = process.env.APPLE_PRIVATE_KEY?.trim()?.replace(/\\n/g, "\n");
  if (!clientId || !teamId || !keyId || !privateKey) return null;
  return { clientId, teamId, keyId, privateKey };
}

export function getSmsConfig() {
  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_FROM_NUMBER?.trim();
  if (twilioSid && twilioToken && twilioFrom) {
    return { provider: "twilio" as const, sid: twilioSid, token: twilioToken, from: twilioFrom };
  }
  const atKey = process.env.AFRICASTALKING_API_KEY?.trim();
  const atUser = process.env.AFRICASTALKING_USERNAME?.trim();
  if (atKey && atUser) {
    return { provider: "africastalking" as const, apiKey: atKey, username: atUser };
  }
  return null;
}

export function getEmailDeliveryConfig() {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (resendKey && from) {
    return { provider: "resend" as const, apiKey: resendKey, from };
  }
  return null;
}

export function getAuthProvidersStatus(): AuthProvidersStatus {
  return {
    emailPassword: true,
    emailVerificationDelivery: getEmailDeliveryConfig() !== null,
    google: getGoogleConfig() !== null,
    apple: getAppleConfig() !== null,
    phoneOtp: getSmsConfig() !== null,
  };
}

/**
 * Generates an ES256 client_secret JWT for Sign in with Apple.
 */
export function buildAppleClientSecret(config: NonNullable<ReturnType<typeof getAppleConfig>>): string {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "ES256", kid: config.keyId })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iss: config.teamId,
      iat: now,
      exp: now + 300,
      aud: "https://appleid.apple.com",
      sub: config.clientId,
    }),
  ).toString("base64url");

  const signer = createSign("SHA256");
  signer.update(`${header}.${payload}`);
  signer.end();
  const signature = signer.sign({ key: config.privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `${header}.${payload}.${signature}`;
}

export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const config = getEmailDeliveryConfig();
  if (!config) {
    return { sent: false, reason: "EMAIL_PROVIDER_UNCONFIGURED" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.from,
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });
    if (!res.ok) {
      return { sent: false, reason: `HTTP_${res.status}` };
    }
    return { sent: true };
  } catch {
    return { sent: false, reason: "NETWORK_ERROR" };
  }
}

export async function sendSmsOtp(
  phoneE164: string,
  code: string,
): Promise<{ sent: boolean; reason?: string }> {
  const config = getSmsConfig();
  if (!config) {
    return { sent: false, reason: "SMS_PROVIDER_UNCONFIGURED" };
  }

  const bodyText = `Your SosoNet verification code is ${code}. It expires in 10 minutes. Do not share this code.`;

  try {
    if (config.provider === "twilio") {
      const form = new URLSearchParams({
        To: phoneE164,
        From: config.from,
        Body: bodyText,
      });
      const auth = Buffer.from(`${config.sid}:${config.token}`).toString("base64");
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.sid)}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form.toString(),
        },
      );
      return res.ok ? { sent: true } : { sent: false, reason: `HTTP_${res.status}` };
    }

    // Africa's Talking (excellent coverage for Tanzania +255)
    const form = new URLSearchParams({
      username: config.username,
      to: phoneE164,
      message: bodyText,
    });
    const endpoint =
      config.username === "sandbox"
        ? "https://api.sandbox.africastalking.com/version1/messaging"
        : "https://api.africastalking.com/version1/messaging";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        apiKey: config.apiKey,
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    });
    return res.ok ? { sent: true } : { sent: false, reason: `HTTP_${res.status}` };
  } catch {
    return { sent: false, reason: "NETWORK_ERROR" };
  }
}
