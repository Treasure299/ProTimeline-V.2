import type { Composition } from "../types/timeline";

interface CompPanelProps {
  compositions: Record<string, Composition>;
  rootCompId: string;
  activeCompId: string;
  onOpenComp: (compId: string, compName: string) => void;
  onClose: () => void;
}

// Build a tree from flat compositions map
function buildTree(comps: Record<string, Composition>, rootId: string) {
  const root = comps[rootId];
  if (!root) return null;
  return root;
}

function CompRow({
  comp,
  allComps,
  depth,
  activeCompId,
  onOpen,
}: {
  comp: Composition;
  allComps: Record<string, Composition>;
  depth: number;
  activeCompId: string;
  onOpen: (id: string, name: string) => void;
}) {
  const isActive = comp.id === activeCompId;
  const children = comp.childCompIds.map(id => allComps[id]).filter(Boolean);
  const layerCount = comp.timelineState.tracks.reduce((n, t) => n + t.clips.length, 0);
  const durSec = (comp.duration / comp.fps).toFixed(1);

  return (
    <>
      <div
        className={[
          "flex items-center gap-2 px-2 py-1.5 cursor-pointer group transition-colors select-none",
          isActive
            ? "bg-[#a78bfa22] border-l-2 border-[#a78bfa]"
            : "hover:bg-[#ffffff08] border-l-2 border-transparent",
        ].join(" ")}
        style={{ paddingLeft: 8 + depth * 14 }}
        onClick={() => onOpen(comp.id, comp.name)}
      >
        {/* Tree indent line */}
        {depth > 0 && (
          <div className="absolute" style={{ left: 8 + (depth - 1) * 14 + 6, width: 8, height: "100%", borderBottom: "1px solid #333", borderLeft: "1px solid #333", top: -8 }} />
        )}

        {/* Comp icon */}
        <svg viewBox="0 0 12 12" fill="none" className="w-3 h-3 flex-shrink-0">
          <rect x="0.5" y="0.5" width="11" height="11" rx="1.5"
            stroke={isActive ? "#a78bfa" : "#555"} strokeWidth="0.8" fill={isActive ? "#a78bfa22" : "none"} />
          <rect x="2" y="2" width="8" height="8" rx="1"
            stroke={isActive ? "#a78bfa88" : "#444"} strokeWidth="0.6"
            fill={isActive ? "#a78bfa11" : "#ffffff06"} />
          {/* mini layer lines */}
          <line x1="3" y1="4" x2="9" y2="4" stroke={isActive ? "#a78bfa66" : "#333"} strokeWidth="0.7" />
          <line x1="3" y1="6" x2="7" y2="6" stroke={isActive ? "#a78bfa44" : "#333"} strokeWidth="0.7" />
          <line x1="3" y1="8" x2="8" y2="8" stroke={isActive ? "#a78bfa44" : "#333"} strokeWidth="0.7" />
        </svg>

        {/* Name */}
        <span className={["text-[11px] truncate flex-1", isActive ? "text-[#a78bfa] font-semibold" : "text-[#bbb] group-hover:text-white"].join(" ")}>
          {comp.name}
        </span>

        {/* Meta */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-[8px] font-mono text-[#444]">{comp.width}×{comp.height}</span>
          <span className="text-[8px] font-mono text-[#444]">{durSec}s</span>
          <span className="text-[8px] font-mono text-[#555]">{layerCount}L</span>
          {isActive && (
            <span className="px-1 py-0.5 rounded text-[7px] bg-[#a78bfa22] text-[#a78bfa] border border-[#a78bfa33]">
              open
            </span>
          )}
        </div>
      </div>

      {/* Children */}
      {children.map(child => (
        <CompRow
          key={child.id}
          comp={child}
          allComps={allComps}
          depth={depth + 1}
          activeCompId={activeCompId}
          onOpen={onOpen}
        />
      ))}
    </>
  );
}

export default function CompPanel({
  compositions,
  rootCompId,
  activeCompId,
  onOpenComp,
  onClose,
}: CompPanelProps) {
  const root = buildTree(compositions, rootCompId);
  const compCount = Object.keys(compositions).length;

  return (
    <div
      className="absolute top-0 right-0 bottom-0 flex flex-col border-l border-[#2a2a2a] shadow-2xl z-50"
      style={{ width: 260, background: "#0f0f0f" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <svg viewBox="0 0 12 12" fill="none" className="w-3 h-3">
            <rect x="0.5" y="0.5" width="11" height="11" rx="1.5" stroke="#a78bfa" strokeWidth="0.9" fill="none" />
            <rect x="2" y="2" width="8" height="8" rx="1" stroke="#a78bfa66" strokeWidth="0.6" fill="#a78bfa11" />
          </svg>
          <span className="text-[11px] font-semibold text-[#a78bfa]">Compositions</span>
          <span className="px-1 py-0.5 rounded text-[8px] bg-[#a78bfa22] text-[#a78bfa88] border border-[#a78bfa22]">
            {compCount}
          </span>
        </div>
        <button
          onClick={onClose}
          className="w-5 h-5 flex items-center justify-center rounded hover:bg-[#ffffff10] text-[#555] hover:text-white transition-colors"
          title="Close panel"
        >
          <svg viewBox="0 0 10 10" fill="none" className="w-2.5 h-2.5">
            <path d="M1 1L9 9M9 1L1 9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {/* AE Project hint */}
      <div className="px-3 py-1.5 border-b border-[#1a1a1a] shrink-0">
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
          <span className="text-[9px] font-mono text-[#444]">AE Project Panel (simulated)</span>
        </div>
      </div>

      {/* Section label */}
      <div className="px-3 py-1 shrink-0">
        <span className="text-[8px] font-mono text-[#333] uppercase tracking-wider">Project Items</span>
      </div>

      {/* Comp tree */}
      <div className="flex-1 overflow-y-auto relative">
        {root && (
          <CompRow
            comp={root}
            allComps={compositions}
            depth={0}
            activeCompId={activeCompId}
            onOpen={onOpenComp}
          />
        )}
      </div>

      {/* Footer */}
      <div className="px-3 py-2 border-t border-[#1a1a1a] shrink-0">
        <div className="text-[8px] font-mono text-[#333] text-center">
          Double-click clips in timeline to enter precomp
        </div>
      </div>
    </div>
  );
}
