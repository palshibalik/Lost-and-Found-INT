import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { deleteImage, uploadImage } from "@/lib/cloudinary";
import { syncMatchesForLostItem } from "@/lib/matchingEngine";
import { parseRequestBody } from "@/lib/parseBody";
import {
  errorResponse,
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import LostItem from "@/models/LostItem";
import Match from "@/models/Match";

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
      return errorResponse("Invalid lost item ID.", 400, request);
    }

    const item = await LostItem.findById(id);
    if (!item) {
      return errorResponse("Lost item not found.", 404, request);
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
      return errorResponse("Invalid lost item ID.", 400, request);
    }

    const item = await LostItem.findById(id);
    if (!item) {
      return errorResponse("Lost item not found.", 404, request);
    }

    const isOwner =
      String(item.user) === String(user._id) ||
      item.reportedByPhone === user.phone;
    const isAdmin = user.role?.toLowerCase() === "admin";

    if (!isOwner && !isAdmin) {
      return errorResponse("You do not have permission to update this report.", 403, request);
    }

    const { body, files } = await parseRequestBody(request);
    const editableFields = [
      "itemName",
      "category",
      "brand",
      "color",
      "lostDate",
      "lostTime",
      "location",
      "description",
      "identifyingDetails",
      "status",
      "claimStatus",
    ];

    for (const field of editableFields) {
      if (body[field] !== undefined) {
        item[field] = typeof body[field] === "string" ? body[field].trim() : body[field];
      }
    }

    if (isAdmin && body.adminReviewed !== undefined) {
      item.adminReviewed = Boolean(body.adminReviewed);
    }

    const imageInput =
      files.photo || files.image || body.photoData || body.imageUrl || null;
    if (imageInput) {
      const uploaded = await uploadImage(imageInput, "campus-lost-found/lost-items");
      if (item.cloudinaryPublicId && uploaded.publicId) {
        await deleteImage(item.cloudinaryPublicId);
      }
      item.photoData = uploaded.url;
      item.imageUrl = uploaded.url;
      item.cloudinaryPublicId = uploaded.publicId;
      item.photoName = body.photoName || uploaded.fileName || item.photoName;
    }

    await item.save();
    await syncMatchesForLostItem(item);

    return jsonResponse(
      {
        success: true,
        message: "Lost item updated successfully.",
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
      return errorResponse("Invalid lost item ID.", 400, request);
    }

    const item = await LostItem.findById(id);
    if (!item) {
      return errorResponse("Lost item not found.", 404, request);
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

    await Match.deleteMany({ lostItem: item._id });
    await LostItem.deleteOne({ _id: item._id });

    return jsonResponse(
      {
        success: true,
        message: "Lost item report deleted successfully.",
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
