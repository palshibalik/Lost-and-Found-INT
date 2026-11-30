import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import LostItem from "@/models/LostItem";
import FoundItem from "@/models/FoundItem";
import Claim from "@/models/Claim";
import Notification from "@/models/Notification";
import Match from "@/models/Match";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

export async function GET(request) {
  try {
    const { errorResponse: authError } = await requireAdmin(request);
    if (authError) return authError;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status") || "";
    const sortBy = searchParams.get("sortBy") || "newest";

    const query = {};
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
      claimant: c.claimant ? c.claimant.toJSON() : null,
    }));

    return jsonResponse(
      { success: true, count: serialized.length, claims: serialized },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
