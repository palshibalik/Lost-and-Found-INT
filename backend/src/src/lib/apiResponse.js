import { NextResponse } from "next/server";
import { getCorsHeaders } from "./cors";

export function jsonResponse(data, status = 200, request = null) {
  return NextResponse.json(data, {
    status,
    headers: getCorsHeaders(request),
  });
}

export function errorResponse(
  message = "Internal server error",
  status = 500,
  request = null,
  extra = {}
) {
  return NextResponse.json(
    {
      success: false,
      message,
      ...extra,
    },
    {
      status,
      headers: getCorsHeaders(request),
    }
  );
}

export function handleCorsOptions(request) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(request),
  });
}

export function handleRouteError(error, request = null) {
  console.error("API Error:", error);

  if (error?.name === "ValidationError") {
    const messages = Object.values(error.errors || {}).map((e) => e.message);
    return errorResponse(messages[0] || "Validation failed", 400, request, {
      errors: messages,
    });
  }

  if (error?.name === "CastError") {
    return errorResponse("Invalid resource identifier.", 400, request);
  }

  if (error?.code === 11000) {
    const duplicateField = Object.keys(error.keyPattern || {})[0] || "field";
    return errorResponse(
      `An account or record with this ${duplicateField} already exists.`,
      409,
      request
    );
  }

  // DB not configured → 503 (not 500) so health checks stay honest
  if (
    error?.message?.includes("MONGODB_URI") ||
    error?.message?.includes("connection string") ||
    error?.name === "MongoNetworkError" ||
    error?.name === "MongooseServerSelectionError"
  ) {
    return errorResponse(
      "Database is not reachable. Check MONGODB_URI environment variable.",
      503,
      request
    );
  }

  return errorResponse(
    error?.message || "An unexpected error occurred.",
    error?.statusCode || 500,
    request
  );
}
