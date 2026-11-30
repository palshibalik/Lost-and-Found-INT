import { connectDB } from "@/lib/db";
import { generateOTP, hashOTP } from "@/lib/otp";
import { sendOtpEmail } from "@/lib/email";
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
    await connectDB();
    const { body } = await parseRequestBody(request);
    const email = String(body.email || "").trim().toLowerCase();

    if (!email || !email.includes("@")) {
      return errorResponse("Valid university email is required to resend OTP.", 400, request);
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
