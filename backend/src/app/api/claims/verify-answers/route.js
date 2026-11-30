import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { extractTokenFromRequest, requireAuth, verifyAuthToken } from "@/lib/auth";
import { parseRequestBody } from "@/lib/parseBody";
import {
  errorResponse,
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import FoundItem from "@/models/FoundItem";
import LostItem from "@/models/LostItem";
import { verifyAnswersWithAI } from "@/lib/groqAI";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

/**
 * POST /api/claims/verify-answers
 * Body: {
 *   foundItemId?: string,
 *   foundItem?:   object,
 *   lostItemId?:  string,
 *   lostItem?:    object,
 *   questions:    string[],
 *   answers:      string[]
 * }
 * Returns: { verification: { score, verdict, matchingPoints, conflictingPoints, reasoning } }
 */
export async function POST(request) {
  try {
    const { body } = await parseRequestBody(request);
    const foundItemId = String(body.foundItemId || "").trim();
    const lostItemId  = String(body.lostItemId  || "").trim();

    if (foundItemId || lostItemId) {
      const { errorResponse: authError } = await requireAuth(request);
      if (authError) return authError;
      await connectDB();
    } else {
      const token = extractTokenFromRequest(request);
      if (token) {
        try {
          verifyAuthToken(token);
        } catch {
          return errorResponse("Invalid authentication token.", 401, request);
        }
      }
    }

    if (
      !Array.isArray(body.questions) ||
      !Array.isArray(body.answers) ||
      body.questions.length === 0
    ) {
      return errorResponse(
        "questions and answers arrays are required.",
        400,
        request
      );
    }

    // Resolve found item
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
        "Provide either foundItemId or foundItem object.",
        400,
        request
      );
    }

    // Resolve optional lost item
    let lostItemData = body.lostItem || null;
    if (lostItemId && mongoose.Types.ObjectId.isValid(lostItemId)) {
      const lostDoc = await LostItem.findById(lostItemId);
      if (lostDoc) lostItemData = lostDoc.toJSON();
    }

    const aiResult = await verifyAnswersWithAI({
      foundItem: foundItemData,
      questions: body.questions.map(String),
      answers:   body.answers.map(String),
      lostItem:  lostItemData,
    });

    return jsonResponse(
      { success: true, verification: aiResult },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
