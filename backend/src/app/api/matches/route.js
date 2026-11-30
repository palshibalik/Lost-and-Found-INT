import { connectDB } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { recomputeAllMatches } from "@/lib/matchingEngine";
import {
  errorResponse,
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import Match from "@/models/Match";
import LostItem from "@/models/LostItem";
import FoundItem from "@/models/FoundItem";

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
    const minScore = Number(searchParams.get("minScore") || 30);
    const isAdmin = user.role?.toLowerCase() === "admin";

    let matchQuery = {
      status: "Active",
      score: { $gte: minScore },
    };

    if (!isAdmin) {
      // Students only see matches for their own lost items
      const userLostItems = await LostItem.find({ reportedByPhone: user.phone }, "_id");
      const userLostIds = userLostItems.map((i) => i._id);
      matchQuery.lostItem = { $in: userLostIds };
    }

    const matches = await Match.find(matchQuery)
      .populate("lostItem")
      .populate("foundItem")
      .sort({ score: -1, createdAt: -1 });

    const serialized = matches
      .filter((m) => m.lostItem && m.foundItem)
      .map((m) => ({
        id: String(m._id),
        score: m.score,
        confidence: m.confidence,
        breakdown: m.breakdown,
        status: m.status,
        createdAt: m.createdAt,
        lostItem: m.lostItem.toJSON(),
        foundItem: m.foundItem.toJSON(),
      }));

    return jsonResponse(
      {
        success: true,
        count: serialized.length,
        matches: serialized,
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

    const isAdmin = user.role?.toLowerCase() === "admin";
    const ownerPhone = isAdmin ? null : user.phone;

    const matches = await recomputeAllMatches({ ownerPhone });

    return jsonResponse(
      {
        success: true,
        message: "Match computation completed.",
        matchesFound: matches.length,
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
