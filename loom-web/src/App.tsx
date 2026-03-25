// Loom — All Layers Active
// Top-level tab navigation: Loom (base model) | Dialectic | Profiler
// Each layer is a complete, independent module with its own internal navigation

import { useState } from "react";
import "./App.css";
import LoomInput from "./LoomInput";
import DialecticApp from "./DialecticApp";
import ProfilerApp from "./ProfilerApp";

type Layer = "loom" | "dialectic" | "profiler";

const LAYER_LABELS: Record<Layer, string> = {
  loom: "Loom",
  dialectic: "Dialectic",
  profiler: "Profiler",
};

const LAYER_COLORS: Record<Layer, string> = {
  loom: "#3b82f6",       // blue
  dialectic: "#8b5cf6",  // violet
  profiler: "#f59e0b",   // amber
};

function App() {
  const [active, setActive] = useState<Layer>("loom");

  return (
    <div className="flex flex-col h-screen">
      {/* Top Tab Bar */}
      <nav className="flex bg-gray-950 border-b border-gray-800 shrink-0">
        {(["loom", "dialectic", "profiler"] as Layer[]).map((layer) => (
          <button
            key={layer}
            onClick={() => setActive(layer)}
            className="flex-1 py-3.5 text-sm font-bold uppercase tracking-wider transition-colors relative min-h-[48px]"
            style={{
              color: active === layer ? LAYER_COLORS[layer] : "#6b7280",
            }}
          >
            {LAYER_LABELS[layer]}
            {active === layer && (
              <div
                className="absolute bottom-0 left-0 right-0 h-0.5"
                style={{ backgroundColor: LAYER_COLORS[layer] }}
              />
            )}
          </button>
        ))}
      </nav>

      {/* Layer Content */}
      <div className="flex-1 overflow-hidden">
        <div className={active === "loom" ? "h-full" : "hidden"}>
          <LoomInput />
        </div>
        <div className={active === "dialectic" ? "h-full" : "hidden"}>
          <DialecticApp />
        </div>
        <div className={active === "profiler" ? "h-full" : "hidden"}>
          <ProfilerApp />
        </div>
      </div>
    </div>
  );
}

export default App;
