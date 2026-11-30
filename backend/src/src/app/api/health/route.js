import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { handleCorsOptions, jsonResponse } from "@/lib/apiResponse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

export async function GET(request) {
  let dbConnected = false;
  let dbError = null;

  try {
    await connectDB();
    dbConnected = mongoose.connection.readyState === 1;
  } catch (error) {
    dbError = error.message;
  }

  return jsonResponse(
    {
      success: true,
      service: "CampusFind Next.js API",
      status: dbConnected ? "healthy" : "degraded",
      database: dbConnected ? "connected" : "disconnected",
      ...(dbError ? { databaseError: dbError } : {}),
      timestamp: new Date().toISOString(),
    },
    dbConnected ? 200 : 503,
    request
  );
}
