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
import { generateOwnershipQuestions } from "@/lib/groqAI";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

/**
 * POST /api/claims/generate-questions
 * Body: { foundItemId?: string, foundItem?: object }
 * Returns: { questions: string[] }   (1-5 specific ownership-verification questions)
 */
export async function POST(request) {
  try {
    const { body } = await parseRequestBody(request);
    const foundItemId = String(body.foundItemId || "").trim();

    if (foundItemId) {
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

    // Resolve found item — either from DB by ID or from inline payload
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

    const questions = await generateOwnershipQuestions(foundItemData);

    return jsonResponse(
      { success: true, questions },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
