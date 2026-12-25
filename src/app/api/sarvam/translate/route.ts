import { translate } from "@/lib/sarvam/client";
import { readJson, requireLanguage, requireText, sarvamRoute } from "@/lib/sarvam/route";

export const POST = sarvamRoute(async (request) => {
  const body = await readJson(request);
  return translate(
    requireText(body.text, "text", 400),
    requireLanguage(body.from, "from").code,
    requireLanguage(body.to, "to").code,
  );
});
