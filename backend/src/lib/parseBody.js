/**
 * Parse either JSON or multipart/form-data request bodies seamlessly in Next.js App Router.
 * Returns { body, files } where files holds uploaded Web File instances keyed by field name.
 */
export async function parseRequestBody(request) {
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const body = {};
    const files = {};

    for (const [key, value] of formData.entries()) {
      if (value && typeof value === "object" && typeof value.arrayBuffer === "function") {
        if (value.size > 0) {
          files[key] = value;
        }
      } else {
        body[key] = value;
      }
    }

    return { body, files };
  }

  try {
    const body = await request.json();
    return { body: body && typeof body === "object" ? body : {}, files: {} };
  } catch {
    return { body: {}, files: {} };
  }
}
