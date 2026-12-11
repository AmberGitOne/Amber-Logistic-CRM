import { GoogleGenAI } from "@google/genai";
import { env } from "@/config/env";

let client: GoogleGenAI | null = null;

/** Lazily constructs the singleton Gemini client, or null if no API key is configured. */
export function getGeminiClient(): GoogleGenAI | null {
  if (!env.isGeminiConfigured) return null;
  if (!client) {
    client = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }
  return client;
}

export const GEMINI_MODEL = env.geminiModel;
