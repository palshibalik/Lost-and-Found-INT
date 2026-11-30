import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { deleteImage, uploadImage } from "@/lib/cloudinary";
import { syncMatchesForFoundItem } from "@/lib/matchingEngine";
import { parseRequestBody } from "@/lib/parseBody";
import {
  errorResponse,
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import FoundItem from "@/models/FoundItem";
import Match from "@/models/Match";
import Notification from "@/models/Notification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

export async function GET(request, { params }) {
  try {
    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid found item ID.", 400, request);
    }

    const item = await FoundItem.findById(id);
    if (!item) {
      return errorResponse("Found item not found.", 404, request);
    }

    return jsonResponse({ success: true, item: item.toJSON() }, 200, request);
  } catch (error) {
    return handleRouteError(error, request);
  }
}

async function handleUpdate(request, { params }) {
  try {
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid found item ID.", 400, request);
    }

    const item = await FoundItem.findById(id);
    if (!item) {
      return errorResponse("Found item not found.", 404, request);
    }

    const isOwner =
      String(item.user) === String(user._id) ||
      item.reportedByPhone === user.phone;
    const isAdmin = user.role?.toLowerCase() === "admin";

    if (!isOwner && !isAdmin) {
      return errorResponse("You do not have permission to update this report.", 403, request);
    }

    const { body, files } = await parseRequestBody(request);
    const previousStatus = item.status;

    const ownerEditableFields = [
      "itemName",
      "category",
      "brand",
      "color",
      "foundDate",
      "foundTime",
      "foundLocation",
      "currentLocation",
      "description",
      "identifyingDetails",
      "finderName",
      "finderContact",
    ];

    for (const field of ownerEditableFields) {
      if (body[field] !== undefined) {
        item[field] = typeof body[field] === "string" ? body[field].trim() : body[field];
      }
    }

    if (isAdmin) {
      if (body.status !== undefined) {
        item.status = body.status;
        if (body.status === "Verified") {
          item.verificationStatus = "Verified";
          item.adminReviewed = true;
        } else if (body.status === "Rejected") {
          item.verificationStatus = "Rejected";
          item.adminReviewed = true;
        }
      }
      if (body.verificationStatus !== undefined) {
        item.verificationStatus = body.verificationStatus;
        item.adminReviewed = true;
      }
      if (body.claimStatus !== undefined) item.claimStatus = body.claimStatus;
      if (body.recoveryStatus !== undefined) item.recoveryStatus = body.recoveryStatus;
      if (body.adminReviewed !== undefined) item.adminReviewed = Boolean(body.adminReviewed);
    }

    const imageInput =
      files.photo || files.image || body.photoData || body.imageUrl || null;
    if (imageInput) {
      const uploaded = await uploadImage(imageInput, "campus-lost-found/found-items");
      if (item.cloudinaryPublicId && uploaded.publicId) {
        await deleteImage(item.cloudinaryPublicId);
      }
      item.photoData = uploaded.url;
      item.imageUrl = uploaded.url;
      item.cloudinaryPublicId = uploaded.publicId;
      item.photoName = body.photoName || uploaded.fileName || item.photoName;
    }

    await item.save();
    await syncMatchesForFoundItem(item);

    if (isAdmin && body.status && body.status !== previousStatus && item.reportedByPhone) {
      await Notification.create({
        user: item.user,
        phone: item.reportedByPhone,
        recipientPhone: item.reportedByPhone,
        targetRole: "Student",
        type: body.status === "Verified" ? "success" : "info",
        category: "Found Item",
        title: `Found Item ${body.status}`,
        message: `Your found-item report for "${item.itemName}" status changed to ${body.status}.`,
        itemId: String(item._id),
        itemName: item.itemName,
        link: `/item/found/${item._id}`,
      });
    }

    return jsonResponse(
      {
        success: true,
        message: "Found item updated successfully.",
        item: item.toJSON(),
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}

export async function PATCH(request, context) {
  return handleUpdate(request, context);
}

export async function PUT(request, context) {
  return handleUpdate(request, context);
}

export async function DELETE(request, { params }) {
  try {
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid found item ID.", 400, request);
    }

    const item = await FoundItem.findById(id);
    if (!item) {
      return errorResponse("Found item not found.", 404, request);
    }

    const isOwner =
      String(item.user) === String(user._id) ||
      item.reportedByPhone === user.phone;
    const isAdmin = user.role?.toLowerCase() === "admin";

    if (!isOwner && !isAdmin) {
      return errorResponse("You do not have permission to delete this report.", 403, request);
    }

    if (item.cloudinaryPublicId) {
      await deleteImage(item.cloudinaryPublicId);
    }

    await Match.deleteMany({ foundItem: item._id });
    await FoundItem.deleteOne({ _id: item._id });

    return jsonResponse(
      {
        success: true,
        message: "Found item report deleted successfully.",
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
