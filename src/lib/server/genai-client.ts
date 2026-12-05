import "server-only";
import { GoogleGenAI } from "@google/genai";
import type { ModelsClient } from "./gemini.ts";

/**
 * Instantiates the Google GenAI SDK client on the server only.
 */
export function createGenAiClient(apiKey: string): ModelsClient {
  return new GoogleGenAI({ apiKey }) as unknown as ModelsClient;
}
