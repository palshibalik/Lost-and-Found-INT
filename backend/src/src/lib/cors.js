export function getCorsHeaders(request) {
  const requestOrigin = request?.headers?.get("origin");
  const configuredOrigin = process.env.FRONTEND_URL || "*";

  let allowOrigin = configuredOrigin;
  if (configuredOrigin === "*" && requestOrigin) {
    allowOrigin = requestOrigin;
  } else if (configuredOrigin.includes(",") && requestOrigin) {
    const allowedList = configuredOrigin.split(",").map((o) => o.trim());
    allowOrigin = allowedList.includes(requestOrigin)
      ? requestOrigin
      : allowedList[0];
  }

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With",
    "Access-Control-Allow-Credentials": "true",
    Vary: "Origin",
  };
}
