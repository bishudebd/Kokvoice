import React, { useRef, useState } from "react";
import {
  Check,
  Copy,
  Languages,
  RefreshCw,
  Scissors,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  DURATION_OPTIONS,
  SCRIPT_PRESETS,
  countWords,
  estimateDurationSeconds,
} from "../data/presets";

interface ScriptEditorPanelProps {
  script: string;
  title: string;
  translation: string;
  targetSeconds: number | null;
  activePresetId: string | null;
  isRewriting: boolean;
  onTitleChange: (nextTitle: string) => void;
  onSelectPreset: (presetId: string) => void;
  onTargetSecondsChange: (seconds: number | null) => void;
  onScriptChange: (nextScript: string) => void;
  onRewriteScript: (
    mode: "tighten" | "polish" | "generate",
    focusNote?: string
  ) => void;
}

const MAX_SCRIPT_CHARS = 5000;

export function ScriptEditorPanel({
  script,
  title,
  translation,
  targetSeconds,
  activePresetId,
  isRewriting,
  onTitleChange,
  onSelectPreset,
  onTargetSecondsChange,
  onScriptChange,
  onRewriteScript,
}: ScriptEditorPanelProps) {
  const [showTranslation, setShowTranslation] = useState(false);
  const [showBriefInput, setShowBriefInput] = useState(false);
  const [briefNote, setBriefNote] = useState("");
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const words = countWords(script);
  const chars = script.length;
  const estimatedSec = estimateDurationSeconds(script);
  const pct =
    targetSeconds && targetSeconds > 0
      ? Math.min(100, Math.round((estimatedSec / targetSeconds) * 100))
      : 0;

  const timingStatus =
    estimatedSec === 0
      ? {
          label: "Paste or write your script",
          color: "text-[#9CA3AF]",
          bar: "bg-[#3A404D]",
        }
      : targetSeconds === null
        ? {
            label: "Open length",
            color: "text-[#9CA3AF]",
            bar: "bg-amber-500/70",
          }
        : estimatedSec <= targetSeconds - 1.5
          ? {
              label: `On target for ${targetSeconds}s`,
              color: "text-emerald-400",
              bar: "bg-emerald-500",
            }
          : estimatedSec <= targetSeconds
            ? {
                label: `Close to ${targetSeconds}s limit`,
                color: "text-amber-400",
                bar: "bg-amber-500",
              }
            : {
                label: `Over ${targetSeconds}s target`,
                color: "text-red-400",
                bar: "bg-red-500",
              };

  const handleCopy = async () => {
    if (!script.trim()) return;
    try {
      await navigator.clipboard.writeText(script);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      if (content) {
        onScriptChange(content.slice(0, MAX_SCRIPT_CHARS));
        const cleanName = file.name.replace(/\.(txt|md)$/i, "").trim();
        if (cleanName) {
          onTitleChange(cleanName);
        }
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  const handleGenerateFromBrief = (e: React.FormEvent) => {
    e.preventDefault();
    onRewriteScript("generate", briefNote.trim());
  };

  return (
    <div
      id="script-studio"
      className="rounded-xl bg-[#181A1F] border border-[#2B2F38] p-6 flex flex-col h-full"
    >
      {/* Hidden file input for script import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,text/plain,text/markdown"
        onChange={handleFileImport}
        className="hidden"
      />

      {/* Header with editable script title & templates */}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-[#F4F5F7] font-display whitespace-nowrap">
              01. Script Editor
            </h2>
          </div>
          <label htmlFor="script-title-input" className="sr-only">
            Script title
          </label>
          <input
            id="script-title-input"
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Untitled script"
            className="mt-1 w-full max-w-xs bg-transparent text-xs text-[#B4BBC6] placeholder-[#6B7280] border-b border-transparent hover:border-[#2F3440] focus:border-amber-500/70 focus:outline-none py-0.5"
          />
        </div>

        {/* Template selector */}
        <div
          role="tablist"
          aria-label="Script templates"
          className="flex items-center gap-1 p-1 rounded-lg bg-[#121418] border border-[#232730] overflow-x-auto max-w-full"
        >
          {SCRIPT_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onSelectPreset(preset.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-[#262A33] text-[#F4F5F7]"
                    : "text-[#9CA3AF] hover:text-[#F4F5F7]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Utility toolbar: Target duration + import/copy */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#9CA3AF] whitespace-nowrap">
            Target length
          </span>
          <div
            role="group"
            aria-label="Target duration"
            className="flex items-center gap-0.5 p-0.5 rounded-md bg-[#121418] border border-[#232730]"
          >
            {DURATION_OPTIONS.map((opt) => {
              const active = targetSeconds === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => onTargetSecondsChange(opt.value)}
                  className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-[#262A33] text-amber-300"
                      : "text-[#9CA3AF] hover:text-[#F4F5F7]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#9CA3AF] hover:text-[#F4F5F7] hover:bg-[#22252C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import .txt</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!script.trim()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#9CA3AF] hover:text-[#F4F5F7] hover:bg-[#22252C] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Script textarea */}
      <div className="flex-1 flex flex-col min-h-[260px]">
        <label htmlFor="script-editor-input" className="sr-only">
          Voiceover narration script
        </label>
        <textarea
          id="script-editor-input"
          value={script}
          maxLength={MAX_SCRIPT_CHARS}
          onChange={(e) => onScriptChange(e.target.value)}
          placeholder="Paste or type your script here — any language, any style. Or click Write Script below to draft from a short prompt…"
          spellCheck={false}
          className="w-full flex-1 min-h-[250px] rounded-lg bg-[#121418] border border-[#232730] p-4 text-[16px] leading-[1.75] text-[#F4F5F7] placeholder-[#6B7280] focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 resize-y"
          style={{ fontFamily: "var(--font-devanagari)" }}
        />

        {/* Pacing bar & metrics */}
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
            <div className="flex items-center gap-2 text-[#9CA3AF] tabular-nums font-mono">
              <span>{words} words</span>
              <span aria-hidden="true">·</span>
              <span>
                {chars.toLocaleString()} / {MAX_SCRIPT_CHARS.toLocaleString()} chars
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Est. {estimatedSec.toFixed(1)}s
                {targetSeconds ? ` / ${targetSeconds}.0s` : ""}
              </span>
            </div>
            <span className={`font-medium ${timingStatus.color}`}>
              {timingStatus.label}
            </span>
          </div>
          {targetSeconds !== null && (
            <div className="h-1.5 w-full rounded-full bg-[#121418] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${timingStatus.bar}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Collapsible custom brief prompt for drafting any script */}
      {showBriefInput && (
        <form
          onSubmit={handleGenerateFromBrief}
          className="mt-4 pt-4 border-t border-[#232730] flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={briefNote}
            onChange={(e) => setBriefNote(e.target.value)}
            placeholder="Describe your topic (e.g., 30s cafe promo, YouTube intro, Kok Dictionary ad)…"
            className="flex-1 rounded-lg bg-[#121418] border border-[#232730] px-3 py-2 text-xs text-[#F4F5F7] placeholder-[#6B7280] focus:outline-none focus:border-amber-500/70"
          />
          <button
            type="submit"
            disabled={isRewriting}
            className="px-4 py-2 rounded-lg bg-amber-500 text-[#111214] text-xs font-semibold hover:bg-amber-400 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isRewriting ? "Drafting…" : "Draft Script"}
          </button>
        </form>
      )}

      {/* Optional English reference preview */}
      {translation && showTranslation && (
        <div className="mt-4 pt-4 border-t border-[#232730] text-xs leading-relaxed text-[#B4BBC6]">
          <span className="text-[#F4F5F7] font-medium mr-1.5">
            English reference:
          </span>
          {translation}
        </div>
      )}

      {/* Script actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-5 pt-4 border-t border-[#232730]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onRewriteScript("tighten")}
            disabled={isRewriting || !script.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#22252C] border border-[#2F3440] text-xs font-medium text-[#E5E7EB] hover:bg-[#2A2E37] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Scissors className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {isRewriting
                ? "Refining…"
                : targetSeconds
                  ? `Tighten for ${targetSeconds}s`
                  : "Tighten Script"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onRewriteScript("polish")}
            disabled={isRewriting || !script.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#22252C] border border-[#2F3440] text-xs font-medium text-[#E5E7EB] hover:bg-[#2A2E37] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Polish Flow</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBriefInput((prev) => !prev)}
            disabled={isRewriting}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              showBriefInput
                ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                : "bg-[#22252C] border-[#2F3440] text-[#E5E7EB] hover:bg-[#2A2E37]"
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRewriting ? "animate-spin" : ""}`} />
            <span>Write From Brief</span>
          </button>
        </div>

        {translation && (
          <button
            type="button"
            onClick={() => setShowTranslation((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#9CA3AF] hover:text-[#F4F5F7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{showTranslation ? "Hide English" : "English Meaning"}</span>
          </button>
        )}
      </div>
    </div>
  );
}
