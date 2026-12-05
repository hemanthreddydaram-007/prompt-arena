import { ANALYZE_RATE_LIMIT } from "@/lib/server/config";
import { executeAnalyzePipeline, validateAnalyzeBody } from "@/lib/server/analysis";
import { createGenAiClient } from "@/lib/server/genai-client";
import { getClientIp, guardRequest } from "@/lib/server/http";
import { parseNextJsonObjectBody, toNextResponse } from "@/lib/server/next-response";
import { createRateLimiter } from "@/lib/server/rate-limit";

export const maxDuration = 60;

const checkAnalyzeRateLimit = createRateLimiter(
  ANALYZE_RATE_LIMIT.windowMs,
  ANALYZE_RATE_LIMIT.maxRequests
);

export async function POST(req: Request) {
  const guard = guardRequest({
    apiKey: process.env.GEMINI_API_KEY,
    checkRateLimit: checkAnalyzeRateLimit,
    clientIp: getClientIp(req.headers),
    rateLimitMessage: "Too many requests. Please wait a minute before trying again.",
  });
  if (!guard.ok) return toNextResponse(guard.decision);

  const parsed = await parseNextJsonObjectBody(req);
  if (!parsed.ok) return toNextResponse(parsed.decision);

  const validated = validateAnalyzeBody(parsed.data);
  if (!validated.ok) return toNextResponse(validated.decision);

  const decision = await executeAnalyzePipeline({
    client: createGenAiClient(guard.apiKey),
    prompt: validated.prompt,
    target: validated.target,
    failureContext: validated.failureContext,
  });
  return toNextResponse(decision);
}
