import { connectDB } from "@/lib/db";
import { generateOTP, hashOTP } from "@/lib/otp";
import { sendOtpEmail } from "@/lib/email";
import { signStatelessOtpToken } from "@/lib/statelessOtp";
import { parseRequestBody } from "@/lib/parseBody";
import {
  errorResponse,
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import User from "@/models/User";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

export async function POST(request) {
  try {
    const { body } = await parseRequestBody(request);
    const email = String(body.email || "").trim().toLowerCase();
    const name = String(body.name || "").trim();

    if (!email || !email.includes("@")) {
      return errorResponse("Valid university email is required to resend OTP.", 400, request);
    }

    let dbAvailable = true;
    try {
      await connectDB();
    } catch {
      dbAvailable = false;
    }

    if (!dbAvailable) {
      const otp = generateOTP();
      const otpHash = hashOTP(otp);
      const otpToken = signStatelessOtpToken({ email, name, otpHash });
      const emailResult = await sendOtpEmail({ to: email, name, otp });

      return jsonResponse(
        {
          success: true,
          stateless: true,
          message: "A new verification OTP has been sent to your email.",
          emailSent: Boolean(emailResult.sent),
          email,
          otpToken,
          ...(process.env.ALLOW_DEMO_OTP === "true" ? { demoOtp: otp } : {}),
        },
        200,
        request
      );
    }

    const user = await User.findOne({ email });
    if (!user) {
      return errorResponse("Account not found.", 404, request);
    }

    if (user.isBlocked || user.status?.toLowerCase() === "blocked") {
      return errorResponse("Your account has been blocked.", 403, request);
    }

    const otp = generateOTP();
    user.otpHash = hashOTP(otp);
    user.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    const emailResult = await sendOtpEmail({
      to: user.email,
      name: user.name,
      otp,
    });

    return jsonResponse(
      {
        success: true,
        message: "A new verification OTP has been sent to your email.",
        emailSent: Boolean(emailResult.sent),
        email: user.email,
        ...(process.env.ALLOW_DEMO_OTP === "true" ? { demoOtp: otp } : {}),
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
