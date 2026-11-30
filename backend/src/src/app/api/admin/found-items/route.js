import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import FoundItem from "@/models/FoundItem";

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
    const search = (searchParams.get("search") || "").trim();
    const statusFilter = (searchParams.get("status") || "").trim();
    const verificationFilter = (searchParams.get("verificationStatus") || "").trim();
    const categoryFilter = (searchParams.get("category") || "").trim();
    const sortBy = (searchParams.get("sortBy") || "newest").trim();

    const query = {};
    if (statusFilter && statusFilter !== "All") query.status = statusFilter;
    if (verificationFilter && verificationFilter !== "All") query.verificationStatus = verificationFilter;
    if (categoryFilter && categoryFilter !== "All") query.category = categoryFilter;
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [{ itemName: regex }, { category: regex }, { foundLocation: regex }, { reportedBy: regex }];
    }

    let sortOption = { createdAt: -1 };
    if (sortBy === "oldest") sortOption = { createdAt: 1 };
    else if (sortBy === "name") sortOption = { itemName: 1 };

    const items = await FoundItem.find(query).sort(sortOption);

    return jsonResponse(
      { success: true, count: items.length, items: items.map((i) => i.toJSON()) },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
