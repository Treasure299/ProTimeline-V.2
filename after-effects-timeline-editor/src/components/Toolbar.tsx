import React from "react";
import type { ToolType } from "../types/timeline";

interface ToolbarProps {
  selectedTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  fps: number;
  currentFrame: number;
  isPlaying: boolean;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
  onSyncToAE: () => void;
  syncStatus: "synced" | "pending" | "error";
}

const tools: { id: ToolType; label: string; shortcut: string; icon: React.ReactNode }[] = [
  {
    id: "select",
    label: "Selection Tool",
    shortcut: "V",
    icon: (
      <svg viewBox="0 0 16 16" fill="currentColor" className="w-4 h-4">
        <path d="M2 1l10 6-5 1.5L5 14z" />
      </svg>
    ),
  },
  {
    id: "razor",
    label: "Razor Tool",
    shortcut: "C",
    icon: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
        <path d="M2 14L14 2" />
        <path d="M14 2l-3 1M14 2l-1 3" />
        <path d="M2 14l10-5" strokeDasharray="2 2" />
      </svg>
    ),
  },
  {
    id: "ripple",
    label: "Ripple Edit Tool",
    shortcut: "B",
    icon: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
        <rect x="2" y="5" width="7" height="6" rx="1" />
        <path d="M9 8h5M12 6l2 2-2 2" />
      </svg>
    ),
  },
  {
    id: "roll",
    label: "Rolling Edit Tool",
    shortcut: "N",
    icon: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
        <rect x="1" y="5" width="6" height="6" rx="1" />
        <rect x="9" y="5" width="6" height="6" rx="1" />
        <path d="M7 8h2M5 6L3 8l2 2M11 6l2 2-2 2" />
      </svg>
    ),
  },
  {
    id: "slip",
    label: "Slip Tool",
    shortcut: "Y",
    icon: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
        <rect x="3" y="5" width="10" height="6" rx="1" />
        <path d="M6 8H3M13 8h-3M4 6L2 8l2 2M12 6l2 2-2 2" />
      </svg>
    ),
  },
  {
    id: "slide",
    label: "Slide Tool",
    shortcut: "U",
    icon: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
        <rect x="4" y="5" width="8" height="6" rx="1" />
        <path d="M2 6L4 8 2 10M14 6l-2 2 2 2" />
      </svg>
    ),
  },
  {
    id: "hand",
    label: "Hand Tool",
    shortcut: "H",
    icon: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
        <path d="M6 8V4a1 1 0 012 0v4M6 8V6a1 1 0 00-2 0v4a4 4 0 008 0V6a1 1 0 00-2 0v2M8 8V5a1 1 0 012 0v3" />
      </svg>
    ),
  },
  {
    id: "zoom",
    label: "Zoom Tool",
    shortcut: "Z",
    icon: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
        <circle cx="6.5" cy="6.5" r="4" />
        <path d="M14 14l-3.5-3.5" />
        <path d="M5 6.5h3M6.5 5v3" />
      </svg>
    ),
  },
];

export default function Toolbar({
  selectedTool,
  onSelectTool,
  fps,
  currentFrame,
  isPlaying,
  onPlay,
  onPause,
  onStop,
  onStepBack,
  onStepForward,
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomFit,
  onSyncToAE,
  syncStatus,
}: ToolbarProps) {
  const totalSeconds = currentFrame / fps;
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  const f = Math.floor(currentFrame % fps);
  const timecode = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;

  const syncColors = {
    synced: "text-green-400",
    pending: "text-yellow-400",
    error: "text-red-400",
  };

  const syncLabels = {
    synced: "Synced with AE",
    pending: "Syncing...",
    error: "Sync Error",
  };

  return (
    <div className="flex items-center gap-0 bg-[#1a1a1a] border-b border-[#333] h-10 px-2 shrink-0 select-none">
      {/* AE Sync Badge */}
      <div className="flex items-center gap-1.5 pr-3 mr-2 border-r border-[#3a3a3a]">
        <div className={`w-1.5 h-1.5 rounded-full ${syncStatus === "synced" ? "bg-green-400" : syncStatus === "pending" ? "bg-yellow-400 animate-pulse" : "bg-red-400"}`} />
        <span className={`text-[10px] font-medium ${syncColors[syncStatus]}`}>{syncLabels[syncStatus]}</span>
        <button
          onClick={onSyncToAE}
          className="ml-1 px-1.5 py-0.5 bg-[#2a2a2a] hover:bg-[#3a3a3a] border border-[#444] rounded text-[10px] text-[#aaa] hover:text-white transition-colors"
        >
          ↺ Push
        </button>
      </div>

      {/* Tools */}
      <div className="flex items-center gap-0.5 pr-3 mr-2 border-r border-[#3a3a3a]">
        {tools.map((tool) => (
          <button
            key={tool.id}
            onClick={() => onSelectTool(tool.id)}
            title={`${tool.label} (${tool.shortcut})`}
            className={`w-8 h-8 flex items-center justify-center rounded transition-all ${
              selectedTool === tool.id
                ? "bg-[#4C7BF4] text-white"
                : "text-[#aaa] hover:bg-[#2a2a2a] hover:text-white"
            }`}
          >
            {tool.icon}
          </button>
        ))}
      </div>

      {/* Transport */}
      <div className="flex items-center gap-1 pr-3 mr-2 border-r border-[#3a3a3a]">
        <button
          onClick={onStop}
          title="Stop"
          className="w-7 h-7 flex items-center justify-center rounded text-[#aaa] hover:bg-[#2a2a2a] hover:text-white transition-colors"
        >
          <svg viewBox="0 0 16 16" fill="currentColor" className="w-3.5 h-3.5">
            <rect x="3" y="3" width="10" height="10" rx="1" />
          </svg>
        </button>
        <button
          onClick={onStepBack}
          title="Step Back (←)"
          className="w-7 h-7 flex items-center justify-center rounded text-[#aaa] hover:bg-[#2a2a2a] hover:text-white transition-colors"
        >
          <svg viewBox="0 0 16 16" fill="currentColor" className="w-3.5 h-3.5">
            <path d="M3 3h2v10H3zM5 8l8-5v10z" />
          </svg>
        </button>
        <button
          onClick={isPlaying ? onPause : onPlay}
          title={isPlaying ? "Pause (Space)" : "Play (Space)"}
          className="w-8 h-8 flex items-center justify-center rounded bg-[#4C7BF4] hover:bg-[#3a6ae3] text-white transition-colors"
        >
          {isPlaying ? (
            <svg viewBox="0 0 16 16" fill="currentColor" className="w-4 h-4">
              <rect x="3" y="3" width="4" height="10" rx="1" />
              <rect x="9" y="3" width="4" height="10" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" fill="currentColor" className="w-4 h-4">
              <path d="M4 3l10 5-10 5V3z" />
            </svg>
          )}
        </button>
        <button
          onClick={onStepForward}
          title="Step Forward (→)"
          className="w-7 h-7 flex items-center justify-center rounded text-[#aaa] hover:bg-[#2a2a2a] hover:text-white transition-colors"
        >
          <svg viewBox="0 0 16 16" fill="currentColor" className="w-3.5 h-3.5">
            <path d="M13 3h-2v10h2zM11 8L3 3v10z" />
          </svg>
        </button>
      </div>

      {/* Timecode */}
      <div className="flex items-center gap-2 pr-3 mr-2 border-r border-[#3a3a3a]">
        <div className="font-mono text-[13px] text-[#f0a843] bg-[#111] px-2 py-0.5 rounded border border-[#333] tracking-wider">
          {timecode}
        </div>
        <span className="text-[10px] text-[#666]">{fps}fps</span>
      </div>

      {/* Zoom */}
      <div className="flex items-center gap-1.5 ml-auto">
        <span className="text-[10px] text-[#666]">Zoom:</span>
        <button
          onClick={onZoomOut}
          className="w-6 h-6 flex items-center justify-center text-[#aaa] hover:text-white bg-[#2a2a2a] hover:bg-[#3a3a3a] rounded border border-[#444] text-xs font-bold"
        >
          −
        </button>
        <span className="text-[11px] text-[#ccc] w-10 text-center">{Math.round(zoom * 100)}%</span>
        <button
          onClick={onZoomIn}
          className="w-6 h-6 flex items-center justify-center text-[#aaa] hover:text-white bg-[#2a2a2a] hover:bg-[#3a3a3a] rounded border border-[#444] text-xs font-bold"
        >
          +
        </button>
        <button
          onClick={onZoomFit}
          className="px-2 h-6 text-[10px] text-[#aaa] hover:text-white bg-[#2a2a2a] hover:bg-[#3a3a3a] rounded border border-[#444]"
        >
          Fit
        </button>
      </div>
    </div>
  );
}
