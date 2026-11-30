import { connectDB } from "@/lib/db";
import { getOptionalUser, requireAuth } from "@/lib/auth";
import { uploadImage } from "@/lib/cloudinary";
import { syncMatchesForLostItem } from "@/lib/matchingEngine";
import { parseRequestBody } from "@/lib/parseBody";
import {
  errorResponse,
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import LostItem from "@/models/LostItem";
import Notification from "@/models/Notification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

export async function GET(request) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);

    const search = (searchParams.get("search") || "").trim();
    const category = (searchParams.get("category") || "").trim();
    const status = (searchParams.get("status") || "").trim();
    const sortBy = (searchParams.get("sortBy") || "newest").trim();
    const mine = searchParams.get("mine") === "true";

    const query = {};

    if (mine) {
      const { user, errorResponse: authError } = await requireAuth(request);
      if (authError) return authError;
      query.reportedByPhone = user.phone;
    } else if (searchParams.get("phone")) {
      const currentUser = await getOptionalUser(request);
      if (currentUser?.role === "Admin" || currentUser?.phone === searchParams.get("phone")) {
        query.reportedByPhone = searchParams.get("phone").trim();
      }
    }

    if (category && category !== "All" && category !== "All Categories") {
      query.category = category;
    }

    if (status && status !== "All" && status !== "All Status") {
      query.status = status;
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [
        { itemName: regex },
        { category: regex },
        { brand: regex },
        { color: regex },
        { location: regex },
        { description: regex },
      ];
    }

    let sortOption = { createdAt: -1 };
    if (sortBy === "oldest") sortOption = { createdAt: 1 };
    else if (sortBy === "name") sortOption = { itemName: 1 };
    else if (sortBy === "category") sortOption = { category: 1 };

    const items = await LostItem.find(query).sort(sortOption);

    return jsonResponse(
      {
        success: true,
        count: items.length,
        items: items.map((item) => item.toJSON()),
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}

export async function POST(request) {
  try {
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    await connectDB();
    const { body, files } = await parseRequestBody(request);

    const itemName = String(body.itemName || "").trim();
    const category = String(body.category || "").trim();
    const brand = String(body.brand || "").trim();
    const color = String(body.color || "").trim();
    const lostDate = String(body.lostDate || "").trim();
    const lostTime = String(body.lostTime || "").trim();
    const location = String(body.location || body.lostLocation || "").trim();
    const description = String(body.description || "").trim();
    const identifyingDetails = String(body.identifyingDetails || "").trim();

    if (!itemName || !category || !lostDate || !location || !description) {
      return errorResponse(
        "Item name, category, lost date, location, and description are required.",
        400,
        request
      );
    }

    // Duplicate protection matching frontend rule
    const duplicate = await LostItem.findOne({
      reportedByPhone: user.phone,
      itemName: { $regex: new RegExp(`^${itemName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
      location: { $regex: new RegExp(`^${location.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
      lostDate,
      status: { $ne: "Recovered" },
    });

    if (duplicate) {
      return errorResponse(
        "A similar lost-item report already exists. Please check your existing reports before submitting again.",
        409,
        request
      );
    }

    const imageInput =
      files.photo || files.image || body.photoData || body.imageUrl || body.image || null;
    const uploaded = await uploadImage(imageInput, "campus-lost-found/lost-items");

    const newItem = await LostItem.create({
      itemName,
      category,
      brand,
      color,
      lostDate,
      lostTime,
      location,
      description,
      identifyingDetails,
      photoName: body.photoName || uploaded.fileName || null,
      photoData: uploaded.url,
      imageUrl: uploaded.url,
      cloudinaryPublicId: uploaded.publicId,
      user: user._id,
      reportedBy: user.name,
      reportedByPhone: user.phone,
      status: "Searching",
      claimStatus: "Open",
      matchStatus: "Searching for matches",
      matchScore: 0,
      adminReviewed: false,
    });

    const matches = await syncMatchesForLostItem(newItem);
    const refreshedItem = await LostItem.findById(newItem._id);

    await Notification.create({
      user: user._id,
      phone: user.phone,
      recipientPhone: user.phone,
      targetRole: "Student",
      type: "report",
      category: "Lost Item",
      title: "Lost item report submitted",
      message: `Your report for "${newItem.itemName}" has been submitted successfully.`,
      itemId: String(newItem._id),
      itemName: newItem.itemName,
      link: `/item/lost/${newItem._id}`,
    });

    return jsonResponse(
      {
        success: true,
        message: "Lost item report submitted successfully.",
        item: (refreshedItem || newItem).toJSON(),
        matchesFound: matches.length,
      },
      201,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
