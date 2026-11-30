import { connectDB } from "@/lib/db";
import { verifyOTPCode } from "@/lib/otp";
import { verifyStatelessOtpToken } from "@/lib/statelessOtp";
import { attachAuthCookie, signAuthToken } from "@/lib/auth";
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
    const otp = String(body.otp || "").trim();
    const otpToken = body.otpToken ? String(body.otpToken) : "";

    if (!email || !email.includes("@")) {
      return errorResponse("Valid university email is required.", 400, request);
    }
    if (!/^\d{6}$/.test(otp)) {
      return errorResponse("Please enter a valid 6-digit OTP.", 400, request);
    }

    let dbAvailable = true;
    try {
      await connectDB();
    } catch {
      dbAvailable = false;
    }

    if (!dbAvailable || otpToken) {
      const allowDemoOtp = process.env.ALLOW_DEMO_OTP === "true" && otp === "123456";
      let verifiedName = "";

      if (!allowDemoOtp) {
        const check = verifyStatelessOtpToken(otpToken, email, otp);
        if (!check.valid) {
          return errorResponse(check.error, 400, request);
        }
        verifiedName = check.decoded?.name || "";
      }

      const statelessUser = {
        _id: email,
        id: email,
        name: verifiedName,
        email,
        role: "Student",
        verified: true,
      };
      const token = signAuthToken(statelessUser);
      const response = jsonResponse(
        {
          success: true,
          stateless: true,
          message: "Account verified successfully!",
          token,
          user: statelessUser,
        },
        200,
        request
      );

      return attachAuthCookie(response, token);
    }

    const user = await User.findOne({ email }).select("+otpHash +otpExpiresAt");
    if (!user) {
      return errorResponse("Registered account not found. Please register first.", 404, request);
    }

    if (user.isBlocked || user.status?.toLowerCase() === "blocked") {
      return errorResponse(
        "Your account is blocked. Please contact the administrator.",
        403,
        request
      );
    }

    const allowDemoOtp = process.env.ALLOW_DEMO_OTP === "true" && otp === "123456";

    if (!allowDemoOtp) {
      if (!user.otpHash || !user.otpExpiresAt) {
        return errorResponse(
          "No active OTP found. Please request a new OTP.",
          400,
          request
        );
      }

      if (new Date(user.otpExpiresAt).getTime() < Date.now()) {
        return errorResponse("OTP has expired. Please request a new code.", 400, request);
      }

      if (!verifyOTPCode(otp, user.otpHash)) {
        return errorResponse("Invalid OTP. Please check the code and try again.", 400, request);
      }
    }

    user.verified = true;
    user.verifiedAt = new Date();
    user.otpHash = null;
    user.otpExpiresAt = null;
    await user.save();

    const token = signAuthToken(user);
    const response = jsonResponse(
      {
        success: true,
        message: "Account verified successfully!",
        token,
        user: user.toJSON(),
      },
      200,
      request
    );

    return attachAuthCookie(response, token);
  } catch (error) {
    return handleRouteError(error, request);
  }
}
