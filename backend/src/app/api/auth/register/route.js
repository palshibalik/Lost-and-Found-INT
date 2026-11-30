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

    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const studentId = String(body.studentId || "").trim();
    const password = String(body.password || "");
    const department = String(body.department || "").trim();
    const phone = String(body.phone || body.mobile || "").trim();
    const year = String(body.year || "").trim();

    if (!name) {
      return errorResponse("Please enter your full name.", 400, request);
    }
    if (!email || !email.includes("@")) {
      return errorResponse("Please enter a valid university email.", 400, request);
    }
    if (!studentId) {
      return errorResponse("Please enter your Student / Employee ID.", 400, request);
    }
    if (password.length < 6) {
      return errorResponse("Password must contain at least 6 characters.", 400, request);
    }

    const otp = generateOTP();
    const otpHash = hashOTP(otp);

    let dbAvailable = true;
    try {
      await connectDB();
    } catch {
      dbAvailable = false;
    }

    if (!dbAvailable) {
      const otpToken = signStatelessOtpToken({ email, name, otpHash });
      const emailResult = await sendOtpEmail({ to: email, name, otp });

      return jsonResponse(
        {
          success: true,
          stateless: true,
          message: "Registration successful. Please verify your account using the OTP sent to your email.",
          requiresVerification: true,
          emailSent: Boolean(emailResult.sent),
          email,
          otpToken,
          user: {
            id: `local-${Date.now()}`,
            name,
            email,
            studentId,
            role: "Student",
            status: "Active",
            verified: false,
          },
          ...(process.env.ALLOW_DEMO_OTP === "true" ? { demoOtp: otp } : {}),
        },
        201,
        request
      );
    }

    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      return errorResponse(
        "This email is already registered. Please login.",
        409,
        request
      );
    }

    const existingStudentId = await User.findOne({
      studentId: { $regex: new RegExp(`^${studentId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
    });
    if (existingStudentId) {
      return errorResponse(
        "This Student / Employee ID is already registered.",
        409,
        request
      );
    }

    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const user = await User.create({
      name,
      email,
      phone,
      studentId,
      password,
      role: "Student",
      status: "Active",
      isBlocked: false,
      verified: false,
      department,
      year,
      otpHash,
      otpExpiresAt,
    });

    const emailResult = await sendOtpEmail({ to: email, name, otp });

    return jsonResponse(
      {
        success: true,
        message: "Registration successful. Please verify your account using the OTP sent to your email.",
        requiresVerification: true,
        emailSent: Boolean(emailResult.sent),
        email,
        user: user.toJSON(),
        ...(process.env.ALLOW_DEMO_OTP === "true" ? { demoOtp: otp } : {}),
      },
      201,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
