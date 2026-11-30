import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { isValidMobileNumber, normalisePhone } from "@/lib/sms";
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

export async function GET(request) {
  try {
    const { errorResponse: authError } = await requireAdmin(request);
    if (authError) return authError;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const statusFilter = (searchParams.get("status") || "").trim();
    const sortBy = (searchParams.get("sortBy") || "newest").trim();
    const roleFilter = (searchParams.get("role") || "").trim();

    const query = {};

    if (statusFilter && statusFilter !== "All") {
      if (statusFilter === "Blocked") {
        query.$or = [{ status: "Blocked" }, { isBlocked: true }];
      } else {
        query.status = statusFilter;
        query.isBlocked = false;
      }
    }

    if (roleFilter && roleFilter !== "All") {
      query.role = roleFilter;
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [
        { name: regex },
        { phone: regex },
        { studentId: regex },
        { department: regex },
        { role: regex },
      ];
    }

    let sortOption = { createdAt: -1 };
    if (sortBy === "oldest") sortOption = { createdAt: 1 };
    else if (sortBy === "name") sortOption = { name: 1 };

    const users = await User.find(query).sort(sortOption);

    return jsonResponse(
      {
        success: true,
        count: users.length,
        users: users.map((u) => u.toJSON()),
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}

export async function POST(request) {
  // Admin creates a new user (e.g. another admin account)
  try {
    const { errorResponse: authError } = await requireAdmin(request);
    if (authError) return authError;

    await connectDB();
    const { parseRequestBody } = await import("@/lib/parseBody");
    const { body } = await parseRequestBody(request);

    const name = String(body.name || "").trim();
    const rawPhone = String(body.phone || body.mobile || "").trim();
    const phone = normalisePhone(rawPhone);
    const studentId = String(body.studentId || body.adminId || "").trim();
    const password = String(body.password || "").trim();
    const role = ["Student", "Admin"].includes(body.role) ? body.role : "Student";
    const department = String(body.department || "").trim();

    if (!name || !rawPhone || !isValidMobileNumber(phone) || !studentId || !password) {
      return errorResponse("Name, valid mobile number, ID, and password are required.", 400, request);
    }

    const existing = await User.findOne({ $or: [{ phone }, { studentId }] });
    if (existing) {
      return errorResponse("An account with this mobile number or ID already exists.", 409, request);
    }

    const newUser = await User.create({
      name,
      phone,
      studentId,
      password,
      role,
      department,
      status: "Active",
      isBlocked: false,
      verified: true,
    });

    return jsonResponse(
      {
        success: true,
        message: "User created successfully.",
        user: newUser.toJSON(),
      },
      201,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
