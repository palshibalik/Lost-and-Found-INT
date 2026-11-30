import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { normalisePhone } from "@/lib/sms";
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

/**
 * POST /api/admin/seed
 * One-time setup: creates the first Admin account.
 * Disabled once any Admin already exists in the database.
 */
export async function POST(request) {
  try {
    await connectDB();

    const { body } = await parseRequestBody(request);
    const secretKey = process.env.ADMIN_SEED_SECRET;

    if (secretKey && body.secret !== secretKey) {
      return errorResponse("Invalid seed secret key.", 403, request);
    }

    const existingAdmin = await User.findOne({ role: "Admin" });
    if (existingAdmin) {
      return errorResponse(
        "An administrator account already exists. Seeding is disabled.",
        409,
        request
      );
    }

    const name = String(body.name || "CampusFind Administrator").trim();
    const phone = normalisePhone(body.phone || "910000000000");
    const studentId = String(body.studentId || body.adminId || "CF-ADMIN-001").trim();
    const password = String(body.password || "").trim();
    const department = String(body.department || "Student Affairs").trim();

    if (!password || password.length < 6) {
      return errorResponse("Admin password must be at least 6 characters.", 400, request);
    }

    const admin = await User.create({
      name,
      phone,
      studentId,
      password,
      role: "Admin",
      status: "Active",
      isBlocked: false,
      verified: true,
      department,
    });

    return jsonResponse(
      {
        success: true,
        message: "Administrator account created successfully.",
        user: admin.toJSON(),
      },
      201,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
