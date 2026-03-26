import type { Track, LayerType } from "../types/timeline";

interface TrackHeaderProps {
  track: Track;
  totalHeight: number; // includes keyframe expansion
  onToggleMute: (trackId: string) => void;
  onToggleSolo: (trackId: string) => void;
  onToggleLock: (trackId: string) => void;
  onToggleVisible: (trackId: string) => void;
  onToggleCollapse: (trackId: string) => void;
}

function LayerTypeIcon({ type }: { type: LayerType }) {
  switch (type) {
    case "null":
      return (
        <svg viewBox="0 0 12 12" fill="none" className="w-3 h-3">
          <circle cx="6" cy="6" r="4" stroke="#888" strokeWidth="1.2" strokeDasharray="2 1.5" />
          <circle cx="6" cy="6" r="1" fill="#888" />
        </svg>
      );
    case "adjustment":
      return (
        <svg viewBox="0 0 12 12" fill="none" className="w-3 h-3" stroke="#4CC4D4" strokeWidth="1.2">
          <rect x="1" y="1" width="10" height="10" rx="1" />
          <path d="M3 6h2M7 4h2M7 8h2M3 4h0M3 8h0" />
          <circle cx="4" cy="6" r="1" fill="#4CC4D4" />
          <circle cx="8" cy="4" r="1" fill="#4CC4D4" />
          <circle cx="8" cy="8" r="1" fill="#4CC4D4" />
        </svg>
      );
    case "text":
      return (
        <svg viewBox="0 0 12 12" fill="#C874D9" className="w-3 h-3">
          <text x="1" y="10" fontSize="10" fontFamily="serif" fontWeight="bold">T</text>
        </svg>
      );
    case "solid":
      return (
        <svg viewBox="0 0 12 12" fill="#aaa" className="w-3 h-3">
          <rect x="1" y="1" width="10" height="10" rx="1" />
        </svg>
      );
    case "shape":
      return (
        <svg viewBox="0 0 12 12" fill="#F0A843" className="w-3 h-3">
          <polygon points="6,1 11,9 1,9" />
        </svg>
      );
    case "audio":
      return (
        <svg viewBox="0 0 12 12" fill="none" stroke="#5DBD7E" strokeWidth="1.2" className="w-3 h-3">
          <path d="M3 2v8M9 2v8M1 6h10" strokeDasharray="1 1" />
          <path d="M1 6c4-3 6-3 10 0" />
        </svg>
      );
    default: // video
      return (
        <svg viewBox="0 0 12 12" fill="#4C7BF4" className="w-3 h-3">
          <rect x="1" y="2" width="7" height="8" rx="1" />
          <path d="M8 4.5l3-1.5v6l-3-1.5V4.5z" />
        </svg>
      );
  }
}

function iconBgColor(type: LayerType): string {
  switch (type) {
    case "null":       return "bg-[#222] text-[#888]";
    case "adjustment": return "bg-[#1a2e2e] text-[#4CC4D4]";
    case "text":       return "bg-[#2a1e2e] text-[#C874D9]";
    case "solid":      return "bg-[#252525] text-[#aaa]";
    case "shape":      return "bg-[#2a2618] text-[#F0A843]";
    case "audio":      return "bg-[#1a3a2a] text-[#5DBD7E]";
    default:           return "bg-[#1e2a3a] text-[#4C7BF4]";
  }
}

export default function TrackHeader({
  track,
  totalHeight,
  onToggleMute,
  onToggleSolo,
  onToggleLock,
  onToggleVisible,
  onToggleCollapse,
}: TrackHeaderProps) {
  const isVideo = track.type === "video";
  const isNull  = track.layerType === "null";
  const isAdj   = track.layerType === "adjustment";

  return (
    <div
      className="flex flex-col border-b border-[#2a2a2a] bg-[#1a1a1a] shrink-0 overflow-hidden"
      style={{ height: totalHeight }}
    >
      {/* Main row */}
      <div
        className={`flex items-center px-1.5 gap-1 flex-shrink-0 ${
          isNull ? "bg-[#1a1a1a]" : isAdj ? "bg-[#141e1e]" : "bg-[#1a1a1a]"
        }`}
        style={{ height: track.height }}
      >
        {/* Collapse toggle */}
        <button
          onClick={() => onToggleCollapse(track.id)}
          className="w-3 h-3 flex items-center justify-center text-[#444] hover:text-[#888] transition-colors flex-shrink-0"
          title="Collapse/Expand"
        >
          <svg viewBox="0 0 6 6" fill="currentColor" className="w-2 h-2"
            style={{ transform: track.collapsed ? "rotate(-90deg)" : "rotate(0deg)", transition: "transform 0.15s" }}>
            <polygon points="0,0 6,0 3,5" />
          </svg>
        </button>

        {/* Layer Type Icon */}
        <div className={`w-5 h-5 flex items-center justify-center rounded flex-shrink-0 ${iconBgColor(track.layerType)}`}>
          <LayerTypeIcon type={track.layerType} />
        </div>

        {/* Track name */}
        <div className="flex-1 min-w-0">
          <span
            className={`text-[10px] font-medium truncate block ${
              isNull ? "text-[#888]" : isAdj ? "text-[#4CC4D4]" : "text-[#ccc]"
            }`}
          >
            {track.name}
          </span>
          {/* AE Layer Type tag */}
          <span className={`text-[7px] font-mono uppercase tracking-wider ${
            isNull ? "text-[#555]" : isAdj ? "text-[#2a5a5a]" : "text-[#444]"
          }`}>
            {track.layerType}
          </span>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-0.5 flex-shrink-0">
          {/* Visibility */}
          {isVideo && (
            <button
              onClick={() => onToggleVisible(track.id)}
              title="Toggle Visibility"
              className={`w-5 h-5 flex items-center justify-center rounded transition-colors ${
                track.visible ? "text-[#4C7BF4]" : "text-[#444]"
              } hover:bg-[#2a2a2a]`}
            >
              <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" className="w-3 h-3">
                {track.visible ? (
                  <>
                    <ellipse cx="6" cy="6" rx="5" ry="3.5" />
                    <circle cx="6" cy="6" r="1.5" fill="currentColor" />
                  </>
                ) : (
                  <>
                    <ellipse cx="6" cy="6" rx="5" ry="3.5" />
                    <line x1="2" y1="2" x2="10" y2="10" />
                  </>
                )}
              </svg>
            </button>
          )}

          {/* Mute */}
          <button
            onClick={() => onToggleMute(track.id)}
            title="Toggle Mute"
            className={`w-5 h-5 flex items-center justify-center rounded transition-colors ${
              track.muted ? "text-[#E8624A] bg-[#2a1a1a]" : "text-[#555]"
            } hover:bg-[#2a2a2a]`}
          >
            <svg viewBox="0 0 12 12" fill="currentColor" className="w-3 h-3">
              <path d="M6 1L3 4H1v4h2l3 3V1z" />
              {track.muted
                ? <><line x1="8" y1="4" x2="11" y2="8" stroke="currentColor" strokeWidth="1.2" /><line x1="11" y1="4" x2="8" y2="8" stroke="currentColor" strokeWidth="1.2" /></>
                : <path d="M8.5 4.5c.5.4.9 1.5 0 3" stroke="currentColor" strokeWidth="1" fill="none" />
              }
            </svg>
          </button>

          {/* Solo */}
          <button
            onClick={() => onToggleSolo(track.id)}
            title="Toggle Solo"
            className={`w-4 h-5 flex items-center justify-center rounded text-[8px] font-bold transition-colors ${
              track.solo ? "text-[#f0a843] bg-[#2a2010]" : "text-[#444] hover:text-[#aaa] hover:bg-[#2a2a2a]"
            }`}
          >
            S
          </button>

          {/* Lock */}
          <button
            onClick={() => onToggleLock(track.id)}
            title="Toggle Lock"
            className={`w-5 h-5 flex items-center justify-center rounded transition-colors ${
              track.locked ? "text-[#f0a843]" : "text-[#444]"
            } hover:bg-[#2a2a2a]`}
          >
            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" className="w-3 h-3">
              <rect x="2" y="5" width="8" height="6" rx="1" />
              <path d={track.locked ? "M4 5V4a2 2 0 014 0v1" : "M4 5V3a2 2 0 014 0"} />
            </svg>
          </button>
        </div>
      </div>

      {/* Keyframe property label rows (when expanded) */}
      {!track.collapsed && track.clips.some(c => c.propertiesExpanded) && (
        <div className="flex flex-col" style={{ background: "#0d0d0d" }}>
          {track.clips
            .filter(c => c.propertiesExpanded)
            .flatMap(c => c.properties)
            .map((prop, i) => (
              <div
                key={`${prop.name}_${i}`}
                className="flex items-center px-2 border-b border-[#1a1a1a]"
                style={{ height: 20 }}
              >
                <div className="w-1.5 h-1.5 rounded-full mr-1.5 flex-shrink-0" style={{ background: prop.color }} />
                <span className="text-[8px] font-mono text-[#666] truncate">{prop.name}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
