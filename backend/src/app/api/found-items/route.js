import { connectDB } from "@/lib/db";
import { getOptionalUser, requireAuth } from "@/lib/auth";
import { uploadImage } from "@/lib/cloudinary";
import { syncMatchesForFoundItem } from "@/lib/matchingEngine";
import { parseRequestBody } from "@/lib/parseBody";
import {
  errorResponse,
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import FoundItem from "@/models/FoundItem";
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
    const verificationStatus = (searchParams.get("verificationStatus") || "").trim();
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

    if (verificationStatus && verificationStatus !== "All") {
      query.verificationStatus = verificationStatus;
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [
        { itemName: regex },
        { category: regex },
        { brand: regex },
        { color: regex },
        { foundLocation: regex },
        { currentLocation: regex },
        { description: regex },
      ];
    }

    let sortOption = { createdAt: -1 };
    if (sortBy === "oldest") sortOption = { createdAt: 1 };
    else if (sortBy === "name") sortOption = { itemName: 1 };
    else if (sortBy === "category") sortOption = { category: 1 };

    const items = await FoundItem.find(query).sort(sortOption);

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
    const foundDate = String(body.foundDate || "").trim();
    const foundTime = String(body.foundTime || "").trim();
    const foundLocation = String(body.foundLocation || body.location || "").trim();
    const currentLocation = String(body.currentLocation || foundLocation).trim();
    const description = String(body.description || "").trim();
    const identifyingDetails = String(body.identifyingDetails || "").trim();
    const finderName = String(body.finderName || user.name).trim();
    const finderContact = String(body.finderContact || user.phone).trim();

    if (!itemName || !category || !foundDate || !foundLocation || !description) {
      return errorResponse(
        "Item name, category, found date, found location, and description are required.",
        400,
        request
      );
    }

    const imageInput =
      files.photo || files.image || body.photoData || body.imageUrl || body.image || null;
    const uploaded = await uploadImage(imageInput, "campus-lost-found/found-items");

    const newItem = await FoundItem.create({
      itemName,
      category,
      brand,
      color,
      foundDate,
      foundTime,
      foundLocation,
      currentLocation,
      description,
      identifyingDetails,
      finderName,
      finderContact,
      photoName: body.photoName || uploaded.fileName || null,
      photoData: uploaded.url,
      imageUrl: uploaded.url,
      cloudinaryPublicId: uploaded.publicId,
      user: user._id,
      reportedBy: user.name,
      reportedByPhone: user.phone,
      status: "Pending Verification",
      verificationStatus: "Pending",
      claimStatus: "Not Claimed",
      recoveryStatus: "Awaiting Match",
      matchStatus: "Searching for matches",
      matchScore: 0,
      adminReviewed: false,
    });

    const matches = await syncMatchesForFoundItem(newItem);
    const refreshedItem = await FoundItem.findById(newItem._id);

    await Notification.create({
      user: user._id,
      phone: user.phone,
      recipientPhone: user.phone,
      targetRole: "Student",
      type: "report",
      category: "Found Item",
      title: "Found item report submitted",
      message: `Your found-item report for "${newItem.itemName}" has been submitted successfully.`,
      itemId: String(newItem._id),
      itemName: newItem.itemName,
      link: `/item/found/${newItem._id}`,
    });

    return jsonResponse(
      {
        success: true,
        message: "Found item report submitted successfully.",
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
