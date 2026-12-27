import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Mic2, X } from "lucide-react";
import {
  BEAT_CUES,
  DEFAULT_PRONUNCIATIONS,
  LANGUAGE_OPTIONS,
  SCRIPT_PRESETS,
  VOICE_OPTIONS,
  type LanguageCode,
  type PronunciationEntry,
  type VoiceId,
} from "./data/presets";
import { WaveformPlayer, type AudioTake } from "./components/WaveformPlayer";
import { ScriptEditorPanel } from "./components/ScriptEditorPanel";
import { VoiceControlPanel } from "./components/VoiceControlPanel";
import { TakesHistory } from "./components/TakesHistory";

const STUDIO_BOOTH_IMAGE = "/src/assets/images/voice_studio_booth_1798359595674.jpg";
const APP_ICON_IMAGE = "/src/assets/images/kok_dictionary_icon_1798359596857.jpg";

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || "audio/wav" });
  return URL.createObjectURL(blob);
}

function formatNowTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function App() {
  const initialPreset = SCRIPT_PRESETS[0];

  const [activePresetId, setActivePresetId] = useState<string | null>(
    initialPreset.id
  );
  const [scriptTitle, setScriptTitle] = useState(initialPreset.title);
  const [script, setScript] = useState(initialPreset.script);
  const [translation, setTranslation] = useState(initialPreset.translation);
  const [direction, setDirection] = useState(initialPreset.direction);
  const [targetSeconds, setTargetSeconds] = useState<number | null>(
    initialPreset.targetSeconds
  );
  const [language, setLanguage] = useState<LanguageCode>(initialPreset.language);
  const [pronunciations, setPronunciations] = useState<PronunciationEntry[]>(
    initialPreset.pronunciations ?? DEFAULT_PRONUNCIATIONS
  );

  const [voiceId, setVoiceId] = useState<VoiceId>("Charon");
  const [model, setModel] = useState<
    "gemini-3.8-flash-tts" | "gemini-3.8-flash-lite-tts"
  >("gemini-3.8-flash-tts");
  const [enforcePhonetic, setEnforcePhonetic] = useState(true);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [takes, setTakes] = useState<AudioTake[]>([]);
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);

  const [boothImgFailed, setBoothImgFailed] = useState(false);
  const [iconImgFailed, setIconImgFailed] = useState(false);

  const takeCounterRef = useRef(0);
  const activeUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      activeUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const activeTake = takes.find((t) => t.id === activeTakeId) ?? null;

  const handleSelectPreset = (presetId: string) => {
    const found = SCRIPT_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(found.id);
    setScriptTitle(found.title);
    setScript(found.script);
    setTranslation(found.translation);
    setDirection(found.direction);
    setLanguage(found.language);
    setTargetSeconds(found.targetSeconds);
    if (found.pronunciations) {
      setPronunciations(found.pronunciations);
    }
    setErrorMsg(null);
  };

  const handleScriptChange = (nextScript: string) => {
    setScript(nextScript);
    if (activePresetId) {
      const preset = SCRIPT_PRESETS.find((p) => p.id === activePresetId);
      if (preset && preset.script !== nextScript) {
        setActivePresetId(null);
      }
    }
  };

  const handleAddPronunciation = (term: string, speakAs: string) => {
    setPronunciations((prev) => [
      ...prev,
      { id: `p-${Date.now()}-${prev.length}`, term, speakAs },
    ]);
    setEnforcePhonetic(true);
  };

  const handleRemovePronunciation = (id: string) => {
    setPronunciations((prev) => prev.filter((item) => item.id !== id));
  };

  const handleRewriteScript = async (
    mode: "tighten" | "polish" | "generate",
    focusNote?: string
  ) => {
    setErrorMsg(null);
    setIsRewriting(true);
    const languageLabel =
      LANGUAGE_OPTIONS.find((l) => l.code === language)?.label ?? "Hindi (India)";

    try {
      const res = await fetch("/api/script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          tone: "warm, confident, and engaging natural voiceover read",
          languageLabel:
            language === "auto" ? "English (or match the script's language)" : languageLabel,
          targetSeconds: targetSeconds ?? 36,
          currentScript: script,
          focusNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not update script.");
      }

      if (data.script) {
        setScript(data.script);
        setActivePresetId(null);
      }
      if (data.title) setScriptTitle(data.title);
      if (typeof data.translation === "string") setTranslation(data.translation);
      if (data.directionNote) {
        setDirection(
          targetSeconds
            ? `${data.directionNote} Finish smoothly within ${targetSeconds} seconds.`
            : data.directionNote
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update the script."
      );
    } finally {
      setIsRewriting(false);
    }
  };

  const handleGenerateVoiceover = useCallback(async () => {
    const trimmed = script.trim();
    if (!trimmed) {
      setErrorMsg("Enter or paste a script before generating audio.");
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);

    const stageEl = document.getElementById("master-stage");
    if (stageEl && window.scrollY > 360) {
      stageEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    const languageLabel =
      LANGUAGE_OPTIONS.find((l) => l.code === language)?.label ?? "Auto";

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          script: trimmed,
          voice: voiceId,
          language,
          model,
          direction,
          enforcePhonetic,
          pronunciations: pronunciations.map(({ term, speakAs }) => ({
            term,
            speakAs,
          })),
          targetSeconds,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to generate voiceover audio.");
      }

      const audioUrl = base64ToBlobUrl(data.audioBase64, data.mimeType);
      activeUrlsRef.current.push(audioUrl);

      takeCounterRef.current += 1;
      const selectedVoice =
        VOICE_OPTIONS.find((v) => v.id === voiceId)?.name ?? voiceId;

      const newTake: AudioTake = {
        id: `take-${Date.now()}-${takeCounterRef.current}`,
        label: `Take ${String(takeCounterRef.current).padStart(2, "0")} — ${scriptTitle || "Untitled"}`,
        voiceName: selectedVoice,
        voiceId,
        languageLabel,
        modelLabel:
          model === "gemini-3.8-flash-tts"
            ? "Expressive Ad Voice"
            : "Fast Standard Voice",
        durationSec: typeof data.durationSec === "number" ? data.durationSec : 0,
        targetSeconds,
        byteSize: typeof data.byteSize === "number" ? data.byteSize : 0,
        audioUrl,
        createdAt: formatNowTime(),
        scriptPreview: trimmed.slice(0, 96),
      };

      setTakes((prev) => [newTake, ...prev]);
      setActiveTakeId(newTake.id);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Something went wrong while generating audio."
      );
    } finally {
      setIsGenerating(false);
    }
  }, [
    script,
    voiceId,
    language,
    model,
    direction,
    enforcePhonetic,
    pronunciations,
    targetSeconds,
    scriptTitle,
  ]);

  const handleDeleteTake = (takeId: string) => {
    setTakes((prev) => {
      const target = prev.find((t) => t.id === takeId);
      if (target) {
        URL.revokeObjectURL(target.audioUrl);
        activeUrlsRef.current = activeUrlsRef.current.filter(
          (u) => u !== target.audioUrl
        );
      }
      const next = prev.filter((t) => t.id !== takeId);
      if (activeTakeId === takeId) {
        setActiveTakeId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-[#111214] text-[#F4F5F7] flex flex-col">
      {/* Top Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-30 bg-[#111214]/92 backdrop-blur-md border-b border-[#232730]">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-semibold tracking-tight text-[#F4F5F7] whitespace-nowrap shrink-0"
          >
            Kok Dictionary Voice Studio
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm text-[#9CA3AF]"
          >
            <a
              href="#master-stage"
              className="hover:text-[#F4F5F7] transition-colors whitespace-nowrap shrink-0"
            >
              Master Deck
            </a>
            <a
              href="#script-studio"
              className="hover:text-[#F4F5F7] transition-colors whitespace-nowrap shrink-0"
            >
              Script
            </a>
            <a
              href="#pacing-guide"
              className="hover:text-[#F4F5F7] transition-colors whitespace-nowrap shrink-0"
            >
              Pacing Guide
            </a>
            <a
              href="#takes-history"
              className="hover:text-[#F4F5F7] transition-colors whitespace-nowrap shrink-0"
            >
              Takes
            </a>
          </nav>

          <button
            type="button"
            onClick={handleGenerateVoiceover}
            disabled={isGenerating || !script.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 text-[#111214] text-xs font-semibold hover:bg-amber-400 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Mic2 className="w-3.5 h-3.5" />
            <span>{isGenerating ? "Generating…" : "Generate Voiceover"}</span>
          </button>
        </div>
      </header>

      <main
        id="top"
        className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-8 space-y-8"
      >
        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 flex items-start justify-between gap-4 text-sm text-red-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Dismiss error"
              className="text-red-300 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Balanced Studio Hero Banner */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center py-2 lg:pr-6">
            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#181A1F] border border-[#2B2F38] shrink-0 flex items-center justify-center">
                {!iconImgFailed ? (
                  <img
                    src={APP_ICON_IMAGE}
                    alt="Kok Dictionary Voice Studio icon"
                    referrerPolicy="no-referrer"
                    onError={() => setIconImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Mic2 className="w-5 h-5 text-amber-400" />
                )}
              </div>
              <div className="text-xs text-[#9CA3AF]">
                <span>Script to Voiceover</span>
                <span aria-hidden="true" className="mx-2">
                  ·
                </span>
                <span>Studio-Quality WAV Export</span>
              </div>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold tracking-tight leading-[1.12] text-[#F4F5F7] headline-balance max-w-2xl">
              Turn any script into a studio voiceover.
            </h1>

            <p className="text-[15px] leading-relaxed text-[#A3ABB8] mt-4 max-w-xl">
              Paste your narration, import a text file, or draft copy from a short
              brief. Choose from expressive male and female voices across Hindi,
              English, and regional languages, tune pronunciations, and download
              clean 24 kHz WAV masters.
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#9CA3AF] mt-6">
              <span>5 male & female voices</span>
              <span aria-hidden="true">·</span>
              <span>10+ languages</span>
              <span aria-hidden="true">·</span>
              <span>Custom pronunciation rules</span>
              <span aria-hidden="true">·</span>
              <span>24 kHz WAV</span>
            </div>
          </div>

          <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-[#2B2F38] bg-[#181A1F] min-h-[220px] lg:min-h-[250px]">
            {!boothImgFailed ? (
              <img
                src={STUDIO_BOOTH_IMAGE}
                alt="Broadcast voiceover recording booth with condenser microphone"
                referrerPolicy="no-referrer"
                onError={() => setBoothImgFailed(true)}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#1C1F26] to-[#121418] flex items-center justify-center">
                <Mic2 className="w-10 h-10 text-amber-500/60" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#111214]/90 via-[#111214]/25 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[#F4F5F7]">
                  Ready to Record
                </div>
                <div className="text-xs text-[#D1D5DB] mt-0.5">
                  Ads, explainers, reels & narration
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums text-amber-300 shrink-0">
                {targetSeconds ? `00:${String(targetSeconds).padStart(2, "0")}.0` : "OPEN"}
              </span>
            </div>
          </div>
        </section>

        {/* Master Playback Deck */}
        <WaveformPlayer
          take={activeTake}
          activeTargetSeconds={targetSeconds}
          isGenerating={isGenerating}
          onGenerateClick={handleGenerateVoiceover}
        />

        {/* Balanced 2-Column Studio Workspace */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7">
            <ScriptEditorPanel
              script={script}
              title={scriptTitle}
              translation={translation}
              targetSeconds={targetSeconds}
              activePresetId={activePresetId}
              isRewriting={isRewriting}
              onTitleChange={setScriptTitle}
              onSelectPreset={handleSelectPreset}
              onTargetSecondsChange={setTargetSeconds}
              onScriptChange={handleScriptChange}
              onRewriteScript={handleRewriteScript}
            />
          </div>
          <div className="lg:col-span-5">
            <VoiceControlPanel
              voiceId={voiceId}
              language={language}
              model={model}
              direction={direction}
              enforcePhonetic={enforcePhonetic}
              pronunciations={pronunciations}
              isGenerating={isGenerating}
              canGenerate={Boolean(script.trim())}
              onVoiceChange={setVoiceId}
              onLanguageChange={setLanguage}
              onModelChange={setModel}
              onDirectionChange={setDirection}
              onPhoneticToggle={() => setEnforcePhonetic((prev) => !prev)}
              onAddPronunciation={handleAddPronunciation}
              onRemovePronunciation={handleRemovePronunciation}
              onGenerate={handleGenerateVoiceover}
            />
          </div>
        </section>

        {/* Narration Pacing Guide */}
        <section
          id="pacing-guide"
          className="pt-2 border-t border-[#232730] space-y-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="text-base font-semibold text-[#F4F5F7] font-display">
              Narration Structure Guide
            </h2>
            <span className="text-xs text-[#9CA3AF]">
              Works for 15s reels, 30–36s ads, and 60s explainers
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {BEAT_CUES.map((beat) => (
              <div
                key={beat.id}
                className="pt-3 border-t border-[#2B2F38] flex flex-col"
              >
                <span className="font-mono tabular-nums text-xs text-amber-400">
                  {beat.window}
                </span>
                <h3 className="text-sm font-medium text-[#F4F5F7] mt-1.5">
                  {beat.stage}
                </h3>
                <p className="text-xs leading-relaxed text-[#9CA3AF] mt-1.5">
                  {beat.note}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Saved Takes Comparison Table */}
        <TakesHistory
          takes={takes}
          activeTakeId={activeTakeId}
          onSelectTake={(take) => {
            setActiveTakeId(take.id);
            const stage = document.getElementById("master-stage");
            if (stage) {
              stage.scrollIntoView({ behavior: "smooth", block: "center" });
            }
          }}
          onDeleteTake={handleDeleteTake}
          onGenerateFirst={handleGenerateVoiceover}
        />
      </main>

      <footer className="border-t border-[#232730] mt-6">
        <div className="max-w-[1280px] mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#6B7280]">
          <span>Kok Dictionary Voice Studio</span>
          <span>
            Audio stays in your browser session · Download WAV to save permanently
          </span>
        </div>
      </footer>
    </div>
  );
}
