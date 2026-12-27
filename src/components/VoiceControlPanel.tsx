import React, { useState } from "react";
import { Check, Mic2, Plus, X } from "lucide-react";
import {
  DELIVERY_PRESETS,
  LANGUAGE_OPTIONS,
  VOICE_OPTIONS,
  type LanguageCode,
  type PronunciationEntry,
  type VoiceId,
} from "../data/presets";

interface VoiceControlPanelProps {
  voiceId: VoiceId;
  language: LanguageCode;
  model: "gemini-3.8-flash-tts" | "gemini-3.8-flash-lite-tts";
  direction: string;
  enforcePhonetic: boolean;
  pronunciations: PronunciationEntry[];
  isGenerating: boolean;
  canGenerate: boolean;
  onVoiceChange: (voice: VoiceId) => void;
  onLanguageChange: (language: LanguageCode) => void;
  onModelChange: (model: "gemini-3.8-flash-tts" | "gemini-3.8-flash-lite-tts") => void;
  onDirectionChange: (direction: string) => void;
  onPhoneticToggle: () => void;
  onAddPronunciation: (term: string, speakAs: string) => void;
  onRemovePronunciation: (id: string) => void;
  onGenerate: () => void;
}

export function VoiceControlPanel({
  voiceId,
  language,
  model,
  direction,
  enforcePhonetic,
  pronunciations,
  isGenerating,
  canGenerate,
  onVoiceChange,
  onLanguageChange,
  onModelChange,
  onDirectionChange,
  onPhoneticToggle,
  onAddPronunciation,
  onRemovePronunciation,
  onGenerate,
}: VoiceControlPanelProps) {
  const [genderFilter, setGenderFilter] = useState<"All" | "Male" | "Female">(
    "All"
  );
  const [newTerm, setNewTerm] = useState("");
  const [newSpeakAs, setNewSpeakAs] = useState("");
  const [showGlossaryEditor, setShowGlossaryEditor] = useState(false);

  const filteredVoices =
    genderFilter === "All"
      ? VOICE_OPTIONS
      : VOICE_OPTIONS.filter((v) => v.gender === genderFilter);

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    const term = newTerm.trim();
    const speakAs = newSpeakAs.trim();
    if (!term || !speakAs) return;
    onAddPronunciation(term, speakAs);
    setNewTerm("");
    setNewSpeakAs("");
  };

  return (
    <div
      id="voice-direction"
      className="rounded-xl bg-[#181A1F] border border-[#2B2F38] p-6 flex flex-col h-full"
    >
      <div className="mb-5">
        <h2 className="text-base font-semibold text-[#F4F5F7] font-display">
          02. Voice & Direction
        </h2>
        <p className="text-xs text-[#9CA3AF] mt-1">
          Pick language, voice talent, tone, and custom pronunciation rules.
        </p>
      </div>

      {/* Language selector */}
      <div className="mb-5">
        <label
          htmlFor="voice-language-select"
          className="text-xs font-medium text-[#B4BBC6] block mb-2"
        >
          Narration language
        </label>
        <select
          id="voice-language-select"
          value={language}
          onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
          className="w-full rounded-lg bg-[#121418] border border-[#232730] px-3 py-2.5 text-sm text-[#F4F5F7] focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 cursor-pointer"
        >
          {LANGUAGE_OPTIONS.map((lang) => (
            <option key={lang.code} value={lang.code} className="bg-[#181A1F]">
              {lang.label} — {lang.nativeLabel}
            </option>
          ))}
        </select>
      </div>

      {/* Voice artist selector with subtle gender filter */}
      <div className="space-y-2 mb-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#B4BBC6]">
            Voice talent
          </span>
          <div
            role="group"
            aria-label="Filter voices"
            className="flex items-center gap-0.5 p-0.5 rounded-md bg-[#121418] border border-[#232730]"
          >
            {(["All", "Male", "Female"] as const).map((tab) => {
              const active = genderFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setGenderFilter(tab)}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-[#262A33] text-[#F4F5F7]"
                      : "text-[#9CA3AF] hover:text-[#F4F5F7]"
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-[#232730] rounded-lg bg-[#121418] border border-[#232730] overflow-hidden max-h-[212px] overflow-y-auto">
          {filteredVoices.map((option) => {
            const active = voiceId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onVoiceChange(option.id)}
                className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                  active
                    ? "bg-amber-500/10 text-[#F4F5F7]"
                    : "hover:bg-[#191C22] text-[#D1D5DB]"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-medium truncate">
                    <span>{option.name}</span>
                    <span className="text-[11px] font-normal text-[#9CA3AF]">
                      {option.gender}
                    </span>
                  </div>
                  <div className="text-xs text-[#9CA3AF] mt-0.5 truncate">
                    {option.character}
                  </div>
                </div>
                <span
                  className={`text-xs font-medium shrink-0 ${
                    active ? "text-amber-400" : "text-transparent"
                  }`}
                  aria-hidden={!active}
                >
                  Selected
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Delivery mode */}
      <div className="mb-5">
        <span className="text-xs font-medium text-[#B4BBC6] block mb-2">
          Voice profile
        </span>
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#121418] border border-[#232730]">
          <button
            type="button"
            onClick={() => onModelChange("gemini-3.8-flash-tts")}
            className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap truncate ${
              model === "gemini-3.8-flash-tts"
                ? "bg-[#262A33] text-[#F4F5F7]"
                : "text-[#9CA3AF] hover:text-[#F4F5F7]"
            }`}
          >
            Expressive Ad Voice
          </button>
          <button
            type="button"
            onClick={() => onModelChange("gemini-3.8-flash-lite-tts")}
            className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap truncate ${
              model === "gemini-3.8-flash-lite-tts"
                ? "bg-[#262A33] text-[#F4F5F7]"
                : "text-[#9CA3AF] hover:text-[#F4F5F7]"
            }`}
          >
            Fast Standard Voice
          </button>
        </div>
      </div>

      {/* Style direction prompt */}
      <div className="flex-1 flex flex-col mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <label
            htmlFor="voice-direction-input"
            className="text-xs font-medium text-[#B4BBC6]"
          >
            Performance direction
          </label>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {DELIVERY_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onDirectionChange(preset.direction)}
                className="text-[#9CA3AF] hover:text-amber-400 transition-colors cursor-pointer whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
        <textarea
          id="voice-direction-input"
          value={direction}
          onChange={(e) => onDirectionChange(e.target.value)}
          rows={3}
          className="w-full flex-1 min-h-[84px] rounded-lg bg-[#121418] border border-[#232730] p-3 text-xs leading-relaxed text-[#E5E7EB] placeholder-[#6B7280] focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 resize-y"
        />
      </div>

      {/* Custom pronunciation overrides */}
      <div className="border-t border-b border-[#232730] py-3 mb-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onPhoneticToggle}
            role="switch"
            aria-checked={enforcePhonetic}
            className="flex items-center gap-2.5 text-left cursor-pointer group flex-1 min-w-0"
          >
            <span
              className={`w-4 h-4 rounded flex items-center justify-center shrink-0 transition-colors ${
                enforcePhonetic
                  ? "bg-amber-500 text-[#111214]"
                  : "bg-[#121418] border border-[#3A404D] text-transparent"
              }`}
            >
              <Check className="w-3 h-3 stroke-[2.75]" />
            </span>
            <span className="text-xs font-medium text-[#F4F5F7] group-hover:text-amber-300 transition-colors truncate">
              Pronunciation rules ({pronunciations.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowGlossaryEditor((prev) => !prev)}
            className="text-xs text-[#9CA3AF] hover:text-[#F4F5F7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {showGlossaryEditor ? "Done" : "Edit"}
          </button>
        </div>

        {showGlossaryEditor && (
          <div className="mt-3 space-y-2.5">
            {pronunciations.length > 0 && (
              <div className="space-y-1.5 max-h-28 overflow-y-auto">
                {pronunciations.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 text-xs text-[#D1D5DB] bg-[#121418] rounded-md px-2.5 py-1.5"
                  >
                    <div className="truncate">
                      <span className="text-[#F4F5F7] font-medium">
                        {entry.term}
                      </span>
                      <span aria-hidden="true" className="mx-2 text-[#6B7280]">
                        →
                      </span>
                      <span
                        className="text-amber-300"
                        style={{ fontFamily: "var(--font-devanagari)" }}
                      >
                        {entry.speakAs}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemovePronunciation(entry.id)}
                      aria-label={`Remove ${entry.term}`}
                      className="text-[#6B7280] hover:text-red-400 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddRule} className="flex items-center gap-1.5">
              <input
                type="text"
                value={newTerm}
                onChange={(e) => setNewTerm(e.target.value)}
                placeholder="Word"
                className="w-1/2 rounded-md bg-[#121418] border border-[#232730] px-2.5 py-1.5 text-xs text-[#F4F5F7] placeholder-[#6B7280] focus:outline-none focus:border-amber-500/70"
              />
              <input
                type="text"
                value={newSpeakAs}
                onChange={(e) => setNewSpeakAs(e.target.value)}
                placeholder="Speak as"
                className="w-1/2 rounded-md bg-[#121418] border border-[#232730] px-2.5 py-1.5 text-xs text-[#F4F5F7] placeholder-[#6B7280] focus:outline-none focus:border-amber-500/70"
              />
              <button
                type="submit"
                disabled={!newTerm.trim() || !newSpeakAs.trim()}
                aria-label="Add pronunciation rule"
                className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#22252C] border border-[#2F3440] text-[#F4F5F7] hover:bg-[#2A2E37] disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Primary synthesize CTA */}
      <button
        type="button"
        onClick={onGenerate}
        disabled={isGenerating || !canGenerate}
        className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-lg bg-amber-500 text-[#111214] font-semibold text-sm hover:bg-amber-400 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#181A1F]"
      >
        <Mic2 className="w-4 h-4" />
        <span>
          {isGenerating ? "Generating Voiceover…" : "Generate Voiceover"}
        </span>
      </button>
    </div>
  );
}
