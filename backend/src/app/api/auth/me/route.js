import { requireAuth } from "@/lib/auth";
import { uploadImage, deleteImage } from "@/lib/cloudinary";
import { parseRequestBody } from "@/lib/parseBody";
import {
  errorResponse,
  handleCorsOptions,
  handleRouteError,
  jsonResponse,
} from "@/lib/apiResponse";
import User from "@/models/User";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(request) {
  return handleCorsOptions(request);
}

export async function GET(request) {
  try {
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    return jsonResponse(
      {
        success: true,
        user: user.toJSON(),
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}

async function handleProfileUpdate(request) {
  try {
    const { user, errorResponse: authError } = await requireAuth(request);
    if (authError) return authError;

    const { body, files } = await parseRequestBody(request);
    const currentUser = await User.findById(user._id).select("+password");

    if (!currentUser) {
      return errorResponse("User not found.", 404, request);
    }

    if (body.name !== undefined) currentUser.name = String(body.name).trim();
    if (body.phone !== undefined) currentUser.phone = String(body.phone).trim();
    if (body.department !== undefined) currentUser.department = String(body.department).trim();
    if (body.year !== undefined) currentUser.year = String(body.year).trim();
    if (body.adminId !== undefined && currentUser.role === "Admin") {
      currentUser.adminId = String(body.adminId).trim();
    }

    if (body.studentId !== undefined) {
      const nextStudentId = String(body.studentId).trim();
      if (!nextStudentId) {
        return errorResponse("Student / Employee ID cannot be empty.", 400, request);
      }
      if (nextStudentId.toLowerCase() !== currentUser.studentId.toLowerCase()) {
        const duplicate = await User.findOne({
          _id: { $ne: currentUser._id },
          studentId: {
            $regex: new RegExp(
              `^${nextStudentId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
              "i"
            ),
          },
        });
        if (duplicate) {
          return errorResponse(
            "This Student / Employee ID is already in use.",
            409,
            request
          );
        }
        currentUser.studentId = nextStudentId;
      }
    }

    if (body.notificationPreferences && typeof body.notificationPreferences === "object") {
      currentUser.notificationPreferences = {
        ...currentUser.notificationPreferences?.toObject?.(),
        ...body.notificationPreferences,
      };
    }

    // Handle profile photo removal or upload
    if (body.removePhoto === true || body.removePhoto === "true" || body.profileImage === "") {
      if (currentUser.profileImagePublicId) {
        await deleteImage(currentUser.profileImagePublicId);
      }
      currentUser.profileImage = "";
      currentUser.profileImagePublicId = null;
    } else {
      const imageInput =
        files.photo || files.profileImage || files.avatar || body.profileImage || body.photoData;
      if (imageInput) {
        const uploaded = await uploadImage(imageInput, "campus-lost-found/profiles");
        if (currentUser.profileImagePublicId && uploaded.publicId) {
          await deleteImage(currentUser.profileImagePublicId);
        }
        currentUser.profileImage = uploaded.url || "";
        currentUser.profileImagePublicId = uploaded.publicId || null;
      }
    }

    // Optional password change
    if (body.newPassword) {
      const currentPassword = String(body.currentPassword || "");
      const newPassword = String(body.newPassword);
      if (!currentPassword) {
        return errorResponse("Current password is required to set a new password.", 400, request);
      }
      const isValid = await currentUser.comparePassword(currentPassword);
      if (!isValid) {
        return errorResponse("Current password is incorrect.", 400, request);
      }
      if (newPassword.length < 6) {
        return errorResponse("New password must be at least 6 characters.", 400, request);
      }
      currentUser.password = newPassword;
    }

    await currentUser.save();

    return jsonResponse(
      {
        success: true,
        message: "Profile updated successfully.",
        user: currentUser.toJSON(),
      },
      200,
      request
    );
  } catch (error) {
    return handleRouteError(error, request);
  }
}

export async function PATCH(request) {
  return handleProfileUpdate(request);
}

export async function PUT(request) {
  return handleProfileUpdate(request);
}
