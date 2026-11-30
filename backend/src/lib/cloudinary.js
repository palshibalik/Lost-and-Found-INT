import { v2 as cloudinary } from "cloudinary";

const isCloudinaryConfigured = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

const MAX_INLINE_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB fallback limit

/**
 * Upload an image from either a Web File/Blob or a base64 data URL.
 * Falls back to validated base64 data URLs when Cloudinary env vars are not set.
 */
export async function uploadImage(input, folder = "campus-lost-found") {
  if (!input) {
    return { url: null, publicId: null, fileName: null };
  }

  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) {
      return { url: null, publicId: null, fileName: null };
    }

    // Already a hosted HTTP(S) URL
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      return { url: trimmed, publicId: null, fileName: null };
    }

    if (!trimmed.startsWith("data:image/")) {
      throw new Error("Invalid image format. Expected an image file or data URL.");
    }

    if (!isCloudinaryConfigured) {
      if (Buffer.byteLength(trimmed, "utf8") > MAX_INLINE_IMAGE_BYTES * 1.4) {
        throw new Error("Image exceeds maximum allowed size of 2 MB.");
      }
      return { url: trimmed, publicId: null, fileName: null };
    }

    const result = await cloudinary.uploader.upload(trimmed, {
      folder,
      resource_type: "image",
      transformation: [{ width: 1200, crop: "limit", quality: "auto" }],
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
      fileName: result.original_filename || null,
    };
  }

  // Handle Web File / Blob from request.formData()
  if (typeof input === "object" && typeof input.arrayBuffer === "function") {
    const mimeType = input.type || "";
    if (!mimeType.startsWith("image/")) {
      throw new Error("Only image files are allowed.");
    }

    if (typeof input.size === "number" && input.size > 5 * 1024 * 1024) {
      throw new Error("Image file size must be 5 MB or less.");
    }

    const arrayBuffer = await input.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const fileName = input.name || "upload.png";

    if (!isCloudinaryConfigured) {
      if (buffer.length > MAX_INLINE_IMAGE_BYTES) {
        throw new Error(
          "Image exceeds 2 MB limit when Cloudinary storage is not configured."
        );
      }
      const dataUrl = `data:${mimeType};base64,${buffer.toString("base64")}`;
      return { url: dataUrl, publicId: null, fileName };
    }

    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: "image",
          transformation: [{ width: 1200, crop: "limit", quality: "auto" }],
        },
        (error, uploaded) => {
          if (error) reject(error);
          else resolve(uploaded);
        }
      );
      uploadStream.end(buffer);
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
      fileName,
    };
  }

  throw new Error("Unsupported image input.");
}

/**
 * Remove an image from Cloudinary by publicId (best-effort).
 */
export async function deleteImage(publicId) {
  if (!publicId || !isCloudinaryConfigured) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  } catch (error) {
    console.error("Cloudinary delete failed:", error.message);
  }
}
