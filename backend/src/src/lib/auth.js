import jwt from "jsonwebtoken";
import { connectDB } from "./db";
import { errorResponse } from "./apiResponse";
import User from "@/models/User";

export const AUTH_COOKIE_NAME = "campusFindToken";

function getJwtSecret() {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable is required in production.");
  }

  return "dev-campusfind-jwt-secret-change-in-production";
}

export function signAuthToken(user) {
  const payload = {
    sub: String(user._id || user.id),
    email: user.email,
    role: user.role || "Student",
  };

  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export function extractTokenFromRequest(request) {
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  const cookieToken = request.cookies?.get?.(AUTH_COOKIE_NAME)?.value;
  if (cookieToken) return cookieToken;

  return null;
}

export async function getOptionalUser(request) {
  const token = extractTokenFromRequest(request);
  if (!token) return null;

  try {
    const decoded = verifyAuthToken(token);
    await connectDB();
    const user = await User.findById(decoded.sub);
    if (!user) return null;
    if (user.isBlocked || user.status?.toLowerCase() === "blocked") {
      return null;
    }
    return user;
  } catch {
    return null;
  }
}

export async function requireAuth(request) {
  const token = extractTokenFromRequest(request);

  if (!token) {
    return {
      user: null,
      errorResponse: errorResponse(
        "Authentication required. Please log in.",
        401,
        request
      ),
    };
  }

  try {
    const decoded = verifyAuthToken(token);
    await connectDB();
    const user = await User.findById(decoded.sub);

    if (!user) {
      return {
        user: null,
        errorResponse: errorResponse("User account not found.", 401, request),
      };
    }

    if (user.isBlocked || user.status?.toLowerCase() === "blocked") {
      return {
        user: null,
        errorResponse: errorResponse(
          "Your account has been blocked by the administrator.",
          403,
          request
        ),
      };
    }

    return { user, errorResponse: null };
  } catch (error) {
    const isExpired = error?.name === "TokenExpiredError";
    return {
      user: null,
      errorResponse: errorResponse(
        isExpired
          ? "Session expired. Please log in again."
          : "Invalid authentication token.",
        401,
        request
      ),
    };
  }
}

export async function requireAdmin(request) {
  const authResult = await requireAuth(request);
  if (authResult.errorResponse) {
    return authResult;
  }

  if (authResult.user.role?.toLowerCase() !== "admin") {
    return {
      user: null,
      errorResponse: errorResponse(
        "Administrator privileges are required for this action.",
        403,
        request
      ),
    };
  }

  return authResult;
}

export function attachAuthCookie(response, token) {
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
  return response;
}

export function clearAuthCookie(response) {
  response.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
