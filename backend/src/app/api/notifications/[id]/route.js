import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import {
  errorResponse,
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import Notification from "@/models/Notification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

export async function PATCH(request, { params }) {
  try {
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid notification ID.", 400, request);
    }

    const notification = await Notification.findById(id);
    if (!notification) {
      return errorResponse("Notification not found.", 404, request);
    }

    notification.read = true;
    await notification.save();

    return jsonResponse(
      { success: true, message: "Notification marked as read.", notification: notification.toJSON() },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid notification ID.", 400, request);
    }

    await Notification.findByIdAndDelete(id);

    return jsonResponse(
      { success: true, message: "Notification deleted." },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
