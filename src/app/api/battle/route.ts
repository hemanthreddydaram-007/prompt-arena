import { BATTLE_RATE_LIMIT } from "@/lib/server/config";
import { executeBattlePipeline, validateBattleBody } from "@/lib/server/battle";
import { createGenAiClient } from "@/lib/server/genai-client";
import { getClientIp, guardRequest } from "@/lib/server/http";
import { parseNextJsonObjectBody, toNextResponse } from "@/lib/server/next-response";
import { createRateLimiter } from "@/lib/server/rate-limit";

export const maxDuration = 60;

const checkBattleRateLimit = createRateLimiter(
  BATTLE_RATE_LIMIT.windowMs,
  BATTLE_RATE_LIMIT.maxRequests
);

export async function POST(req: Request) {
  const guard = guardRequest({
    apiKey: process.env.GEMINI_API_KEY,
    checkRateLimit: checkBattleRateLimit,
    clientIp: getClientIp(req.headers),
    rateLimitMessage: "Too many live battles. Please wait a minute before trying again.",
  });
  if (!guard.ok) return toNextResponse(guard.decision);

  const parsed = await parseNextJsonObjectBody(req);
  if (!parsed.ok) return toNextResponse(parsed.decision);

  const validated = validateBattleBody(parsed.data);
  if (!validated.ok) return toNextResponse(validated.decision);

  const decision = await executeBattlePipeline({
    client: createGenAiClient(guard.apiKey),
    originalPrompt: validated.originalPrompt,
    optimizedPrompt: validated.optimizedPrompt,
    attackType: validated.attackType,
    testInput: validated.testInput,
  });
  return toNextResponse(decision);
}
