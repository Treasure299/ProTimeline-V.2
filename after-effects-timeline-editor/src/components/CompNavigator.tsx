import type { CompNavEntry } from "../types/timeline";

interface CompNavigatorProps {
  navStack: CompNavEntry[];           // [root, child, grandchild, ...]
  activeCompId: string;
  activeCompName: string;
  fps: number;
  onNavigateTo: (index: number) => void; // pop stack back to this index
}

export default function CompNavigator({
  navStack,
  activeCompName,
  onNavigateTo,
}: CompNavigatorProps) {
  if (navStack.length <= 1) return null; // hide when at root

  return (
    <div
      className="flex items-center gap-0 px-3 py-0 shrink-0 border-b border-[#2a2a2a] overflow-x-auto"
      style={{ background: "#0c0c14", minHeight: 28 }}
    >
      {/* Precomp dive icon */}
      <div className="flex items-center gap-1 mr-2 flex-shrink-0">
        <svg viewBox="0 0 12 12" fill="none" className="w-3 h-3">
          <rect x="1" y="1" width="10" height="10" rx="1.5" stroke="#a78bfa" strokeWidth="1" fill="none" />
          <rect x="3" y="3" width="6" height="6" rx="1" fill="#a78bfa33" stroke="#a78bfa" strokeWidth="0.7" />
        </svg>
        <span className="text-[9px] font-mono text-[#a78bfa88] uppercase tracking-wider">Comp Navigator</span>
      </div>

      {/* Breadcrumb trail */}
      {navStack.map((entry, idx) => {
        const isLast = idx === navStack.length - 1;
        const isRoot = idx === 0;
        return (
          <div key={entry.compId} className="flex items-center gap-0 flex-shrink-0">
            {/* Breadcrumb item */}
            <button
              onClick={() => { if (!isLast) onNavigateTo(idx); }}
              className={[
                "flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono transition-all",
                isLast
                  ? "text-[#a78bfa] font-semibold bg-[#a78bfa18] border border-[#a78bfa44] cursor-default"
                  : "text-[#666] hover:text-[#a78bfa] hover:bg-[#a78bfa12] cursor-pointer",
              ].join(" ")}
              title={isLast ? "Current composition" : `Navigate back to ${entry.compName}`}
            >
              {/* Icon */}
              {isRoot ? (
                <svg viewBox="0 0 10 10" fill="none" className="w-2.5 h-2.5 flex-shrink-0">
                  <rect x="0.5" y="0.5" width="9" height="9" rx="1" stroke="currentColor" strokeWidth="0.8" fill="none" />
                  <path d="M2 3h6M2 5h4M2 7h5" stroke="currentColor" strokeWidth="0.7" />
                </svg>
              ) : (
                <svg viewBox="0 0 10 10" fill="none" className="w-2.5 h-2.5 flex-shrink-0">
                  <rect x="0.5" y="0.5" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="0.8" fill="none" />
                  <rect x="2" y="2" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="0.6" fill="currentColor" fillOpacity="0.15" />
                </svg>
              )}
              <span>{entry.compName}</span>
              {isLast && (
                <span className="ml-0.5 px-1 rounded text-[7px] bg-[#a78bfa22] text-[#a78bfa] border border-[#a78bfa33]">
                  active
                </span>
              )}
            </button>

            {/* Separator arrow */}
            {!isLast && (
              <div className="flex items-center px-0.5 text-[#333]">
                <svg viewBox="0 0 6 10" fill="none" className="w-1.5 h-2.5">
                  <path d="M1 1 L5 5 L1 9" stroke="#555" strokeWidth="1" strokeLinecap="round" />
                </svg>
              </div>
            )}
          </div>
        );
      })}

      {/* Current comp info */}
      <div className="ml-auto flex items-center gap-3 text-[9px] font-mono text-[#444] flex-shrink-0 pr-1">
        <span className="text-[#a78bfa55]">
          Editing: <span className="text-[#a78bfa99]">{activeCompName}</span>
        </span>
        <span className="text-[#333]">|</span>
        <span>depth: {navStack.length - 1}</span>

        {/* Exit precomp button */}
        <button
          onClick={() => onNavigateTo(0)}
          className="flex items-center gap-1 px-2 py-0.5 rounded border border-[#333] text-[#666] hover:text-[#a78bfa] hover:border-[#a78bfa44] hover:bg-[#a78bfa0a] transition-all text-[9px]"
          title="Exit all precomps — return to root"
        >
          <svg viewBox="0 0 10 10" fill="none" className="w-2 h-2">
            <path d="M7 1 L3 5 L7 9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
            <line x1="1" y1="1" x2="1" y2="9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
          Exit to Root
        </button>
      </div>
    </div>
  );
}
