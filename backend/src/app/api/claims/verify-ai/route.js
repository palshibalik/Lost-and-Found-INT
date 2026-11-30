import mongoose from "mongoose";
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
import { verifyClaimWithAI } from "@/lib/groqAI";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

export async function POST(request) {
  try {
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    await connectDB();
    const { body } = await parseRequestBody(request);

    const claimId = String(body.claimId || "").trim();
    const foundItemId = String(body.foundItemId || "").trim();
    const lostItemId = String(body.lostItemId || "").trim();

    // Case 1: Re-verify an existing Claim document by ID
    if (claimId) {
      if (!mongoose.Types.ObjectId.isValid(claimId)) {
        return errorResponse("Invalid claim ID.", 400, request);
      }

      const claim = await Claim.findById(claimId)
        .populate("foundItem")
        .populate("lostItem");

      if (!claim) {
        return errorResponse("Claim not found.", 404, request);
      }

      const isAdmin = user.role?.toLowerCase() === "admin";
      const isOwner =
        claim.claimantEmail === user.email?.toLowerCase() ||
        String(claim.claimant) === String(user._id);

      if (!isAdmin && !isOwner) {
        return errorResponse("Forbidden.", 403, request);
      }

      if (!claim.foundItem) {
        return errorResponse("Associated found item not found.", 404, request);
      }

      const aiResult = await verifyClaimWithAI({
        foundItem: claim.foundItem.toJSON(),
        claimDescription: body.claimDescription ?? claim.message,
        proofDetails: body.proofDetails ?? claim.proofDetails,
        lostItem: claim.lostItem ? claim.lostItem.toJSON() : null,
      });

      if (aiResult.score !== null) {
        claim.aiVerificationScore = aiResult.score;
        claim.aiVerdict = aiResult.verdict;
        claim.aiMatchingPoints = aiResult.matchingPoints || [];
        claim.aiConflictingPoints = aiResult.conflictingPoints || [];
        claim.aiReasoning = aiResult.reasoning || null;
        claim.aiVerifiedAt = new Date();
        claim.matchScore = aiResult.score;
        await claim.save();
      }

      return jsonResponse(
        {
          success: true,
          verification: aiResult,
          claim: claim.toJSON(),
        },
        200,
        request
      );
    }

    // Case 2: On-demand verification against a FoundItem (by ID or inline object)
    let foundItemData = body.foundItem || null;
    if (foundItemId) {
      if (!mongoose.Types.ObjectId.isValid(foundItemId)) {
        return errorResponse("Invalid found item ID.", 400, request);
      }
      const foundDoc = await FoundItem.findById(foundItemId);
      if (!foundDoc) {
        return errorResponse("Found item not found.", 404, request);
      }
      foundItemData = foundDoc.toJSON();
    }

    if (!foundItemData) {
      return errorResponse(
        "Either claimId, foundItemId, or foundItem details are required.",
        400,
        request
      );
    }

    let lostItemData = body.lostItem || null;
    if (lostItemId && mongoose.Types.ObjectId.isValid(lostItemId)) {
      const lostDoc = await LostItem.findById(lostItemId);
      if (lostDoc) lostItemData = lostDoc.toJSON();
    }

    const aiResult = await verifyClaimWithAI({
      foundItem: foundItemData,
      claimDescription: String(body.claimDescription || body.message || "").trim(),
      proofDetails: String(body.proofDetails || "").trim(),
      lostItem: lostItemData,
    });

    return jsonResponse(
      {
        success: true,
        verification: aiResult,
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
