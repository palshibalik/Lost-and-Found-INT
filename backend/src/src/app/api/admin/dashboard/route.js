import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import User from "@/models/User";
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

    const [
      totalUsers,
      activeUsers,
      blockedUsers,
      totalLostItems,
      activeLostItems,
      recoveredLostItems,
      totalFoundItems,
      pendingFoundItems,
      verifiedFoundItems,
      totalClaims,
      pendingClaims,
      approvedClaims,
      rejectedClaims,
      recoveredClaims,
      totalMatches,
      activeMatches,
      unreadAdminNotifications,
      recentLostItems,
      recentFoundItems,
      recentClaims,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ status: "Active", isBlocked: false }),
      User.countDocuments({ $or: [{ status: "Blocked" }, { isBlocked: true }] }),
      LostItem.countDocuments(),
      LostItem.countDocuments({ status: "Searching" }),
      LostItem.countDocuments({ status: "Recovered" }),
      FoundItem.countDocuments(),
      FoundItem.countDocuments({ verificationStatus: "Pending" }),
      FoundItem.countDocuments({ verificationStatus: "Verified" }),
      Claim.countDocuments(),
      Claim.countDocuments({ status: "Pending Review" }),
      Claim.countDocuments({ status: "Approved" }),
      Claim.countDocuments({ status: "Rejected" }),
      Claim.countDocuments({ status: "Recovered" }),
      Match.countDocuments(),
      Match.countDocuments({ status: "Active" }),
      Notification.countDocuments({
        $or: [{ targetRole: "Admin" }, { targetRole: "All" }],
        read: false,
      }),
      LostItem.find().sort({ createdAt: -1 }).limit(5),
      FoundItem.find().sort({ createdAt: -1 }).limit(5),
      Claim.find()
        .populate("foundItem", "itemName status")
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    return jsonResponse(
      {
        success: true,
        stats: {
          users: { total: totalUsers, active: activeUsers, blocked: blockedUsers },
          lostItems: { total: totalLostItems, active: activeLostItems, recovered: recoveredLostItems },
          foundItems: { total: totalFoundItems, pending: pendingFoundItems, verified: verifiedFoundItems },
          claims: {
            total: totalClaims,
            pending: pendingClaims,
            approved: approvedClaims,
            rejected: rejectedClaims,
            recovered: recoveredClaims,
          },
          matches: { total: totalMatches, active: activeMatches },
          notifications: { unread: unreadAdminNotifications },
        },
        recent: {
          lostItems: recentLostItems.map((i) => i.toJSON()),
          foundItems: recentFoundItems.map((i) => i.toJSON()),
          claims: recentClaims.map((c) => ({
            ...c.toJSON(),
            foundItem: c.foundItem ? c.foundItem.toJSON() : null,
          })),
        },
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}
