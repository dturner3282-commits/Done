import { useState, useEffect, useCallback } from "react";
import "./App.css";
import {
  evaluate,
  DIMENSION_LABELS,
  DIMENSION_DESCRIPTIONS,
  CLASS_COLORS,
  type EclDimensions,
  type EclResult,
  type EclClass,
} from "./lib/ecl-engine";
import {
  saveEvent,
  getAllEvents,
  deleteEvent,
  generateId,
  type LoomEvent,
} from "./lib/storage";
import DialecticApp from "./DialecticApp";
import ProfilerApp from "./ProfilerApp";

// ── Types ──────────────────────────────────────────────
type AppMode = "ecl" | "dialectic" | "profiler";
type Screen = "capture" | "dimensions" | "result" | "history" | "detail";

const DIMENSION_KEYS: (keyof EclDimensions)[] = [
  "s", "o", "sh", "h", "c", "r", "f", "d", "t",
];

const DEFAULT_DIMS: EclDimensions = {
  s: 0.5, o: 0.5, sh: 0.5, h: 0.5, c: 0.5, r: 0.5, f: 0.5, d: 0.5, t: 0.5,
};

// ── Helpers ────────────────────────────────────────────
function classIcon(c: EclClass): string {
  switch (c) {
    case "GREEN": return "●";
    case "YELLOW": return "▲";
    case "ORANGE": return "◆";
    case "RED": return "■";
    case "CRITICAL": return "✖";
  }
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString();
}

// ── Main App ───────────────────────────────────────────
function App() {
  const [mode, setMode] = useState<AppMode>("ecl");
  const [screen, setScreen] = useState<Screen>("capture");
  const [description, setDescription] = useState("");
  const [dims, setDims] = useState<EclDimensions>({ ...DEFAULT_DIMS });
  const [result, setResult] = useState<EclResult | null>(null);
  const [history, setHistory] = useState<LoomEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<LoomEvent | null>(null);
  const [saved, setSaved] = useState(false);

  const loadHistory = useCallback(async () => {
    const events = await getAllEvents();
    setHistory(events);
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // ── Navigation ──
  function goCapture() {
    setDescription("");
    setDims({ ...DEFAULT_DIMS });
    setResult(null);
    setSaved(false);
    setScreen("capture");
  }

  function goDimensions() {
    if (!description.trim()) return;
    setScreen("dimensions");
  }

  function goEvaluate() {
    const res = evaluate(dims);
    setResult(res);
    setSaved(false);
    setScreen("result");
  }

  function goHistory() {
    loadHistory();
    setScreen("history");
  }

  function goDetail(evt: LoomEvent) {
    setSelectedEvent(evt);
    setScreen("detail");
  }

  // ── Actions ──
  async function handleSave() {
    if (!result || saved) return;
    const evt: LoomEvent = {
      id: generateId(),
      timestamp: Date.now(),
      description,
      dimensions: { ...dims },
      result,
    };
    await saveEvent(evt);
    setSaved(true);
    await loadHistory();
  }

  async function handleDelete(id: string) {
    await deleteEvent(id);
    await loadHistory();
    if (screen === "detail") goHistory();
  }

  function setDim(key: keyof EclDimensions, value: number) {
    setDims((prev) => ({ ...prev, [key]: value }));
  }

  // ── Render ───
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col">
      {/* Header */}
      <header className="bg-gray-900 border-b border-gray-800 px-4 py-3 shrink-0">
        <div className="flex items-center justify-between mb-2">
          <button onClick={() => { setMode("ecl"); goCapture(); }} className="text-xl font-bold tracking-wider text-emerald-400">
            LOOM
          </button>
          <span className="text-xs text-gray-600">v3.0 — ECL + Dialectic + Profiler</span>
        </div>
        {/* Mode Tabs */}
        <div className="flex gap-1 mb-2">
          <button
            onClick={() => setMode("ecl")}
            className={`flex-1 py-1.5 rounded text-sm font-semibold transition-colors ${
              mode === "ecl"
                ? "bg-emerald-600 text-white"
                : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            }`}
          >
            ECL Console
          </button>
          <button
            onClick={() => setMode("dialectic")}
            className={`flex-1 py-1.5 rounded text-sm font-semibold transition-colors ${
              mode === "dialectic"
                ? "bg-violet-600 text-white"
                : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            }`}
          >
            Dialectic
          </button>
          <button
            onClick={() => setMode("profiler")}
            className={`flex-1 py-1.5 rounded text-sm font-semibold transition-colors ${
              mode === "profiler"
                ? "bg-amber-600 text-white"
                : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            }`}
          >
            Profiler
          </button>
        </div>
        {/* ECL Sub-nav (only when in ECL mode) */}
        {mode === "ecl" && (
          <div className="flex gap-2">
            <button
              onClick={goCapture}
              className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                screen === "capture" || screen === "dimensions" || screen === "result"
                  ? "bg-emerald-600 text-white"
                  : "bg-gray-800 text-gray-400 hover:bg-gray-700"
              }`}
            >
              New
            </button>
            <button
              onClick={goHistory}
              className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                screen === "history" || screen === "detail"
                  ? "bg-emerald-600 text-white"
                  : "bg-gray-800 text-gray-400 hover:bg-gray-700"
              }`}
            >
              History ({history.length})
            </button>
          </div>
        )}
      </header>

      {/* Content */}
      <main className="flex-1 overflow-y-auto">
        {mode === "ecl" && (
          <>
            {screen === "capture" && (
              <CaptureScreen
                description={description}
                setDescription={setDescription}
                onNext={goDimensions}
              />
            )}
            {screen === "dimensions" && (
              <DimensionScreen
                dims={dims}
                setDim={setDim}
                onBack={() => setScreen("capture")}
                onEvaluate={goEvaluate}
              />
            )}
            {screen === "result" && result && (
              <ResultScreen
                description={description}
                result={result}
                dims={dims}
                saved={saved}
                onSave={handleSave}
                onNew={goCapture}
                onHistory={goHistory}
              />
            )}
            {screen === "history" && (
              <HistoryScreen
                events={history}
                onSelect={goDetail}
                onNew={goCapture}
                onDelete={handleDelete}
              />
            )}
            {screen === "detail" && selectedEvent && (
              <DetailScreen
                event={selectedEvent}
                onBack={goHistory}
                onDelete={handleDelete}
              />
            )}
          </>
        )}
        {mode === "dialectic" && (
          <DialecticApp />
        )}
        {mode === "profiler" && (
          <ProfilerApp />
        )}
      </main>

      {/* Footer (hidden in dialectic mode — DialecticApp has its own bottom nav) */}
      {mode === "ecl" && (
        <footer className="bg-gray-900 border-t border-gray-800 px-4 py-2 text-center text-xs text-gray-600 shrink-0">
          LOOM v3.0 — ECL + Dialectic + Internal Stability Profiler — Offline
        </footer>
      )}
    </div>
  );
}

// ── Screen: Event Capture ──────────────────────────────
function CaptureScreen({
  description,
  setDescription,
  onNext,
}: {
  description: string;
  setDescription: (v: string) => void;
  onNext: () => void;
}) {
  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="mt-6 mb-4">
        <h2 className="text-lg font-semibold text-emerald-400 mb-1">BLIP / EVENT CAPTURE</h2>
        <p className="text-sm text-gray-500">
          Describe the event, decision, state, or interaction you want to evaluate.
        </p>
      </div>
      <textarea
        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-emerald-500 resize-none"
        rows={6}
        placeholder="What happened? What are you evaluating?"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        autoFocus
      />
      <button
        onClick={onNext}
        disabled={!description.trim()}
        className="mt-4 w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-gray-700 disabled:text-gray-500 text-white font-semibold py-3 rounded-lg transition-colors"
      >
        Next: Score Dimensions
      </button>
      <div className="mt-8 p-4 bg-gray-900 rounded-lg border border-gray-800">
        <h3 className="text-sm font-semibold text-gray-400 mb-2">ECL PIPELINE</h3>
        <div className="flex flex-wrap gap-1 text-xs">
          {["INPUT", "CAPTURE", "INTERPRET", "DIMENSIONS", "ENGINE", "FLAGS", "ROUTING", "OUTPUT"].map((step, i) => (
            <span key={step} className="flex items-center gap-1">
              <span className={`px-2 py-1 rounded ${i === 0 ? "bg-emerald-900 text-emerald-300" : "bg-gray-800 text-gray-500"}`}>
                {step}
              </span>
              {i < 7 && <span className="text-gray-700">→</span>}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Screen: Dimension Input ────────────────────────────
function DimensionScreen({
  dims,
  setDim,
  onBack,
  onEvaluate,
}: {
  dims: EclDimensions;
  setDim: (key: keyof EclDimensions, value: number) => void;
  onBack: () => void;
  onEvaluate: () => void;
}) {
  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="mt-4 mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-emerald-400 mb-1">DIMENSION SCORING</h2>
          <p className="text-sm text-gray-500">Rate each preservation dimension (0.0 – 1.0)</p>
        </div>
        <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-300 underline">
          Back
        </button>
      </div>

      <div className="space-y-4">
        {DIMENSION_KEYS.map((key) => (
          <div key={key} className="bg-gray-900 border border-gray-800 rounded-lg p-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-semibold text-emerald-300">
                {key.toUpperCase()} — {DIMENSION_LABELS[key]}
              </span>
              <span className="text-lg font-mono font-bold text-white">
                {dims[key].toFixed(2)}
              </span>
            </div>
            <p className="text-xs text-gray-500 mb-2">{DIMENSION_DESCRIPTIONS[key]}</p>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={dims[key]}
              onChange={(e) => setDim(key, parseFloat(e.target.value))}
              className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
            />
            <div className="flex justify-between text-xs text-gray-600 mt-1">
              <span>0.0</span>
              <span>0.5</span>
              <span>1.0</span>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={onEvaluate}
        className="mt-6 mb-4 w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 rounded-lg transition-colors"
      >
        Evaluate ECL
      </button>
    </div>
  );
}

// ── Screen: Result ─────────────────────────────────────
function ResultScreen({
  description,
  result,
  dims,
  saved,
  onSave,
  onNew,
  onHistory,
}: {
  description: string;
  result: EclResult;
  dims: EclDimensions;
  saved: boolean;
  onSave: () => void;
  onNew: () => void;
  onHistory: () => void;
}) {
  const flagEntries = Object.entries(result.flags) as [string, boolean][];
  const activeFlags = flagEntries.filter(([, v]) => v);

  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="mt-4 mb-4">
        <h2 className="text-lg font-semibold text-emerald-400 mb-1">ECL RESULT</h2>
      </div>

      {/* Score Card */}
      <div
        className="rounded-xl p-6 mb-4 text-center border-2"
        style={{
          borderColor: CLASS_COLORS[result.eclClass],
          background: `${CLASS_COLORS[result.eclClass]}10`,
        }}
      >
        <div className="text-6xl font-mono font-bold mb-2" style={{ color: CLASS_COLORS[result.eclClass] }}>
          {result.ecl.toFixed(2)}
        </div>
        <div className="text-sm text-gray-400 mb-3">ECL Score (0–7 scale)</div>
        <div
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full font-bold text-lg"
          style={{
            backgroundColor: `${CLASS_COLORS[result.eclClass]}20`,
            color: CLASS_COLORS[result.eclClass],
          }}
        >
          <span>{classIcon(result.eclClass)}</span>
          <span>{result.eclClass}</span>
        </div>
      </div>

      {/* Event */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 mb-4">
        <h3 className="text-xs font-semibold text-gray-500 mb-1">EVENT</h3>
        <p className="text-sm text-gray-300">{description}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500">AVG</div>
          <div className="text-lg font-mono font-bold text-white">{result.avg.toFixed(3)}</div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500">FLAGS</div>
          <div className={`text-lg font-mono font-bold ${result.redflagcount > 0 ? "text-red-400" : "text-green-400"}`}>
            {result.redflagcount}
          </div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500">CRITICAL</div>
          <div className={`text-lg font-mono font-bold ${result.critical ? "text-red-400" : "text-green-400"}`}>
            {result.critical ? "YES" : "NO"}
          </div>
        </div>
      </div>

      {/* Flags */}
      {activeFlags.length > 0 && (
        <div className="bg-red-950 border border-red-900 rounded-lg p-3 mb-4">
          <h3 className="text-xs font-semibold text-red-400 mb-2">ACTIVE FLAGS</h3>
          <div className="flex flex-wrap gap-2">
            {activeFlags.map(([name]) => (
              <span key={name} className="px-2 py-1 bg-red-900 text-red-300 rounded text-xs font-mono">
                {name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* All Flags */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 mb-4">
        <h3 className="text-xs font-semibold text-gray-500 mb-2">ALL FLAGS</h3>
        <div className="grid grid-cols-2 gap-1">
          {flagEntries.map(([name, active]) => (
            <div key={name} className="flex items-center gap-2 text-xs">
              <span className={`w-2 h-2 rounded-full ${active ? "bg-red-500" : "bg-gray-700"}`} />
              <span className={active ? "text-red-400 font-semibold" : "text-gray-600"}>{name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Dimensions */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 mb-4">
        <h3 className="text-xs font-semibold text-gray-500 mb-2">DIMENSIONS</h3>
        <div className="space-y-1">
          {DIMENSION_KEYS.map((key) => (
            <div key={key} className="flex items-center gap-2">
              <span className="text-xs text-gray-500 w-8 font-mono">{key.toUpperCase()}</span>
              <div className="flex-1 bg-gray-800 rounded-full h-2 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${dims[key] * 100}%`,
                    backgroundColor: dims[key] <= 0.3 ? "#ef4444" : dims[key] >= 0.7 ? "#22c55e" : "#eab308",
                  }}
                />
              </div>
              <span className="text-xs font-mono text-gray-400 w-10 text-right">{dims[key].toFixed(2)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Recommended Action */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 mb-4">
        <h3 className="text-xs font-semibold text-gray-500 mb-1">RECOMMENDED ACTION</h3>
        <p className="text-sm text-gray-300">{result.recommendedAction}</p>
      </div>

      {/* Buttons */}
      <div className="flex gap-2 mb-4">
        {!saved ? (
          <button
            onClick={onSave}
            className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 rounded-lg transition-colors"
          >
            Save Result
          </button>
        ) : (
          <button
            onClick={onHistory}
            className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-semibold py-3 rounded-lg transition-colors"
          >
            View History
          </button>
        )}
        <button
          onClick={onNew}
          className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 font-semibold py-3 rounded-lg transition-colors border border-gray-700"
        >
          New Event
        </button>
      </div>
      {saved && (
        <div className="text-center text-sm text-emerald-400 mb-4">
          Result saved to local storage.
        </div>
      )}
    </div>
  );
}

// ── Screen: History ────────────────────────────────────
function HistoryScreen({
  events,
  onSelect,
  onNew,
  onDelete,
}: {
  events: LoomEvent[];
  onSelect: (e: LoomEvent) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="mt-4 mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-emerald-400">EVENT HISTORY</h2>
        <button
          onClick={onNew}
          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-sm rounded transition-colors"
        >
          + New Event
        </button>
      </div>

      {events.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-4xl mb-4 text-gray-700">---</div>
          <p className="text-gray-500">No events logged yet.</p>
          <p className="text-gray-600 text-sm mt-1">Start by capturing a new BLIP.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {events.map((evt) => (
            <div
              key={evt.id}
              className="bg-gray-900 border border-gray-800 rounded-lg p-3 hover:border-gray-700 transition-colors cursor-pointer"
              onClick={() => onSelect(evt)}
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <span
                    className="text-sm font-bold"
                    style={{ color: CLASS_COLORS[evt.result.eclClass] }}
                  >
                    {classIcon(evt.result.eclClass)} {evt.result.eclClass}
                  </span>
                  <span className="text-sm font-mono text-gray-400">
                    ECL {evt.result.ecl.toFixed(2)}
                  </span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(evt.id);
                  }}
                  className="text-xs text-gray-600 hover:text-red-400 px-2 py-1 transition-colors"
                >
                  delete
                </button>
              </div>
              <p className="text-sm text-gray-400 truncate">{evt.description}</p>
              <div className="text-xs text-gray-600 mt-1">{formatDate(evt.timestamp)}</div>
              {evt.result.redflagcount > 0 && (
                <div className="mt-1">
                  <span className="text-xs text-red-500">
                    {evt.result.redflagcount} flag{evt.result.redflagcount > 1 ? "s" : ""}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Screen: Detail ─────────────────────────────────────
function DetailScreen({
  event,
  onBack,
  onDelete,
}: {
  event: LoomEvent;
  onBack: () => void;
  onDelete: (id: string) => void;
}) {
  const flagEntries = Object.entries(event.result.flags) as [string, boolean][];
  const activeFlags = flagEntries.filter(([, v]) => v);

  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="mt-4 mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-emerald-400">EVENT DETAIL</h2>
        <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-300 underline">
          Back to History
        </button>
      </div>

      {/* Score Card */}
      <div
        className="rounded-xl p-6 mb-4 text-center border-2"
        style={{
          borderColor: CLASS_COLORS[event.result.eclClass],
          background: `${CLASS_COLORS[event.result.eclClass]}10`,
        }}
      >
        <div className="text-5xl font-mono font-bold mb-2" style={{ color: CLASS_COLORS[event.result.eclClass] }}>
          {event.result.ecl.toFixed(2)}
        </div>
        <div
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full font-bold"
          style={{
            backgroundColor: `${CLASS_COLORS[event.result.eclClass]}20`,
            color: CLASS_COLORS[event.result.eclClass],
          }}
        >
          <span>{classIcon(event.result.eclClass)}</span>
          <span>{event.result.eclClass}</span>
        </div>
      </div>

      <div className="text-xs text-gray-600 mb-4">{formatDate(event.timestamp)}</div>

      {/* Event Description */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 mb-4">
        <h3 className="text-xs font-semibold text-gray-500 mb-1">EVENT</h3>
        <p className="text-sm text-gray-300">{event.description}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500">AVG</div>
          <div className="text-lg font-mono font-bold text-white">{event.result.avg.toFixed(3)}</div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500">FLAGS</div>
          <div className={`text-lg font-mono font-bold ${event.result.redflagcount > 0 ? "text-red-400" : "text-green-400"}`}>
            {event.result.redflagcount}
          </div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500">CRITICAL</div>
          <div className={`text-lg font-mono font-bold ${event.result.critical ? "text-red-400" : "text-green-400"}`}>
            {event.result.critical ? "YES" : "NO"}
          </div>
        </div>
      </div>

      {/* Active Flags */}
      {activeFlags.length > 0 && (
        <div className="bg-red-950 border border-red-900 rounded-lg p-3 mb-4">
          <h3 className="text-xs font-semibold text-red-400 mb-2">ACTIVE FLAGS</h3>
          <div className="flex flex-wrap gap-2">
            {activeFlags.map(([name]) => (
              <span key={name} className="px-2 py-1 bg-red-900 text-red-300 rounded text-xs font-mono">
                {name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Dimensions */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 mb-4">
        <h3 className="text-xs font-semibold text-gray-500 mb-2">DIMENSIONS</h3>
        <div className="space-y-1">
          {DIMENSION_KEYS.map((key) => (
            <div key={key} className="flex items-center gap-2">
              <span className="text-xs text-gray-500 w-8 font-mono">{key.toUpperCase()}</span>
              <div className="flex-1 bg-gray-800 rounded-full h-2 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${event.dimensions[key] * 100}%`,
                    backgroundColor: event.dimensions[key] <= 0.3 ? "#ef4444" : event.dimensions[key] >= 0.7 ? "#22c55e" : "#eab308",
                  }}
                />
              </div>
              <span className="text-xs font-mono text-gray-400 w-10 text-right">{event.dimensions[key].toFixed(2)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Recommended Action */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 mb-4">
        <h3 className="text-xs font-semibold text-gray-500 mb-1">RECOMMENDED ACTION</h3>
        <p className="text-sm text-gray-300">{event.result.recommendedAction}</p>
      </div>

      {/* Delete */}
      <button
        onClick={() => onDelete(event.id)}
        className="w-full bg-red-900 hover:bg-red-800 text-red-300 font-semibold py-2 rounded-lg transition-colors text-sm mb-4"
      >
        Delete This Event
      </button>
    </div>
  );
}

export default App
