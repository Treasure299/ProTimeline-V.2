interface AEBridgePanelProps {
  logs: string[];
  onClear: () => void;
}

export default function AEBridgePanel({ logs, onClear }: AEBridgePanelProps) {
  return (
    <div className="flex flex-col bg-[#141414] border-t border-[#2a2a2a] h-28 shrink-0">
      <div className="flex items-center px-3 py-1 border-b border-[#2a2a2a] bg-[#1a1a1a]">
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="text-[10px] font-semibold text-[#aaa] uppercase tracking-wider">AE Bridge Console</span>
        </div>
        <span className="ml-2 text-[10px] text-[#555]">— ExtendScript / CEP Communication</span>
        <button
          onClick={onClear}
          className="ml-auto text-[10px] text-[#555] hover:text-[#aaa] px-2 py-0.5 hover:bg-[#2a2a2a] rounded"
        >
          Clear
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-2 font-mono text-[10px] space-y-0.5">
        {logs.length === 0 && (
          <span className="text-[#444]">// No AE events yet. Interact with the timeline to see bridge calls.</span>
        )}
        {logs.map((log, i) => {
          const isError = log.includes("[ERROR]");
          const isSuccess = log.includes("[SYNC]") || log.includes("[OK]");
          const isInfo = log.includes("[INFO]");
          return (
            <div
              key={i}
              className={`${isError ? "text-[#E8624A]" : isSuccess ? "text-[#5DBD7E]" : isInfo ? "text-[#4C7BF4]" : "text-[#777]"}`}
            >
              {log}
            </div>
          );
        })}
      </div>
    </div>
  );
}
