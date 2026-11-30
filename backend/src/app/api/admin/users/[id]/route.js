import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { parseRequestBody } from "@/lib/parseBody";
import {
  errorResponse,
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import User from "@/models/User";
import Notification from "@/models/Notification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

export async function GET(request, { params }) {
  try {
    const { errorResponse: authError } = await requireAdmin(request);
    if (authError) return authError;

    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid user ID.", 400, request);
    }

    const user = await User.findById(id);
    if (!user) {
      return errorResponse("User not found.", 404, request);
    }

    return jsonResponse({ success: true, user: user.toJSON() }, 200, request);
  } catch (error) {
    return handleRouteError(error, request);
  }
}

export async function PATCH(request, { params }) {
  try {
    const { errorResponse: authError } = await requireAdmin(request);
    if (authError) return authError;

    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid user ID.", 400, request);
    }

    const user = await User.findById(id);
    if (!user) {
      return errorResponse("User not found.", 404, request);
    }

    const { body } = await parseRequestBody(request);
    const previousStatus = user.status;

    const allowedFields = ["name", "phone", "department", "year", "role", "adminId"];
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        user[field] = typeof body[field] === "string" ? body[field].trim() : body[field];
      }
    }

    // Block / unblock
    if (body.status !== undefined) {
      user.status = body.status;
      user.isBlocked = body.status === "Blocked";

      if (body.status === "Blocked" && previousStatus !== "Blocked") {
        await Notification.create({
          user: user._id,
          phone: user.phone,
          recipientPhone: user.phone,
          targetRole: "Student",
          type: "warning",
          category: "Account",
          title: "Account Suspended",
          message: "Your campus account has been suspended by the administrator. Contact your campus office for assistance.",
          link: "/login",
        });
      } else if (body.status === "Active" && previousStatus === "Blocked") {
        await Notification.create({
          user: user._id,
          phone: user.phone,
          recipientPhone: user.phone,
          targetRole: "Student",
          type: "success",
          category: "Account",
          title: "Account Reactivated",
          message: "Your campus account has been reactivated. You may now log in normally.",
          link: "/login",
        });
      }
    }

    if (body.isBlocked !== undefined) {
      user.isBlocked = Boolean(body.isBlocked);
      user.status = user.isBlocked ? "Blocked" : "Active";
    }

    await user.save();

    return jsonResponse(
      {
        success: true,
        message: "User updated successfully.",
        user: user.toJSON(),
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}

export async function DELETE(request, { params }) {
  try {
    const { errorResponse: authError } = await requireAdmin(request);
    if (authError) return authError;

    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid user ID.", 400, request);
    }

    await User.findByIdAndDelete(id);

    return jsonResponse(
      { success: true, message: "User account deleted successfully." },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
