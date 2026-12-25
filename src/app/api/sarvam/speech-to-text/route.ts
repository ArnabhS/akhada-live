import { ApiError, transcribe } from "@/lib/sarvam/client";
import { requireLanguage, sarvamRoute } from "@/lib/sarvam/route";

const MAX_BYTES = 2 * 1024 * 1024;

export const POST = sarvamRoute(async (request) => {
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) {
    throw new ApiError(400, '"file" must be an audio clip.');
  }
  if (file.size > MAX_BYTES) throw new ApiError(413, "The audio clip is too large.");

  const language = form?.get("language");
  return transcribe(file, language ? requireLanguage(language, "language") : undefined);
});
