import React from "react";
import { Download, Play, Trash2 } from "lucide-react";
import type { AudioTake } from "./WaveformPlayer";

interface TakesHistoryProps {
  takes: AudioTake[];
  activeTakeId: string | null;
  onSelectTake: (take: AudioTake) => void;
  onDeleteTake: (takeId: string) => void;
  onGenerateFirst: () => void;
}

export function TakesHistory({
  takes,
  activeTakeId,
  onSelectTake,
  onDeleteTake,
  onGenerateFirst,
}: TakesHistoryProps) {
  const handleDownload = (take: AudioTake) => {
    const link = document.createElement("a");
    link.href = take.audioUrl;
    const slug = take.label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    link.download = `voiceover-${slug || "take"}.wav`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <section
      id="takes-history"
      className="rounded-xl bg-[#181A1F] border border-[#2B2F38] overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-[#232730] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#F4F5F7] font-display">
            Session Takes
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            Compare generated voiceovers across voices, languages, and script drafts.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-[#9CA3AF]">
          {takes.length} {takes.length === 1 ? "take" : "takes"}
        </span>
      </div>

      {takes.length === 0 ? (
        <div className="px-6 py-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="text-sm text-[#9CA3AF]">
            Your generated takes will appear here for instant comparison and WAV download.
          </p>
          <button
            type="button"
            onClick={onGenerateFirst}
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#22252C] border border-[#2F3440] text-xs font-medium text-[#F4F5F7] hover:bg-[#2A2E37] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Generate First Take
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#232730] text-xs text-[#9CA3AF] font-medium">
                <th className="px-6 py-3">Take</th>
                <th className="px-4 py-3">Voice</th>
                <th className="px-4 py-3">Language</th>
                <th className="px-4 py-3 text-right">Duration</th>
                <th className="px-4 py-3">Target Fit</th>
                <th className="px-4 py-3 text-right">Size</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232730] text-sm">
              {takes.map((take) => {
                const isActive = take.id === activeTakeId;
                const hasTarget = take.targetSeconds !== null;
                const fits =
                  hasTarget && take.durationSec <= (take.targetSeconds ?? 0);
                const kb = Math.round(take.byteSize / 1024);

                return (
                  <tr
                    key={take.id}
                    className={`transition-colors ${
                      isActive ? "bg-amber-500/[0.06]" : "hover:bg-[#1E2128]"
                    }`}
                  >
                    <td className="px-6 py-3.5 min-w-[190px]">
                      <div className="font-medium text-[#F4F5F7] text-sm truncate max-w-[240px]">
                        {take.label}
                      </div>
                      <div className="text-xs text-[#9CA3AF] mt-0.5 truncate max-w-[240px]">
                        {take.createdAt} · {take.modelLabel}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#D1D5DB] whitespace-nowrap">
                      {take.voiceName}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#9CA3AF] whitespace-nowrap">
                      {take.languageLabel}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-xs text-[#F4F5F7] whitespace-nowrap">
                      {take.durationSec.toFixed(1)}s
                    </td>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                      {!hasTarget ? (
                        <span className="text-[#9CA3AF]">Open length</span>
                      ) : fits ? (
                        <span className="text-emerald-400">
                          Within {take.targetSeconds}s
                        </span>
                      ) : (
                        <span className="text-amber-400">
                          Over {take.targetSeconds}s
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-xs text-[#9CA3AF] whitespace-nowrap">
                      {kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectTake(take)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                            isActive
                              ? "bg-amber-500 text-[#111214]"
                              : "bg-[#22252C] text-[#F4F5F7] hover:bg-[#2A2E37]"
                          }`}
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>{isActive ? "Loaded" : "Load"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(take)}
                          aria-label={`Download ${take.label}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#22252C] text-[#D1D5DB] hover:bg-[#2A2E37] hover:text-[#F4F5F7] transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTake(take.id)}
                          aria-label={`Remove ${take.label}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-md text-[#9CA3AF] hover:bg-red-500/10 hover:text-red-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
