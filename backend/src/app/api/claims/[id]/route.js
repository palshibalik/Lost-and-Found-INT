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
import Notification from "@/models/Notification";
import { verifyClaimWithAI } from "@/lib/groqAI";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

export async function GET(request, { params }) {
  try {
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid claim ID.", 400, request);
    }

    const claim = await Claim.findById(id)
      .populate("foundItem")
      .populate("lostItem")
      .populate("claimant", "name email phone studentId");

    if (!claim) {
      return errorResponse("Claim not found.", 404, request);
    }

    const isAdmin = user.role?.toLowerCase() === "admin";
    const isOwner =
      claim.claimantEmail === user.email?.toLowerCase() ||
      String(claim.claimant?._id || claim.claimant) === String(user._id);

    if (!isAdmin && !isOwner) {
      return errorResponse("You do not have permission to view this claim.", 403, request);
    }

    return jsonResponse(
      {
        success: true,
        claim: {
          ...claim.toJSON(),
          foundItem: claim.foundItem ? claim.foundItem.toJSON() : null,
          lostItem: claim.lostItem ? claim.lostItem.toJSON() : null,
        },
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}

export async function PATCH(request, { params }) {
  try {
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid claim ID.", 400, request);
    }

    const claim = await Claim.findById(id).populate("foundItem");
    if (!claim) {
      return errorResponse("Claim not found.", 404, request);
    }

    const isAdmin = user.role?.toLowerCase() === "admin";
    const isOwner =
      claim.claimantEmail === user.email?.toLowerCase() ||
      String(claim.claimant?._id || claim.claimant) === String(user._id);

    if (!isAdmin && !isOwner) {
      return errorResponse("You do not have permission to update this claim.", 403, request);
    }

    const { body } = await parseRequestBody(request);
    const previousStatus = claim.status;

    if (isAdmin) {
      const newStatus = body.status;

      if (newStatus && !["Pending Review", "Approved", "Rejected", "Recovered"].includes(newStatus)) {
        return errorResponse(`Invalid status: ${newStatus}`, 400, request);
      }

      if (newStatus) claim.status = newStatus;
      if (body.reviewNotes !== undefined) claim.reviewNotes = String(body.reviewNotes).trim();
      if (body.recoveryStatus !== undefined) claim.recoveryStatus = body.recoveryStatus;

      if (newStatus && newStatus !== previousStatus) {
        claim.reviewedAt = new Date();
        claim.reviewedBy = user.email;

        // Handle handover (Recovered)
        if (newStatus === "Recovered") {
          claim.handedOverAt = new Date();
          claim.handedOverBy = user.email;
          if (body.handoverNotes) claim.handoverNotes = String(body.handoverNotes).trim();
          claim.recoveryStatus = "Recovered";

          // Update found item status
          if (claim.foundItem) {
            await FoundItem.findByIdAndUpdate(claim.foundItem._id || claim.foundItem, {
              $set: { status: "Recovered", claimStatus: "Recovered", recoveryStatus: "Recovered" },
            });
          }

          // Update lost item status
          if (claim.lostItem) {
            await LostItem.findByIdAndUpdate(claim.lostItem, {
              $set: { status: "Recovered", claimStatus: "Recovered" },
            });
          }
        }

        // Student notification
        const isApproved = newStatus === "Approved";
        const isRejected = newStatus === "Rejected";
        const isRecovered = newStatus === "Recovered";

        if (isApproved || isRejected || isRecovered) {
          const foundItemName =
            claim.foundItemName || claim.foundItem?.itemName || "the found item";

          let notifTitle = "Claim Update";
          let notifMessage = "";
          let notifType = "info";

          if (isApproved) {
            notifTitle = "Claim Approved";
            notifMessage = `Your claim for "${foundItemName}" has been approved. Follow the official campus recovery process for handover.`;
            notifType = "success";
          } else if (isRejected) {
            notifTitle = "Claim Rejected";
            notifMessage = `Your claim for "${foundItemName}" was not approved. Contact campus administration for clarification.`;
            notifType = "warning";
          } else if (isRecovered) {
            notifTitle = "Item Recovered Successfully";
            notifMessage = `The handover for "${foundItemName}" has been completed successfully.`;
            notifType = "success";
          }

          await Notification.create({
            user: claim.claimant,
            email: claim.claimantEmail,
            recipientEmail: claim.claimantEmail,
            targetRole: "Student",
            type: notifType,
            category: "Claim",
            title: notifTitle,
            message: notifMessage,
            itemId: String(claim.foundItem?._id || claim.foundItem),
            itemName: foundItemName,
            relatedClaimId: String(claim._id),
            link: "/my-claims",
          });
        }
      }
    } else {
      // Owner can only update message/proof on pending claims
      if (claim.status !== "Pending Review") {
        return errorResponse("You can only edit a claim that is still pending review.", 403, request);
      }
      if (body.message !== undefined) claim.message = String(body.message).trim();
      if (body.proofDetails !== undefined) claim.proofDetails = String(body.proofDetails).trim();

      if ((body.message !== undefined || body.proofDetails !== undefined) && claim.foundItem) {
        const lostItemDoc = claim.lostItem ? await LostItem.findById(claim.lostItem) : null;
        const aiResult = await verifyClaimWithAI({
          foundItem: claim.foundItem.toJSON ? claim.foundItem.toJSON() : claim.foundItem,
          claimDescription: claim.message,
          proofDetails: claim.proofDetails,
          lostItem: lostItemDoc ? lostItemDoc.toJSON() : null,
        });
        if (aiResult.score !== null) {
          claim.aiVerificationScore = aiResult.score;
          claim.aiVerdict = aiResult.verdict;
          claim.aiMatchingPoints = aiResult.matchingPoints || [];
          claim.aiConflictingPoints = aiResult.conflictingPoints || [];
          claim.aiReasoning = aiResult.reasoning || null;
          claim.aiVerifiedAt = new Date();
          claim.matchScore = aiResult.score;
        }
      }
    }

    await claim.save();

    return jsonResponse(
      {
        success: true,
        message: "Claim updated successfully.",
        claim: claim.toJSON(),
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
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid claim ID.", 400, request);
    }

    const claim = await Claim.findById(id);
    if (!claim) {
      return errorResponse("Claim not found.", 404, request);
    }

    const isAdmin = user.role?.toLowerCase() === "admin";
    const isOwner =
      claim.claimantEmail === user.email?.toLowerCase() ||
      String(claim.claimant?._id || claim.claimant) === String(user._id);

    if (!isAdmin && !isOwner) {
      return errorResponse("You do not have permission to delete this claim.", 403, request);
    }

    if (!isAdmin && claim.status !== "Pending Review") {
      return errorResponse("You can only withdraw a claim that is still pending review.", 403, request);
    }

    await Claim.deleteOne({ _id: id });

    return jsonResponse(
      {
        success: true,
        message: "Claim removed successfully.",
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
