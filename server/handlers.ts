import { GoogleGenAI } from "@google/genai";

export interface ApiRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  on?: (event: string, listener: (...args: unknown[]) => void) => unknown;
}

export interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => unknown;
  setHeader?: (name: string, value: string) => unknown;
  end?: (chunk?: unknown) => unknown;
}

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

function applyPronunciations(text: string, entries: unknown): string {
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
      if (
        term.length >= 2 &&
        term.length <= 60 &&
        speakAs.length >= 1 &&
        speakAs.length <= 80
      ) {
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
      ? (err as {
          status?: unknown;
          statusCode?: unknown;
          message?: unknown;
          body?: unknown;
        })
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
  const bodyText = typeof errObj.body === "string" ? errObj.body : "";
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
        "The attached Gemini API key's bound service account is disabled or deleted. Please add an active GEMINI_API_KEY in your environment variables / Settings > Secrets and try again.",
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
        "Gemini API authentication failed (401). Please verify or update your GEMINI_API_KEY in your environment variables / Settings > Secrets.",
    };
  }
  if (httpStatus === 403 || combined.includes("permission_denied")) {
    return {
      status: 403,
      message:
        "Permission denied by the Gemini API. Please check your GEMINI_API_KEY permissions.",
    };
  }
  if (httpStatus === 429 || combined.includes("resource_exhausted")) {
    return {
      status: 429,
      message:
        "API rate limit or quota reached. Wait a moment and try again, or check your Gemini API quota.",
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
    status:
      httpStatus && httpStatus >= 400 && httpStatus < 600 ? httpStatus : 500,
    message: rawMessage.includes("httpMeta")
      ? "The Gemini API request failed. Please try again in a moment."
      : rawMessage,
  };
}

async function readJsonBody(
  req: ApiRequest
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === "string" && req.body.trim()) {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === "object"
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (Buffer.isBuffer(req.body)) {
    try {
      const parsed = JSON.parse(req.body.toString("utf8"));
      return parsed && typeof parsed === "object"
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (typeof req.on !== "function") {
    return {};
  }

  return await new Promise<Record<string, unknown>>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const maxBytes = 2 * 1024 * 1024;

    req.on!("data", (chunk: unknown) => {
      const buf = Buffer.isBuffer(chunk)
        ? chunk
        : Buffer.from(String(chunk ?? ""), "utf8");
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        reject(new Error("Request payload exceeds 2 MB limit."));
        return;
      }
      chunks.push(buf);
    });
    req.on!("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8").trim();
        if (!text) {
          resolve({});
          return;
        }
        const parsed = JSON.parse(text);
        resolve(
          parsed && typeof parsed === "object"
            ? (parsed as Record<string, unknown>)
            : {}
        );
      } catch {
        reject(new Error("Invalid JSON request body."));
      }
    });
    req.on!("error", (err: unknown) => {
      reject(err instanceof Error ? err : new Error("Failed reading request body."));
    });
  });
}

function requirePost(req: ApiRequest, res: ApiResponse): boolean {
  const method = (req.method || "GET").toUpperCase();
  if (method === "OPTIONS") {
    res.setHeader?.("Allow", "POST, OPTIONS");
    res.status(204);
    if (res.end) {
      res.end();
    } else {
      res.json({});
    }
    return false;
  }
  if (method !== "POST") {
    res.setHeader?.("Allow", "POST, OPTIONS");
    res.status(405).json({ error: "Method not allowed. Use POST." });
    return false;
  }
  return true;
}

export function handleHealth(_req: ApiRequest, res: ApiResponse): void {
  res.status(200).json({ ok: true });
}

export async function handleTts(
  req: ApiRequest,
  res: ApiResponse
): Promise<void> {
  if (!requirePost(req, res)) return;

  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(400).json({
        error:
          "GEMINI_API_KEY is not configured. Add it in Vercel Environment Variables (or Settings > Secrets in AI Studio).",
      });
      return;
    }

    const body = await readJsonBody(req);
    const rawScript =
      typeof body.script === "string" ? body.script.trim() : "";
    const rawVoice =
      typeof body.voice === "string" ? body.voice.trim() : "Charon";
    const rawLanguage =
      typeof body.language === "string" ? body.language.trim() : "hi-IN";
    const rawModel =
      typeof body.model === "string"
        ? body.model.trim()
        : "gemini-3.8-flash-tts";
    const rawDirection =
      typeof body.direction === "string" ? body.direction.trim() : "";
    const enforcePhonetic = Boolean(body.enforcePhonetic);
    const customPronunciations = body.pronunciations;
    const targetSeconds =
      typeof body.targetSeconds === "number" &&
      Number.isFinite(body.targetSeconds) &&
      body.targetSeconds > 0
        ? Math.min(300, Math.round(body.targetSeconds))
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
    const language = ALLOWED_LANGUAGES.has(rawLanguage) ? rawLanguage : "hi-IN";
    const model = ALLOWED_TTS_MODELS.has(rawModel)
      ? rawModel
      : "gemini-3.8-flash-tts";

    let spokenText = rawScript;
    if (enforcePhonetic) {
      if (
        Array.isArray(customPronunciations) &&
        customPronunciations.length > 0
      ) {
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
            speech_config: [{ voice }],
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

    res.status(200).json({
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
}

export async function handleScript(
  req: ApiRequest,
  res: ApiResponse
): Promise<void> {
  if (!requirePost(req, res)) return;

  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(400).json({
        error:
          "GEMINI_API_KEY is not configured. Add it in Vercel Environment Variables (or Settings > Secrets in AI Studio).",
      });
      return;
    }

    const body = await readJsonBody(req);
    const mode = typeof body.mode === "string" ? body.mode : "generate";
    const tone =
      typeof body.tone === "string" ? body.tone : "warm, confident, energetic";
    const languageLabel =
      typeof body.languageLabel === "string" && body.languageLabel.trim()
        ? body.languageLabel.trim()
        : "Hindi (India)";
    const targetSeconds =
      typeof body.targetSeconds === "number" &&
      Number.isFinite(body.targetSeconds) &&
      body.targetSeconds >= 10
        ? Math.min(180, Math.round(body.targetSeconds))
        : 36;
    const currentScript =
      typeof body.currentScript === "string" ? body.currentScript.trim() : "";
    const focusNote =
      typeof body.focusNote === "string" ? body.focusNote.trim() : "";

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
    res.status(200).json(parsed);
  } catch (err) {
    const formatted = formatApiError(err);
    console.error(`[POST /api/script] HTTP ${formatted.status}: ${formatted.message}`);
    res.status(formatted.status).json({ error: formatted.message });
  }
}
