interface ContextMenuProps {
  x: number;
  y: number;
  clipId: string | null;
  isPrecomp?: boolean;
  onClose: () => void;
  onAction: (action: string, clipId: string) => void;
}

export default function ContextMenu({ x, y, clipId, isPrecomp, onClose, onAction }: ContextMenuProps) {
  if (!clipId) return null;

  type MenuItem =
    | { id: string; label: string; shortcut: string; color?: string; icon?: string }
    | { sep: true; id: string };

  const menuItems: MenuItem[] = [
    ...(isPrecomp ? [
      { id: "openComp",    label: "Open Composition",            shortcut: "↩ dbl-click", icon: "⬡", color: "#a78bfa" },
      { id: "openCompNew", label: "Open in New Tab",             shortcut: "",             icon: "⧉", color: "#a78bfa" },
      { sep: true, id: "sep0" } as { sep: true; id: string },
    ] : []),
    { id: "cut",         label: "Cut",                           shortcut: "⌘X" },
    { id: "copy",        label: "Copy",                          shortcut: "⌘C" },
    { id: "paste",       label: "Paste",                         shortcut: "⌘V" },
    { sep: true, id: "sep1" } as { sep: true; id: string },
    { id: "rippleDelete",label: "Ripple Delete",                 shortcut: "⌫",  color: "#E8624A" },
    { id: "delete",      label: "Delete",                        shortcut: "Del", color: "#E8624A" },
    { sep: true, id: "sep2" } as { sep: true; id: string },
    { id: "disable",     label: "Enable / Disable",              shortcut: "⌘E" },
    { id: "lock",        label: "Lock / Unlock",                 shortcut: "" },
    { sep: true, id: "sep3" } as { sep: true; id: string },
    { id: "properties",  label: "Clip Properties…",             shortcut: "" },
    { id: "matchFrame",  label: "Match Frame in AE",            shortcut: "F" },
    { id: "revealInAE",  label: "Reveal Layer in AE Timeline",  shortcut: "" },
  ];

  // Clamp menu position to viewport
  const menuW = 224;
  const menuH = menuItems.length * 28 + 16;
  const clampedX = Math.min(x, window.innerWidth - menuW - 8);
  const clampedY = Math.min(y, window.innerHeight - menuH - 8);

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div
        className="fixed z-50 bg-[#1e1e1e] border border-[#3a3a3a] rounded-md shadow-2xl py-1 overflow-hidden"
        style={{ left: clampedX, top: clampedY, minWidth: menuW }}
      >
        {/* Section header for precomp */}
        {isPrecomp && (
          <div className="px-3 pb-1 pt-0.5 flex items-center gap-1.5">
            <svg viewBox="0 0 10 10" fill="none" className="w-2.5 h-2.5 flex-shrink-0">
              <rect x="0.5" y="0.5" width="9" height="9" rx="1.5" stroke="#a78bfa" strokeWidth="0.8" fill="none" />
              <rect x="2" y="2" width="6" height="6" rx="1" fill="#a78bfa22" stroke="#a78bfa66" strokeWidth="0.6" />
            </svg>
            <span className="text-[8px] font-mono text-[#a78bfa66] uppercase tracking-wider">Precomposition</span>
          </div>
        )}

        {menuItems.map((item) => {
          if ("sep" in item) {
            return <div key={item.id} className="my-1 border-t border-[#2a2a2a]" />;
          }

          const regularItem = item as { id: string; label: string; shortcut: string; color?: string; icon?: string };
          const isDestructive = regularItem.color === "#E8624A";
          const isCompAction  = regularItem.color === "#a78bfa";

          return (
            <button
              key={regularItem.id}
              onClick={() => { onAction(regularItem.id, clipId); onClose(); }}
              className={[
                "w-full flex items-center justify-between px-3 py-1.5 text-[12px] transition-colors group",
                isDestructive ? "text-[#E8624A] hover:bg-[#E8624A22]" :
                isCompAction  ? "text-[#a78bfa] hover:bg-[#a78bfa22]" :
                "text-[#ccc] hover:bg-[#ffffff0d] hover:text-white",
              ].join(" ")}
            >
              <div className="flex items-center gap-2">
                {regularItem.icon && (
                  <span className="text-[11px] flex-shrink-0 w-3 text-center" style={{ color: regularItem.color ?? "inherit" }}>
                    {regularItem.icon}
                  </span>
                )}
                <span>{regularItem.label}</span>
              </div>
              {regularItem.shortcut && (
                <span className="ml-6 text-[10px] text-[#555] group-hover:text-[#888] flex-shrink-0">
                  {regularItem.shortcut}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}
