import { connectDB } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { parseRequestBody } from "@/lib/parseBody";
import {
  errorResponse,
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import Claim from "@/models/Claim";
import FoundItem from "@/models/FoundItem";
import LostItem from "@/models/LostItem";
import Notification from "@/models/Notification";
import { verifyClaimWithAI } from "@/lib/groqAI";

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
    const isAdmin = user.role?.toLowerCase() === "admin";
    const { searchParams } = new URL(request.url);
    const statusFilter = (searchParams.get("status") || "").trim();
    const sortBy = (searchParams.get("sortBy") || "newest").trim();

    const query = {};
    if (!isAdmin) {
      query.claimantEmail = user.email.toLowerCase();
    }
    if (statusFilter && statusFilter !== "All") {
      query.status = statusFilter;
    }

    let sortOption = { createdAt: -1 };
    if (sortBy === "oldest") sortOption = { createdAt: 1 };

    const claims = await Claim.find(query)
      .populate("foundItem")
      .populate("lostItem")
      .populate("claimant", "name email phone studentId")
      .sort(sortOption);

    const serialized = claims.map((c) => ({
      ...c.toJSON(),
      foundItem: c.foundItem ? c.foundItem.toJSON() : null,
      lostItem: c.lostItem ? c.lostItem.toJSON() : null,
    }));

    return jsonResponse(
      {
        success: true,
        count: serialized.length,
        claims: serialized,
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
    const { body } = await parseRequestBody(request);

    const foundItemId = String(body.foundItemId || body.foundItem || "").trim();
    const lostItemId = String(body.lostItemId || body.lostItem || "").trim();
    const message = String(
      body.message || "I believe this found item belongs to me."
    ).trim();
    const matchScore = Number(body.matchScore || 0);
    const proofDetails = String(body.proofDetails || "").trim();

    if (!foundItemId) {
      return errorResponse("Found item reference is required.", 400, request);
    }

    const foundItem = await FoundItem.findById(foundItemId);
    if (!foundItem) {
      return errorResponse("Found item not found.", 404, request);
    }

    if (
      ["Recovered", "Returned"].includes(foundItem.status)
    ) {
      return errorResponse(
        "This item has already been recovered and cannot be claimed.",
        409,
        request
      );
    }

    const existingClaim = await Claim.findOne({
      foundItem: foundItemId,
      claimantEmail: user.email.toLowerCase(),
    });
    if (existingClaim) {
      return errorResponse(
        "You have already submitted a claim for this item.",
        409,
        request
      );
    }

    let lostItemRef = null;
    let lostItemDoc = null;

    if (lostItemId) {
      lostItemDoc = await LostItem.findById(lostItemId);
      lostItemRef = lostItemDoc ? lostItemDoc._id : null;
    }

    // Run Groq AI verification comparing claimant details & proof against the found item
    const aiResult = await verifyClaimWithAI({
      foundItem: foundItem.toJSON(),
      claimDescription: message,
      proofDetails,
      lostItem: lostItemDoc ? lostItemDoc.toJSON() : null,
    });

    const computedMatchScore =
      matchScore > 0 ? matchScore : aiResult.score ?? 0;

    const newClaim = await Claim.create({
      lostItem: lostItemRef,
      lostItemId: lostItemId || null,
      lostItemName: lostItemDoc?.itemName || body.lostItemName || "",
      foundItem: foundItem._id,
      foundItemId: String(foundItem._id),
      foundItemName: foundItem.itemName,
      itemName: foundItem.itemName,
      claimant: user._id,
      claimantName: user.name,
      claimantEmail: user.email.toLowerCase(),
      claimantStudentId: user.studentId || "",
      claimantPhone: user.phone || "",
      message,
      proofDetails,
      matchScore: computedMatchScore,
      aiVerificationScore: aiResult.score,
      aiVerdict: aiResult.verdict,
      aiMatchingPoints: aiResult.matchingPoints || [],
      aiConflictingPoints: aiResult.conflictingPoints || [],
      aiReasoning: aiResult.reasoning || null,
      aiVerifiedAt: aiResult.score !== null ? new Date() : null,
      status: "Pending Review",
      recoveryStatus: "Claim Under Review",
    });

    // Update found item claim status
    await FoundItem.findByIdAndUpdate(foundItemId, {
      $set: {
        claimStatus: "Claim Submitted",
        recoveryStatus: "Claim Under Review",
      },
    });

    // Notify the student
    await Notification.create({
      user: user._id,
      email: user.email.toLowerCase(),
      recipientEmail: user.email.toLowerCase(),
      targetRole: "Student",
      type: "claim",
      category: "Claim",
      title: "Claim submitted successfully",
      message: `Your claim for "${foundItem.itemName}" has been submitted and is pending review.${
        aiResult.verdict ? ` AI Pre-Check: ${aiResult.verdict} (${aiResult.score}%).` : ""
      }`,
      itemId: String(foundItem._id),
      itemName: foundItem.itemName,
      relatedClaimId: String(newClaim._id),
      link: "/my-claims",
    });

    // Notify admin
    await Notification.create({
      targetRole: "Admin",
      type: "claim",
      category: "New Claim",
      title: "New ownership claim submitted",
      message: `${user.name} submitted a claim for "${foundItem.itemName}".${
        aiResult.verdict ? ` Groq AI: ${aiResult.verdict} (${aiResult.score}% match).` : ""
      }`,
      itemId: String(foundItem._id),
      itemName: foundItem.itemName,
      relatedClaimId: String(newClaim._id),
      link: "/admin/claims",
    });

    return jsonResponse(
      {
        success: true,
        message: "Claim submitted successfully. It is pending review.",
        claim: newClaim.toJSON(),
      },
      201,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
