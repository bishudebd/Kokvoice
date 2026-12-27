import dotenv from "dotenv";
dotenv.config();

import express from "express";
import type { Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction =
  process.env.NODE_ENV === "production" ||
  process.env.npm_lifecycle_event === "start";

let sharedAi: GoogleGenAI | null = null;
let sharedAudioAi: GoogleGenAI | null = null;
let lastAiKey: string | undefined;
let lastAudioAiKey: string | undefined;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!sharedAi || lastAiKey !== apiKey) {
    lastAiKey = apiKey;
    sharedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return sharedAi;
}

function getAudioAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!sharedAudioAi || lastAudioAiKey !== apiKey) {
    lastAudioAiKey = apiKey;
    // Dedicated v1beta client for Gemini 3.8 TTS models
    sharedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return sharedAudioAi;
}

const ALLOWED_VOICES = new Set(["Charon", "Fenrir", "Puck", "Kore", "Zephyr"]);
const ALLOWED_LANGUAGES = new Set([
  "auto",
  "hi-IN",
  "en-IN",
  "en-US",
  "en-GB",
  "bn-IN",
  "ta-IN",
  "te-IN",
  "mr-IN",
  "es-ES",
  "fr-FR",
]);
const ALLOWED_TTS_MODELS = new Set([
  "gemini-3.8-flash-tts",
  "gemini-3.8-flash-lite-tts",
]);

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function applyPronunciations(
  text: string,
  entries: unknown
): string {
  if (!Array.isArray(entries)) return text;
  let result = text;
  for (const item of entries.slice(0, 20)) {
    if (
      item &&
      typeof item === "object" &&
      typeof (item as { term?: unknown }).term === "string" &&
      typeof (item as { speakAs?: unknown }).speakAs === "string"
    ) {
      const term = (item as { term: string }).term.trim();
      const speakAs = (item as { speakAs: string }).speakAs.trim();
      if (term.length >= 2 && term.length <= 60 && speakAs.length >= 1 && speakAs.length <= 80) {
        const pattern = new RegExp(`\\b${escapeRegExp(term)}\\b`, "gi");
        result = result.replace(pattern, speakAs);
      }
    }
  }
  return result;
}

function extractWavDurationSeconds(buffer: Buffer): number | null {
  try {
    if (buffer.length < 44) return null;
    if (buffer.toString("ascii", 0, 4) !== "RIFF") return null;
    if (buffer.toString("ascii", 8, 12) !== "WAVE") return null;

    let offset = 12;
    let byteRate = 0;
    let dataSize = 0;

    while (offset + 8 <= buffer.length) {
      const chunkId = buffer.toString("ascii", offset, offset + 4);
      const chunkSize = buffer.readUInt32LE(offset + 4);
      if (chunkId === "fmt " && offset + 28 <= buffer.length) {
        byteRate = buffer.readUInt32LE(offset + 16);
      } else if (chunkId === "data") {
        dataSize = chunkSize;
        break;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }

    if (byteRate > 0 && dataSize > 0) {
      return Number((dataSize / byteRate).toFixed(2));
    }
    // Fallback for standard 24kHz 16-bit mono PCM WAV
    return Number(((buffer.length - 44) / (24000 * 2)).toFixed(2));
  } catch {
    return null;
  }
}

function parseErrorDetails(err: unknown): {
  httpStatus?: number;
  rawMessage: string;
  bodyText: string;
} {
  const errObj =
    err && typeof err === "object"
      ? (err as { status?: unknown; statusCode?: unknown; message?: unknown; body?: unknown })
      : {};
  const httpStatus =
    typeof errObj.status === "number"
      ? errObj.status
      : typeof errObj.statusCode === "number"
        ? errObj.statusCode
        : undefined;
  const rawMessage =
    typeof errObj.message === "string"
      ? errObj.message
      : "An unexpected server error occurred.";
  const bodyText =
    typeof errObj.body === "string" ? errObj.body : "";
  return { httpStatus, rawMessage, bodyText };
}

function formatApiError(err: unknown): { status: number; message: string } {
  const { httpStatus, rawMessage, bodyText } = parseErrorDetails(err);
  const combined = `${rawMessage}\n${bodyText}`.toLowerCase();

  if (
    combined.includes("account_state_invalid") ||
    combined.includes("bound service account is deleted or disabled")
  ) {
    return {
      status: 401,
      message:
        "The attached Gemini API key's bound service account is disabled or deleted. Please select or update an active API key in Settings > Secrets and try again.",
    };
  }
  if (
    httpStatus === 401 ||
    combined.includes("unauthenticated") ||
    combined.includes("api_key_invalid") ||
    combined.includes("api key not valid")
  ) {
    return {
      status: 401,
      message:
        "Gemini API authentication failed (401). Please verify or update your API key in Settings > Secrets.",
    };
  }
  if (httpStatus === 403 || combined.includes("permission_denied")) {
    return {
      status: 403,
      message:
        "Permission denied by the Gemini API. Please check your API key permissions in Settings > Secrets.",
    };
  }
  if (httpStatus === 429 || combined.includes("resource_exhausted")) {
    return {
      status: 429,
      message:
        "API rate limit or quota reached. Wait a moment and try again, or check your quota in Settings > Secrets.",
    };
  }
  if (httpStatus === 404 || combined.includes("not_found")) {
    return {
      status: 404,
      message:
        "The requested voice model was not found for this API version or account. Try switching the Voice Profile and generating again.",
    };
  }

  return {
    status: httpStatus && httpStatus >= 400 && httpStatus < 600 ? httpStatus : 500,
    message: rawMessage.includes("httpMeta")
      ? "The Gemini API request failed. Please try again in a moment."
      : rawMessage,
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Lightweight health check for container readiness probes
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Generate real Indian Hindi male commercial voiceover audio (WAV)
  app.post("/api/tts", async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(400).json({
          error:
            "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.",
        });
        return;
      }

      const rawScript =
        typeof req.body?.script === "string" ? req.body.script.trim() : "";
      const rawVoice =
        typeof req.body?.voice === "string" ? req.body.voice.trim() : "Charon";
      const rawLanguage =
        typeof req.body?.language === "string"
          ? req.body.language.trim()
          : "hi-IN";
      const rawModel =
        typeof req.body?.model === "string"
          ? req.body.model.trim()
          : "gemini-3.8-flash-tts";
      const rawDirection =
        typeof req.body?.direction === "string" ? req.body.direction.trim() : "";
      const enforcePhonetic = Boolean(req.body?.enforcePhonetic);
      const customPronunciations = req.body?.pronunciations;
      const targetSeconds =
        typeof req.body?.targetSeconds === "number" &&
        Number.isFinite(req.body.targetSeconds) &&
        req.body.targetSeconds > 0
          ? Math.min(300, Math.round(req.body.targetSeconds))
          : null;

      if (!rawScript) {
        res.status(400).json({ error: "Please enter a narration script." });
        return;
      }
      if (rawScript.length > 5000) {
        res.status(400).json({
          error:
            "Script exceeds the 5,000-character limit per take. Split longer scripts into separate takes.",
        });
        return;
      }

      const voice = ALLOWED_VOICES.has(rawVoice) ? rawVoice : "Charon";
      const language = ALLOWED_LANGUAGES.has(rawLanguage)
        ? rawLanguage
        : "hi-IN";
      const model = ALLOWED_TTS_MODELS.has(rawModel)
        ? rawModel
        : "gemini-3.8-flash-tts";

      // Apply optional pronunciation overrides cleanly before synthesis
      let spokenText = rawScript;
      if (enforcePhonetic) {
        if (Array.isArray(customPronunciations) && customPronunciations.length > 0) {
          spokenText = applyPronunciations(spokenText, customPronunciations);
        } else {
          spokenText = spokenText
            .replace(/\bKokborok\b/gi, "कोकबोरोक")
            .replace(/\bKok\s+Dictionary\b/gi, "कोक डिक्शनरी");
        }
      }

      const defaultDirection =
        "Warm, confident, and natural professional voiceover narrator. Maintain clear articulation, balanced emotional expression, and a comfortable conversational pace.";

      const stylePrompt = rawDirection || defaultDirection;

      let audioData: string | undefined;
      let mimeType = "audio/wav";

      const audioAi = getAudioAiClient();
      const speechConfigEntry: { voice: string; language?: string } = { voice };
      if (language !== "auto") {
        speechConfigEntry.language = language;
      }

      try {
        const interaction = await audioAi.interactions.create({
          model,
          input: [
            {
              type: "text",
              text: spokenText,
              annotations: [
                {
                  type: "speech_metadata",
                  style: stylePrompt,
                },
              ],
            },
          ],
          response_format: { type: "audio" },
          generation_config: {
            speech_config: [speechConfigEntry],
          },
          store: false,
        });

        audioData = interaction.output_audio?.data;
        if (interaction.output_audio?.mime_type) {
          mimeType = interaction.output_audio.mime_type;
        }
      } catch (primaryErr) {
        // Retry once with standard instruction wording if speech_metadata annotation triggers a 400 on a specific model/region
        const msg =
          primaryErr instanceof Error ? primaryErr.message.toLowerCase() : "";
        if (
          msg.includes("speech_metadata") ||
          msg.includes("annotation") ||
          msg.includes("language")
        ) {
          const fallbackInteraction = await audioAi.interactions.create({
            model,
            input: `Speak the following script in this style (${stylePrompt}):\n\n${spokenText}`,
            response_format: { type: "audio" },
            generation_config: {
              speech_config: [
                {
                  voice,
                },
              ],
            },
            store: false,
          });
          audioData = fallbackInteraction.output_audio?.data;
          if (fallbackInteraction.output_audio?.mime_type) {
            mimeType = fallbackInteraction.output_audio.mime_type;
          }
        } else {
          throw primaryErr;
        }
      }

      if (!audioData) {
        res.status(502).json({
          error:
            "The voice engine completed without returning audio data. Please try generating again.",
        });
        return;
      }

      const wavBuffer = Buffer.from(audioData, "base64");
      const durationSec = extractWavDurationSeconds(wavBuffer);

      res.json({
        audioBase64: audioData,
        mimeType,
        durationSec,
        voice,
        language,
        model,
        byteSize: wavBuffer.length,
        withinTarget:
          durationSec !== null && targetSeconds !== null
            ? durationSec <= targetSeconds
            : null,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      console.error(`[POST /api/tts] HTTP ${formatted.status}: ${formatted.message}`);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Generate or tighten a 36-second Hindi commercial ad script for Kok Dictionary
  app.post("/api/script", async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(400).json({
          error:
            "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.",
        });
        return;
      }

      const mode =
        typeof req.body?.mode === "string" ? req.body.mode : "generate";
      const tone =
        typeof req.body?.tone === "string"
          ? req.body.tone
          : "warm, confident, energetic";
      const languageLabel =
        typeof req.body?.languageLabel === "string" && req.body.languageLabel.trim()
          ? req.body.languageLabel.trim()
          : "Hindi (India)";
      const targetSeconds =
        typeof req.body?.targetSeconds === "number" &&
        Number.isFinite(req.body.targetSeconds) &&
        req.body.targetSeconds >= 10
          ? Math.min(180, Math.round(req.body.targetSeconds))
          : 36;
      const currentScript =
        typeof req.body?.currentScript === "string"
          ? req.body.currentScript.trim()
          : "";
      const focusNote =
        typeof req.body?.focusNote === "string"
          ? req.body.focusNote.trim()
          : "";

      const approxMinWords = Math.max(18, Math.round(targetSeconds * 1.9));
      const approxMaxWords = Math.max(26, Math.round(targetSeconds * 2.35));

      const systemInstruction = `You are a senior voiceover copywriter specializing in natural, high-retention narration scripts for commercials, mobile apps, YouTube videos, and explainers.

Rules:
- Write the narration script in ${languageLabel}. (If Hindi, use natural conversational Devanagari with English brand names where appropriate.)
- Target spoken duration: approximately ${targetSeconds} seconds (${approxMinWords} to ${approxMaxWords} words at a natural conversational pace). Never go over ${targetSeconds} seconds.
- Open with a strong curiosity-driven or attention-grabbing hook.
- Maintain natural emotional expression, clear cadence, and clean sentence breaks for breathing pauses.
- End with a memorable, confident closing or call to action.
- Return valid JSON matching the requested schema. No extra prose outside JSON.`;

      const prompt =
        mode === "tighten" && currentScript
          ? `Rewrite and tighten this voiceover script in ${languageLabel} so it reads naturally in about ${Math.max(8, targetSeconds - 2)}–${targetSeconds} seconds (${approxMinWords}–${approxMaxWords} words). Preserve the core message, brand names, emotional warmth, and strong ending. Requested tone: ${tone}.${
              focusNote ? ` Extra creative note: ${focusNote}` : ""
            }

Current script:
${currentScript}`
          : mode === "polish" && currentScript
            ? `Polish this voiceover script in ${languageLabel} for natural spoken delivery (smooth rhythm, clearer punctuation for breathing pauses, vivid phrasing) while keeping the meaning and brand names intact. Target around ${targetSeconds} seconds (${approxMinWords}–${approxMaxWords} words). Requested tone: ${tone}.${
                focusNote ? ` Extra creative note: ${focusNote}` : ""
              }

Current script:
${currentScript}`
            : `Write a fresh, engaging voiceover script in ${languageLabel} tailored for a ${targetSeconds}-second read. Tone: ${tone}.${
                focusNote
                  ? ` Topic / creative brief: ${focusNote}`
                  : " Topic: A mobile app advertisement that feels warm, authentic, and compelling."
              }`;

      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: systemInstruction,
        input: prompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: {
                type: "string",
                description: "Short 2-4 word English title for this script take.",
              },
              script: {
                type: "string",
                description:
                  "Complete narration script in the requested language, ready for text-to-speech playback.",
              },
              translation: {
                type: "string",
                description:
                  "Clean English meaning of the script if non-English, or empty string if already English.",
              },
              directionNote: {
                type: "string",
                description:
                  "One-sentence performance direction describing tone, energy, and pacing for the voice actor.",
              },
            },
            required: ["title", "script", "translation", "directionNote"],
          },
        },
        generation_config: { thinking_level: "low" },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "No script content was returned." });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      const formatted = formatApiError(err);
      console.error(`[POST /api/script] HTTP ${formatted.status}: ${formatted.message}`);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Kok Dictionary Voice Studio listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
