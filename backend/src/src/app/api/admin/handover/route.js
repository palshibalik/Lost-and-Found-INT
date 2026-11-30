import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import Claim from "@/models/Claim";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

// GET /api/admin/handover – list all Approved or Recovered claims (ready for handover or done)
export async function GET(request) {
  try {
    const { errorResponse: authError } = await requireAdmin(request);
    if (authError) return authError;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status") || "All";
    const search = (searchParams.get("search") || "").trim();
    const sortBy = searchParams.get("sortBy") || "newest";

    const query = {
      status: { $in: ["Approved", "Recovered"] },
    };

    if (statusFilter !== "All") {
      query.status = statusFilter;
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [
        { foundItemName: regex },
        { claimantName: regex },
        { claimantPhone: regex },
      ];
    }

    let sortOption = { createdAt: -1 };
    if (sortBy === "oldest") sortOption = { createdAt: 1 };

    const claims = await Claim.find(query)
      .populate("foundItem")
      .populate("lostItem")
      .sort(sortOption);

    const serialized = claims.map((c) => ({
      ...c.toJSON(),
      foundItem: c.foundItem ? c.foundItem.toJSON() : null,
      lostItem: c.lostItem ? c.lostItem.toJSON() : null,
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
