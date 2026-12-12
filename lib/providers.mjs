// Netlify AI Gateway providers.
//
// Netlify injects provider API keys and gateway base URLs into Functions
// on credit-based plans, so the official SDKs need no key configuration:
//   OPENAI_API_KEY / OPENAI_BASE_URL
//   ANTHROPIC_API_KEY / ANTHROPIC_BASE_URL
//   GEMINI_API_KEY / GOOGLE_GEMINI_BASE_URL
// We require the gateway base URL to be present before offering a
// provider, so this app never silently falls back to a direct provider
// account. There is no generic proxy here: the only calls this module
// can make are the council's fixed review and synthesis prompts.

import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";

export const DEFAULT_MODELS = {
  openai: "gpt-5.4-mini",
  anthropic: "claude-haiku-5-5",
  gemini: "gemini-3.5-flash",
};

const MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/;

function modelFromEnv(env, key, fallback) {
  const value = env[key]?.trim();
  return value && MODEL_ID.test(value) ? value : fallback;
}

export function gatewayProviders(env = process.env) {
  const providers = [];

  if (env.OPENAI_API_KEY && env.OPENAI_BASE_URL) {
    const model = modelFromEnv(env, "MODEL_COUNCIL_OPENAI_MODEL", DEFAULT_MODELS.openai);
    providers.push({
      id: "openai", label: "OpenAI", model,
      async complete({ system, user, maxTokens, timeoutMs }) {
        const client = new OpenAI({ maxRetries: 0 });
        const response = await client.responses.create(
          { model, instructions: system, input: user, max_output_tokens: maxTokens },
          { signal: AbortSignal.timeout(timeoutMs) },
        );
        return response.output_text || "";
      },
    });
  }

  if (env.ANTHROPIC_API_KEY && env.ANTHROPIC_BASE_URL) {
    const model = modelFromEnv(env, "MODEL_COUNCIL_ANTHROPIC_MODEL", DEFAULT_MODELS.anthropic);
    providers.push({
      id: "anthropic", label: "Anthropic Claude", model,
      async complete({ system, user, maxTokens, timeoutMs }) {
        const client = new Anthropic({ maxRetries: 0 });
        const message = await client.messages.create(
          { model, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] },
          { signal: AbortSignal.timeout(timeoutMs) },
        );
        return (message.content || [])
          .filter((block) => block.type === "text")
          .map((block) => block.text)
          .join("\n");
      },
    });
  }

  if (env.GEMINI_API_KEY && env.GOOGLE_GEMINI_BASE_URL) {
    const model = modelFromEnv(env, "MODEL_COUNCIL_GEMINI_MODEL", DEFAULT_MODELS.gemini);
    providers.push({
      id: "gemini", label: "Google Gemini", model,
      async complete({ system, user, maxTokens, timeoutMs }) {
        const client = new GoogleGenAI({});
        const response = await client.models.generateContent({
          model,
          contents: user,
          config: {
            systemInstruction: system,
            maxOutputTokens: maxTokens,
            abortSignal: AbortSignal.timeout(timeoutMs),
          },
        });
        return response.text || "";
      },
    });
  }

  return providers;
}
