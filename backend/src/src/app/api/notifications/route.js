import { connectDB } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { parseRequestBody } from "@/lib/parseBody";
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

export async function GET(request) {
  try {
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get("unread") === "true";
    const isAdmin = user.role?.toLowerCase() === "admin";

    let query;
    if (isAdmin) {
      query = {
        $or: [
          { targetRole: "Admin" },
          { targetRole: "All" },
          { phone: user.phone },
          { recipientPhone: user.phone },
        ],
      };
    } else {
      query = {
        $or: [
          { phone: user.phone },
          { recipientPhone: user.phone },
          { targetRole: "All" },
        ],
        targetRole: { $ne: "Admin" },
      };
    }

    if (unreadOnly) {
      query.read = false;
    }

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(100);

    const unreadCount = await Notification.countDocuments({
      ...query,
      read: false,
    });

    return jsonResponse(
      {
        success: true,
        count: notifications.length,
        unreadCount,
        notifications: notifications.map((n) => n.toJSON()),
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}

export async function PATCH(request) {
  try {
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    await connectDB();
    const { body } = await parseRequestBody(request);
    const isAdmin = user.role?.toLowerCase() === "admin";

    // Mark all as read
    if (body.markAllRead === true) {
      let filter;
      if (isAdmin) {
        filter = {
          $or: [
            { targetRole: "Admin" },
            { phone: user.phone },
            { recipientPhone: user.phone },
          ],
          read: false,
        };
      } else {
        filter = {
          $or: [
            { phone: user.phone },
            { recipientPhone: user.phone },
          ],
          targetRole: { $ne: "Admin" },
          read: false,
        };
      }

      const result = await Notification.updateMany(filter, { $set: { read: true } });
      return jsonResponse(
        {
          success: true,
          message: `${result.modifiedCount} notification(s) marked as read.`,
          modifiedCount: result.modifiedCount,
        },
        200,
        request
      );
    }

    // Mark specific IDs
    if (Array.isArray(body.ids) && body.ids.length) {
      await Notification.updateMany(
        { _id: { $in: body.ids } },
        { $set: { read: true } }
      );
      return jsonResponse(
        { success: true, message: "Notifications marked as read." },
        200,
        request
      );
    }

    return errorResponse("Provide markAllRead: true or ids: [...] to update notifications.", 400, request);
  } catch (error) {
    return handleRouteError(error, request);
  }
}

export async function DELETE(request) {
  try {
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const clearAll = searchParams.get("clearAll") === "true";

    let filter;
    if (user.role?.toLowerCase() === "admin") {
      filter = {
        $or: [
          { targetRole: "Admin" },
          { phone: user.phone },
          { recipientPhone: user.phone },
        ],
      };
    } else {
      filter = {
        $or: [
          { phone: user.phone },
          { recipientPhone: user.phone },
        ],
        targetRole: { $ne: "Admin" },
      };
    }

    if (!clearAll) {
      filter.read = true;
    }

    const result = await Notification.deleteMany(filter);

    return jsonResponse(
      {
        success: true,
        message: `${result.deletedCount} notification(s) deleted.`,
        deletedCount: result.deletedCount,
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
