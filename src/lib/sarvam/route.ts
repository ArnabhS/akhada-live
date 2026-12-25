import "server-only";
import { findLanguage, type Language } from "@/lib/languages";
import { checkRateLimit } from "@/lib/rate-limit";
import { ApiError } from "./client";

/** Wraps a Sarvam route with the rate limit and readable JSON errors. */
export function sarvamRoute(handler: (request: Request) => Promise<object>) {
  return async function POST(request: Request): Promise<Response> {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    const retryAfter = checkRateLimit(ip);
    if (retryAfter > 0) {
      return Response.json(
        { error: `Too many requests. Try again in ${retryAfter} seconds.` },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      );
    }

    try {
      return Response.json(await handler(request));
    } catch (error) {
      if (error instanceof ApiError) {
        return Response.json({ error: error.message }, { status: error.status });
      }
      console.error(error);
      return Response.json({ error: "Something went wrong on our side." }, { status: 500 });
    }
  };
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "Send a JSON object.");
  }
  return body as Record<string, unknown>;
}

export function requireText(value: unknown, field: string, maxLength: number): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) throw new ApiError(400, `"${field}" is required.`);
  if (text.length > maxLength) {
    throw new ApiError(400, `"${field}" can be at most ${maxLength} characters.`);
  }
  return text;
}

export function requireLanguage(value: unknown, field: string): Language {
  const language = findLanguage(value);
  if (!language) throw new ApiError(400, `"${field}" is not a supported language code.`);
  return language;
}
