import type { Clip } from "../types/timeline";

interface NullObjectClipProps {
  clip: Clip;
  width: number;
  height: number;
  isSelected: boolean;
  isParent: boolean;        // has children parented to it
  childCount: number;
}

export default function NullObjectClip({
  clip,
  width,
  height,
  isSelected,
  isParent,
  childCount,
}: NullObjectClipProps) {
  return (
    <div
      className="absolute inset-0 flex items-center overflow-hidden select-none"
      style={{
        borderRadius: 3,
        border: `1.5px dashed ${isSelected ? "#fff" : "#666"}`,
        background: isSelected
          ? "rgba(100,100,100,0.18)"
          : "rgba(60,60,60,0.12)",
        opacity: clip.disabled ? 0.4 : 1,
        width,
        height,
      }}
    >
      {/* Left accent */}
      <div
        className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l"
        style={{ background: "#888" }}
      />

      {/* Content */}
      <div className="flex items-center gap-1.5 px-2 pl-3 w-full overflow-hidden">
        {/* Null icon */}
        <div
          className="flex-shrink-0 w-4 h-4 rounded-sm border border-dashed border-[#888] flex items-center justify-center"
          style={{ background: "rgba(80,80,80,0.2)" }}
        >
          <svg viewBox="0 0 8 8" className="w-2.5 h-2.5" fill="none">
            <circle cx="4" cy="4" r="2" stroke="#aaa" strokeWidth="1" />
            <line x1="0" y1="4" x2="8" y2="4" stroke="#aaa" strokeWidth="0.8" />
            <line x1="4" y1="0" x2="4" y2="8" stroke="#aaa" strokeWidth="0.8" />
          </svg>
        </div>

        {/* Name */}
        <span
          className="text-[10px] font-mono text-[#bbb] truncate flex-1"
          style={{ letterSpacing: "0.02em" }}
        >
          {clip.name}
        </span>

        {/* Parent badge */}
        {isParent && (
          <div className="flex-shrink-0 flex items-center gap-0.5 px-1 py-0.5 rounded bg-[#ffffff0f] border border-[#ffffff1a]">
            <svg viewBox="0 0 8 8" className="w-2 h-2" fill="none">
              <path d="M1 7V3l3-2 3 2v4" stroke="#888" strokeWidth="0.8" />
              <rect x="2.5" y="5" width="3" height="2" fill="#888" />
            </svg>
            <span className="text-[8px] text-[#888] font-mono">{childCount}</span>
          </div>
        )}

        {/* AE layer index */}
        {clip.aeLayerIndex !== undefined && (
          <span className="flex-shrink-0 text-[8px] text-[#555] font-mono">
            [{clip.aeLayerIndex}]
          </span>
        )}
      </div>

      {/* Selection glow */}
      {isSelected && (
        <div
          className="absolute inset-0 rounded pointer-events-none"
          style={{
            boxShadow: "0 0 0 1.5px #ffffff88 inset",
          }}
        />
      )}
    </div>
  );
}
