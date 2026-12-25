import { writeCommentary } from "@/lib/sarvam/client";
import { readJson, requireLanguage, requireText, sarvamRoute } from "@/lib/sarvam/route";

// Takes a workout event, not free-form messages, so a shared link
// cannot easily be used as an open chat proxy on our credits.
export const POST = sarvamRoute(async (request) => {
  const body = await readJson(request);
  return writeCommentary(
    requireText(body.event, "event", 200),
    requireLanguage(body.language, "language"),
  );
});
