import { connectDB } from "@/lib/db";
import { attachAuthCookie, signAuthToken } from "@/lib/auth";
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
    const password = String(body.password || "");

    if (!email || !password) {
      return errorResponse("Please enter your email and password.", 400, request);
    }
    if (!email.includes("@")) {
      return errorResponse("Please enter a valid university email.", 400, request);
    }
    if (password.length < 6) {
      return errorResponse("Password must be at least 6 characters.", 400, request);
    }

    let user = await User.findOne({ email }).select("+password");

    // Bootstrap default Admin account if it does not exist in DB yet
    const defaultAdminEmail = (process.env.ADMIN_EMAIL || "admin@campusfind.edu").trim().toLowerCase();
    const defaultAdminPassword = process.env.ADMIN_PASSWORD || "Admin@12345";
    if (!user && email === defaultAdminEmail && password === defaultAdminPassword) {
      user = await User.create({
        name: "CampusFind Admin",
        email: defaultAdminEmail,
        studentId: "ADMIN-001",
        adminId: "ADMIN-001",
        password: defaultAdminPassword,
        role: "Admin",
        status: "Active",
        isBlocked: false,
        verified: true,
        verifiedAt: new Date(),
        department: "Administration",
      });
      user = await User.findById(user._id).select("+password");
    }

    if (!user) {
      return errorResponse(
        "No account found with this email. Please register first.",
        401,
        request
      );
    }

    const passwordMatches = await user.comparePassword(password);
    if (!passwordMatches) {
      return errorResponse("Incorrect password. Please try again.", 401, request);
    }

    if (user.isBlocked || user.status?.toLowerCase() === "blocked") {
      return errorResponse(
        "Your account has been blocked by the administrator. Please contact the admin.",
        403,
        request
      );
    }

    if (!user.verified) {
      const otp = generateOTP();
      user.otpHash = hashOTP(otp);
      user.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
      await user.save();

      const emailResult = await sendOtpEmail({ to: user.email, name: user.name, otp });

      return jsonResponse(
        {
          success: false,
          requiresVerification: true,
          emailSent: Boolean(emailResult.sent),
          message: "Account not verified. A verification OTP has been sent to your email.",
          email: user.email,
          ...(process.env.ALLOW_DEMO_OTP === "true" ? { demoOtp: otp } : {}),
        },
        403,
        request
      );
    }

    const token = signAuthToken(user);
    const response = jsonResponse(
      {
        success: true,
        message: "Login successful.",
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
