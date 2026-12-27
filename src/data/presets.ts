export type VoiceId = "Charon" | "Fenrir" | "Puck" | "Kore" | "Zephyr";

export type LanguageCode =
  | "hi-IN"
  | "en-IN"
  | "en-US"
  | "en-GB"
  | "bn-IN"
  | "ta-IN"
  | "te-IN"
  | "mr-IN"
  | "es-ES"
  | "fr-FR"
  | "auto";

export interface ScriptPreset {
  id: string;
  label: string;
  title: string;
  language: LanguageCode;
  targetSeconds: number | null;
  script: string;
  translation: string;
  direction: string;
  pronunciations?: PronunciationEntry[];
}

export interface VoiceOption {
  id: VoiceId;
  name: string;
  gender: "Male" | "Female";
  character: string;
  bestFor: string;
}

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
}

export interface DeliveryPreset {
  id: string;
  label: string;
  direction: string;
}

export interface PronunciationEntry {
  id: string;
  term: string;
  speakAs: string;
}

export interface DurationOption {
  value: number | null;
  label: string;
}

export const DEFAULT_TARGET_SECONDS = 36;

export const DURATION_OPTIONS: DurationOption[] = [
  { value: 15, label: "15s" },
  { value: 30, label: "30s" },
  { value: 36, label: "36s" },
  { value: 60, label: "60s" },
  { value: null, label: "Open" },
];

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: "hi-IN", label: "Hindi (India)", nativeLabel: "हिन्दी" },
  { code: "en-IN", label: "English (India)", nativeLabel: "English · IN" },
  { code: "en-US", label: "English (US)", nativeLabel: "English · US" },
  { code: "en-GB", label: "English (UK)", nativeLabel: "English · UK" },
  { code: "bn-IN", label: "Bengali (India)", nativeLabel: "বাংলা" },
  { code: "mr-IN", label: "Marathi (India)", nativeLabel: "मराठी" },
  { code: "ta-IN", label: "Tamil (India)", nativeLabel: "தமிழ்" },
  { code: "te-IN", label: "Telugu (India)", nativeLabel: "తెలుగు" },
  { code: "es-ES", label: "Spanish", nativeLabel: "Español" },
  { code: "fr-FR", label: "French", nativeLabel: "Français" },
  { code: "auto", label: "Auto-detect", nativeLabel: "Match script" },
];

export const VOICE_OPTIONS: VoiceOption[] = [
  {
    id: "Charon",
    name: "Arjun",
    gender: "Male",
    character: "Warm, deep, confident lead narrator",
    bestFor: "Brand ads & documentaries",
  },
  {
    id: "Fenrir",
    name: "Rohan",
    gender: "Male",
    character: "Energetic, bold broadcast voice",
    bestFor: "Product launches & promos",
  },
  {
    id: "Puck",
    name: "Kabir",
    gender: "Male",
    character: "Friendly, modern conversational read",
    bestFor: "Social reels & hooks",
  },
  {
    id: "Kore",
    name: "Ananya",
    gender: "Female",
    character: "Clear, poised, articulate storyteller",
    bestFor: "Explainers & audiobooks",
  },
  {
    id: "Zephyr",
    name: "Meera",
    gender: "Female",
    character: "Bright, expressive, welcoming tone",
    bestFor: "App intros & tutorials",
  },
];

export const DELIVERY_PRESETS: DeliveryPreset[] = [
  {
    id: "commercial-ad",
    label: "Commercial Ad",
    direction:
      "Warm, confident, and energetic voiceover artist performing a premium mobile app advertisement. Open with a curiosity-driven hook, maintain natural emotional expression and a crisp conversational pace, articulate brand names clearly, and close with a strong call to action.",
  },
  {
    id: "calm-explainer",
    label: "Calm Explainer",
    direction:
      "Clear, measured, and approachable narrator delivering a helpful explainer script. Keep pauses balanced between ideas, maintain steady warmth, and enunciate every key term effortlessly.",
  },
  {
    id: "energetic-promo",
    label: "Energetic Promo",
    direction:
      "Upbeat, punchy, modern voiceover talent with bright momentum. Grab attention immediately on the first phrase, keep rhythm brisk without rushing, and land the final sentence with confidence.",
  },
  {
    id: "warm-narration",
    label: "Warm Story",
    direction:
      "Heartfelt, calm, and intimate storyteller with authentic emotional depth. Speak unhurriedly so every line breathes naturally and resonates with the listener.",
  },
];

export const DEFAULT_PRONUNCIATIONS: PronunciationEntry[] = [
  { id: "p-kokborok", term: "Kokborok", speakAs: "कोकबोरोक" },
  { id: "p-kok-dict", term: "Kok Dictionary", speakAs: "कोक डिक्शनरी" },
];

export const SCRIPT_PRESETS: ScriptPreset[] = [
  {
    id: "hindi-app-ad",
    label: "Hindi App Ad",
    title: "Kok Dictionary — 36s Spot",
    language: "hi-IN",
    targetSeconds: 36,
    script: `क्या आपने कभी सोचा है… त्रिपुरा की खूबसूरत भाषा Kokborok का सही मतलब, सिर्फ एक सेकंड में मिल जाए तो कैसा हो?

चाहे आप शब्द सीख रहे हों, अपनों से जुड़ रहे हों, या अपनी जड़ों को और करीब से महसूस करना चाहते हों… अब इंतज़ार ख़त्म।

मिलिए Kok Dictionary से! एक तेज़, आसान और भरोसेमंद ऐप, जो हर Kokborok शब्द को आपके लिए साफ़ और सरल बनाता है।

अपनी भाषा पर गर्व कीजिए। आज ही Kok Dictionary डाउनलोड कीजिए!`,
    translation:
      "Have you ever wondered what it would feel like to find the exact meaning of Tripura's beautiful language, Kokborok, in just one second? Whether you are learning new words, connecting with loved ones, or wanting to feel closer to your roots—the wait is over. Meet Kok Dictionary! A fast, simple, and reliable app that makes every Kokborok word clear and effortless. Take pride in your language. Download Kok Dictionary today!",
    direction:
      "Warm, confident, and energetic Indian Hindi male voiceover artist performing a premium mobile application advertisement. Start with a curiosity-driven hook, maintain natural emotional expression and a crisp conversational pace, articulate Kokborok (कोकबोरोक) and Kok Dictionary (कोक डिक्शनरी) very clearly, end with a powerful call to action, and finish smoothly within 36 seconds.",
    pronunciations: DEFAULT_PRONUNCIATIONS,
  },
  {
    id: "product-launch",
    label: "Product Launch",
    title: "Modern App Launch — 30s",
    language: "en-US",
    targetSeconds: 30,
    script: `What if learning a new word took less time than unlocking your phone?

Built for curiosity and crafted for clarity, our newest mobile experience puts instant answers, clean pronunciation, and everyday phrases right in your pocket.

No clutter. No guesswork. Just fast, effortless discovery whenever inspiration strikes.

Ready to hear the difference? Download the app today and make every word count.`,
    translation: "",
    direction: DELIVERY_PRESETS[0].direction,
    pronunciations: [],
  },
  {
    id: "explainer",
    label: "Explainer",
    title: "How It Works — 60s Guide",
    language: "en-IN",
    targetSeconds: 60,
    script: `Great audio turns a good script into a story people actually remember.

Start with a clear opening question that makes your listener lean in. Keep your sentences short, natural, and easy to breathe between.

Next, explain the single problem you solve and show how quickly things get better once someone tries it. Avoid stuffing too many numbers or technical words into one line.

Finally, guide your listener with one simple next step. Write naturally, choose the voice that matches your brand, adjust the pronunciation of tricky terms, and generate a crisp studio-ready WAV track in seconds.

Your words are ready. Let's bring them to life.`,
    translation: "",
    direction: DELIVERY_PRESETS[1].direction,
    pronunciations: [],
  },
  {
    id: "blank",
    label: "Blank Script",
    title: "Untitled Script",
    language: "auto",
    targetSeconds: null,
    script: "",
    translation: "",
    direction: DELIVERY_PRESETS[0].direction,
    pronunciations: [],
  },
];

export const BEAT_CUES = [
  {
    id: "hook",
    window: "Opening 20%",
    stage: "Attention Hook",
    note: "Open with a vivid question or sharp contrast that stops scrolling.",
  },
  {
    id: "bridge",
    window: "20% – 45%",
    stage: "Relatable Context",
    note: "Connect with everyday emotion so the message feels human, not scripted.",
  },
  {
    id: "reveal",
    window: "45% – 80%",
    stage: "Clear Value",
    note: "Slow slightly for product names; focus on one memorable benefit.",
  },
  {
    id: "cta",
    window: "Final 20%",
    stage: "Confident Close",
    note: "Deliver the call to action clearly with a warm, decisive finish.",
  },
];

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned
    .split(/[\s।,?!…—–-]+/)
    .filter((token) => token.length > 0).length;
}

/**
 * Natural spoken narration averages ~2.35–2.5 words/sec including breathing pauses.
 */
export function estimateDurationSeconds(text: string): number {
  const words = countWords(text);
  if (words === 0) return 0;
  const punctuationPauses = (text.match(/[।.?!…—\n]/g) || []).length * 0.28;
  const estimated = words / 2.45 + punctuationPauses;
  return Number(Math.max(1, estimated).toFixed(1));
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}
