/**
 * SMS delivery via sms.textlocals.in HTTP API.
 * Supports:
 *   URL: https://sms.textlocals.in/app/smsapi/index.php
 *   Params:
 *     key         - API Key (e.g. 56BoD74178D3EB)
 *     campaign    - 0 (default one-way)
 *     routeid     - 13 (TransAPI route ID from dashboard) or 26
 *     type        - text
 *     contacts    - 10-digit mobile number(s) (e.g. 8974552877)
 *     senderid    - Approved Sender ID (or default)
 *     msg         - URL-encoded message text
 *     template_id - Optional DLT template id if applicable
 */

const TEXTLOCALS_IN_API = "https://sms.textlocals.in/app/smsapi/index.php";

/**
 * Send a plain-text SMS via TextLocals.
 * @param {{ to: string, message: string }} opts
 * @returns {Promise<{ sent: boolean, skipped?: boolean, messageId?: string, error?: string, raw?: any }>}
 */
export async function sendSms({ to, message }) {
  const apiKey = process.env.TEXTLOCAL_API_KEY;
  const senderid = process.env.TEXTLOCAL_SENDER || "SJSMTH";
  const routeid = process.env.TEXTLOCAL_ROUTE_ID || "13";
  const templateId = process.env.TEXTLOCAL_TEMPLATE_ID || "";

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[SMS skipped - TEXTLOCAL_API_KEY not set] To: ${to} | ${message}`);
    }
    return { sent: false, skipped: true };
  }

  // 10-digit mobile number without country code
  const phone = get10DigitPhone(to);

  const queryParams = new URLSearchParams({
    key: apiKey,
    campaign: "0",
    routeid: routeid,
    type: "text",
    contacts: phone,
    senderid: senderid,
    msg: message,
    ...(templateId ? { template_id: templateId } : {}),
  });

  const url = `${TEXTLOCALS_IN_API}?${queryParams.toString()}`;

  try {
    const res = await fetch(url, { method: "GET" });
    const textData = await res.text();

    console.log(`[TextLocals API Response for ${phone}]:`, textData);

    if (
      res.ok &&
      !textData.toLowerCase().includes("error") &&
      !textData.toLowerCase().includes("invalid") &&
      !textData.toLowerCase().includes("fail")
    ) {
      return { sent: true, messageId: textData.trim(), raw: textData };
    }

    return { sent: false, error: textData.trim(), raw: textData };
  } catch (err) {
    console.error("[TextLocals SMS network error]", err.message);
    return { sent: false, error: err.message };
  }
}

/**
 * Send a 6-digit OTP via SMS.
 */
export async function sendOtpSms({ to, name, otp }) {
  const message = `Your CampusFind verification OTP is ${otp}. Valid for 10 minutes.`;
  return sendSms({ to, message });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Extract clean 10-digit mobile number for Indian SMS gateways
 */
export function get10DigitPhone(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return digits;
}

export function normalisePhone(raw) {
  return get10DigitPhone(raw);
}

export function isValidMobileNumber(raw) {
  const digits = get10DigitPhone(raw);
  return /^[6-9]\d{9}$/.test(digits);
}
