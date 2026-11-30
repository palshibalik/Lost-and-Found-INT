import crypto from "crypto";

/**
 * Generate a cryptographically random 6-digit numeric OTP string.
 */
export function generateOTP() {
  return String(crypto.randomInt(100000, 1000000));
}

/**
 * Hash an OTP using SHA-256 so raw codes are not persisted in MongoDB.
 */
export function hashOTP(otp) {
  return crypto.createHash("sha256").update(String(otp)).digest("hex");
}

/**
 * Constant-time verification of an OTP against a stored SHA-256 hash.
 */
export function verifyOTPCode(otp, storedHash) {
  if (!otp || !storedHash) return false;
  const candidateHash = hashOTP(otp);
  const candidateBuf = Buffer.from(candidateHash, "hex");
  const storedBuf = Buffer.from(storedHash, "hex");
  if (candidateBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, storedBuf);
}
