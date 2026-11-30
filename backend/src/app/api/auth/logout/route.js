import { clearAuthCookie } from "@/lib/auth";
import { handleCorsOptions, jsonResponse } from "@/lib/apiResponse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

export async function POST(request) {
  const response = jsonResponse(
    {
      success: true,
      message: "Logged out successfully.",
    },
    200,
    request
  );
  return clearAuthCookie(response);
}
