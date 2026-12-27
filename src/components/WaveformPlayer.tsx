import React, { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw, Volume2 } from "lucide-react";
import { formatTimecode } from "../data/presets";

export interface AudioTake {
  id: string;
  label: string;
  voiceName: string;
  voiceId: string;
  languageLabel: string;
  modelLabel: string;
  durationSec: number;
  targetSeconds: number | null;
  byteSize: number;
  audioUrl: string;
  createdAt: string;
  scriptPreview: string;
}

interface WaveformPlayerProps {
  take: AudioTake | null;
  activeTargetSeconds: number | null;
  isGenerating: boolean;
  onGenerateClick: () => void;
}

const BAR_COUNT = 88;
const SPEED_OPTIONS = [0.9, 1, 1.1] as const;

export function WaveformPlayer({
  take,
  activeTargetSeconds,
  isGenerating,
  onGenerateClick,
}: WaveformPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [actualDuration, setActualDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [waveform, setWaveform] = useState<number[]>([]);

  const targetSec = take ? take.targetSeconds : activeTargetSeconds;

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setActualDuration(take?.durationSec ?? 0);

    if (!take) {
      setWaveform([]);
      return;
    }

    let cancelled = false;

    const decodePeaks = async () => {
      try {
        const res = await fetch(take.audioUrl);
        const arrayBuf = await res.arrayBuffer();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        if (!cancelled) {
          setActualDuration(Number(decoded.duration.toFixed(2)));
          const channel = decoded.getChannelData(0);
          const blockSize = Math.max(1, Math.floor(channel.length / BAR_COUNT));
          const rawPeaks: number[] = [];
          let maxPeak = 0.01;

          for (let i = 0; i < BAR_COUNT; i++) {
            const start = i * blockSize;
            let sum = 0;
            for (let j = 0; j < blockSize && start + j < channel.length; j++) {
              const sample = Math.abs(channel[start + j]);
              if (sample > sum) sum = sample;
            }
            const val = Math.pow(sum, 0.85);
            rawPeaks.push(val);
            if (val > maxPeak) maxPeak = val;
          }

          setWaveform(rawPeaks.map((p) => Math.max(0.08, p / maxPeak)));
        }
        void ctx.close();
      } catch {
        if (!cancelled) {
          setWaveform(Array.from({ length: BAR_COUNT }, () => 0.16));
        }
      }
    };

    void decodePeaks();
    return () => {
      cancelled = true;
    };
  }, [take]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, take]);

  useEffect(() => {
    const tick = () => {
      if (audioRef.current) {
        setCurrentTime(audioRef.current.currentTime);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    if (isPlaying) {
      rafRef.current = requestAnimationFrame(tick);
    } else if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, width, height);

    const bars =
      waveform.length > 0
        ? waveform
        : Array.from({ length: BAR_COUNT }, (_, idx) => {
            const env = Math.sin((idx / BAR_COUNT) * Math.PI);
            return 0.12 + 0.08 * env * Math.abs(Math.sin(idx * 0.65));
          });

    const gap = 3;
    const barWidth = Math.max(2, (width - gap * (bars.length - 1)) / bars.length);
    const totalDur = actualDuration || targetSec || 30;
    const progressRatio =
      take && totalDur > 0 ? Math.min(1, currentTime / totalDur) : 0;

    bars.forEach((amp, i) => {
      const x = i * (barWidth + gap);
      const barHeight = Math.max(4, amp * (height - 14));
      const y = (height - barHeight) / 2;
      const barProgress = i / bars.length;

      if (!take) {
        ctx.fillStyle = "#2B2F38";
      } else if (barProgress <= progressRatio) {
        ctx.fillStyle = "#F59E0B";
      } else {
        ctx.fillStyle = "#3A404D";
      }

      const radius = Math.min(2, barWidth / 2);
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, radius);
      ctx.fill();
    });

    if (take && targetSec !== null && actualDuration > targetSec) {
      const limitX = (targetSec / actualDuration) * width;
      ctx.strokeStyle = "#EF4444";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(limitX, 2);
      ctx.lineTo(limitX, height - 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [waveform, currentTime, actualDuration, take, targetSec]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !take) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const handleRestart = async () => {
    const audio = audioRef.current;
    if (!audio || !take) return;
    audio.currentTime = 0;
    setCurrentTime(0);
    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const handleSeek = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const audio = audioRef.current;
    const canvas = canvasRef.current;
    if (!audio || !canvas || !take || actualDuration <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const nextTime = ratio * actualDuration;
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleDownload = () => {
    if (!take) return;
    const link = document.createElement("a");
    link.href = take.audioUrl;
    const slug = take.label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    link.download = `voiceover-${slug || "master"}.wav`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const effectiveDuration = actualDuration || take?.durationSec || 0;
  const withinTarget =
    targetSec !== null && effectiveDuration > 0 && effectiveDuration <= targetSec;

  return (
    <section
      id="master-stage"
      aria-label="Master audio playback"
      className="rounded-xl bg-[#181A1F] border border-[#2B2F38] p-6"
    >
      {take && (
        <audio
          ref={audioRef}
          src={take.audioUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) {
              setActualDuration(Number(dur.toFixed(2)));
            }
          }}
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(effectiveDuration);
          }}
          onPause={() => setIsPlaying(false)}
          onPlay={() => setIsPlaying(true)}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF] mb-1">
            <span>{take ? take.label : "No take rendered yet"}</span>
            <span aria-hidden="true">·</span>
            <span>{take ? take.voiceName : "24 kHz WAV output"}</span>
            {take && (
              <>
                <span aria-hidden="true">·</span>
                <span>{take.languageLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{take.createdAt}</span>
              </>
            )}
          </div>
          <h2 className="text-lg font-semibold text-[#F4F5F7] tracking-tight truncate font-display">
            {isGenerating
              ? "Generating studio voiceover…"
              : take
                ? `Master Take — ${effectiveDuration.toFixed(1)}s`
                : "Master Voiceover Deck"}
          </h2>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono tabular-nums shrink-0">
          <span className="text-[#F4F5F7] text-sm font-medium">
            {formatTimecode(currentTime)}
            <span className="text-[#6B7280] mx-1.5">/</span>
            {take
              ? formatTimecode(effectiveDuration)
              : targetSec
                ? formatTimecode(targetSec)
                : "--:--.-"}
          </span>
          {take && targetSec !== null && (
            <span
              className={withinTarget ? "text-emerald-400" : "text-amber-400"}
            >
              {withinTarget
                ? `Within ${targetSec}s (${(targetSec - effectiveDuration).toFixed(1)}s headroom)`
                : `+${(effectiveDuration - targetSec).toFixed(1)}s over ${targetSec}s`}
            </span>
          )}
        </div>
      </div>

      <div className="relative h-24 rounded-lg bg-[#121418] border border-[#232730] px-4 py-3 flex items-center">
        <canvas
          ref={canvasRef}
          onClick={handleSeek}
          aria-label="Audio waveform timeline"
          className={`w-full h-full ${take ? "cursor-pointer" : "cursor-default"}`}
        />
        {isGenerating && (
          <div className="absolute inset-0 rounded-lg bg-[#121418]/80 backdrop-blur-[2px] flex items-center justify-center gap-3 text-sm text-amber-300">
            <span className="w-4 h-4 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
            <span>Rendering voiceover master…</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 mt-5">
        <div className="flex items-center gap-3">
          {take ? (
            <>
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 text-[#111214] font-semibold text-sm hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#181A1F]"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4 fill-current" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>Play Take</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                aria-label="Restart playback"
                className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#22252C] border border-[#2F3440] text-[#E5E7EB] hover:bg-[#2A2E37] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onGenerateClick}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 text-[#111214] font-semibold text-sm hover:bg-amber-400 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Volume2 className="w-4 h-4" />
              <span>{isGenerating ? "Generating…" : "Generate First Take"}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Playback speed"
            className="flex items-center gap-1 p-1 rounded-lg bg-[#121418] border border-[#232730]"
          >
            {SPEED_OPTIONS.map((rate) => {
              const active = playbackRate === rate;
              return (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setPlaybackRate(rate)}
                  className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-[#262A33] text-[#F4F5F7]"
                      : "text-[#9CA3AF] hover:text-[#F4F5F7]"
                  }`}
                >
                  {rate.toFixed(1)}x
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleDownload}
            disabled={!take}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#22252C] border border-[#2F3440] text-[#F4F5F7] text-xs font-medium hover:bg-[#2A2E37] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download WAV</span>
          </button>
        </div>
      </div>
    </section>
  );
}
