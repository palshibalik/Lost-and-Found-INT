import jwt from "jsonwebtoken";
import { verifyOTPCode } from "./otp";

function getOtpSecret() {
  return process.env.JWT_SECRET || "dev-campusfind-jwt-secret-change-in-production";
}

export function signStatelessOtpToken({ email, name = "", otpHash }) {
  return jwt.sign(
    {
      purpose: "stateless-otp",
      email: String(email || "").trim().toLowerCase(),
      name: String(name || "").trim(),
      otpHash,
    },
    getOtpSecret(),
    { expiresIn: "10m" }
  );
}

export function verifyStatelessOtpToken(token, email, otp) {
  if (!token) {
    return { valid: false, error: "OTP session expired. Please resend OTP." };
  }

  try {
    const decoded = jwt.verify(token, getOtpSecret());
    if (
      decoded?.purpose !== "stateless-otp" ||
      decoded?.email !== String(email || "").trim().toLowerCase()
    ) {
      return { valid: false, error: "OTP token does not match this email." };
    }

    if (!verifyOTPCode(otp, decoded.otpHash)) {
      return { valid: false, error: "Invalid OTP. Please check the code and try again." };
    }

    return { valid: true, decoded };
  } catch (err) {
    const expired = err?.name === "TokenExpiredError";
    return {
      valid: false,
      error: expired
        ? "OTP has expired. Please request a new code."
        : "Invalid OTP session. Please request a new code.",
    };
  }
}
