// Loom v4.0 - Universal Base Model
// CCR/BACS Architecture: Single text window -> invisible substrate -> 3-part output
// Pipeline (unseen): BLIP -> CAPTURE -> INTERPRET -> DIMENSIONS -> ENGINE -> FLAGS -> ROUTING -> OUTPUT
// User sees: Magic 8 Ball idle -> shake (processing) -> RESOLUTION / CONFLICT / POSSIBILITY

import { useState, useEffect, useCallback } from "react";
import {
  detectDomain,
  generateCounterArguments,
  evaluateConflict,
  computeGravityEffect,
  DOMAIN_LABELS,
  type Domain,
  type CounterArgument,
  type ConflictResult,
  type GravityWell,
} from "./lib/resolution-engine";
import { evaluate, type EclDimensions, type EclResult, type EclClass, CLASS_COLORS } from "./lib/ecl-engine";
import { getActiveWells, saveSession, getAllSessions, saveWell } from "./lib/dialectic-storage";
import { Send, History, X } from "lucide-react";

// BLIP Result Type

interface BlipResult {
  id: string;
  input: string;
  timestamp: number;
  domain: Domain;
  eclResult: EclResult;
  conflict: ConflictResult;
  counterArguments: CounterArgument[];
  gravityWarning: boolean;
  resolution: string;
  conflictText: string;
  possibility: string;
  alignmentScore: number;
  alignmentClass: EclClass;
  stability: "Stable" | "Partial" | "Fragile";
  conflictLoad: number;
}

// INVISIBLE PIPELINE
// BLIP -> CAPTURE -> INTERPRET -> DIMENSIONS -> ENGINE -> FLAGS -> ROUTING -> OUTPUT

async function processBlip(text: string, priorConflicts: number): Promise<BlipResult> {
  const id = "blip-" + Date.now().toString(36) + "-" + Math.random().toString(36).substring(2, 7);
  const timestamp = Date.now();
  const domain = detectDomain(text);
  const counterArguments = generateCounterArguments(text, domain);
  const conflict = evaluateConflict(text, counterArguments);
  const dims = inferDimensions(text, conflict, counterArguments);
  const eclResult = evaluate(dims);
  const activeWells = await getActiveWells();
  const gravity = computeGravityEffect(activeWells, text, domain);
  const resolution = buildResolution(domain, conflict, counterArguments, gravity.bent);
  const conflictText = buildConflict(conflict, counterArguments);
  const possibility = buildPossibility(conflict, domain, gravity.bent);
  const stability = computeStability(eclResult, conflict);
  const conflictLoad = priorConflicts + (conflict.hasConflict ? 1 : 0);

  return {
    id, input: text, timestamp, domain, eclResult, conflict, counterArguments,
    gravityWarning: gravity.bent,
    resolution, conflictText, possibility,
    alignmentScore: eclResult.ecl, alignmentClass: eclResult.eclClass,
    stability, conflictLoad,
  };
}

// DIMENSION INFERENCE (unseen)

function inferDimensions(
  text: string, conflict: ConflictResult, counterArgs: CounterArgument[]
): EclDimensions {
  const lower = text.toLowerCase();
  const len = text.length;
  const thoroughness = Math.min(1.0, len / 200);
  const count = (words: string[]) => words.filter((w) => lower.includes(w)).length;

  const s = Math.min(1.0, 0.4 + count(["i ", "my ", "me ", "myself", "personal"]) * 0.1 + thoroughness * 0.1);
  const o = Math.min(1.0, 0.4 + count(["other", "people", "they", "someone", "team", "partner", "friend"]) * 0.1 + thoroughness * 0.1);
  const sh = Math.min(1.0, 0.4 + count(["shared", "together", "mutual", "common", "both", "align"]) * 0.12 + thoroughness * 0.1);
  const h = count(["harm", "risk", "danger", "hurt", "damage", "safe", "protect"]) > 0
    ? Math.min(1.0, 0.5 + count(["harm", "risk", "danger", "hurt", "damage", "safe", "protect"]) * 0.1) : 0.6;
  const c = Math.min(1.0, 0.4 + thoroughness * 0.3 + (1 - conflict.conflictLevel) * 0.2);
  const r = Math.min(1.0, 0.5 + count(["think", "believe", "wonder", "consider", "question", "why", "how"]) * 0.08);
  const f = Math.min(1.0, 0.8 - conflict.conflictLevel * 0.4);
  const d = Math.min(1.0, 0.4 + thoroughness * 0.3 + (counterArgs.length > 0 ? 0.1 : 0));
  const t = 0.8;

  return { s, o, sh, h, c, r, f, d, t };
}

// OUTPUT BUILDERS

function buildResolution(
  domain: Domain, conflict: ConflictResult, counterArgs: CounterArgument[], gravityBent: boolean
): string {
  const dl = DOMAIN_LABELS[domain].toLowerCase();
  if (gravityBent) {
    return "This area has previously failed paths. " + conflict.suggestion;
  }
  if (!conflict.hasConflict) {
    return "Your proposition aligns with known " + dl + " principles. No significant conflicts detected. Proceed to empirical verification or further refinement.";
  }
  if (conflict.conflictLevel >= 0.8) {
    const top = counterArgs[0]?.principle ?? "established principles";
    return "Strong tension with " + dl + " principles. Primary conflict: " + top + ". Resolution requires addressing foundational conflicts before proceeding.";
  }
  if (conflict.conflictLevel >= 0.5) {
    const ps = conflict.conflictingPrinciples.slice(0, 3).join(", ");
    return "Moderate tension with " + dl + " principles. Key friction: " + (ps || "general alignment issues") + ". Focused refinement on specific points could yield resolution.";
  }
  return "Minor tension in " + dl + " domain. Largely compatible with established knowledge but needs more specificity.";
}

function buildConflict(conflict: ConflictResult, counterArgs: CounterArgument[]): string {
  if (!conflict.hasConflict) {
    return "No established conflicts detected with current knowledge base.";
  }
  const strongest = counterArgs.reduce((best, ca) =>
    ca.strength > best.strength ? ca : best, counterArgs[0]);
  if (strongest) {
    const desc = strongest.text.split("How does")[0].trim();
    return strongest.principle + ": " + desc;
  }
  return "General alignment tension detected.";
}

function buildPossibility(conflict: ConflictResult, domain: Domain, gravityBent: boolean): string {
  if (gravityBent) {
    return "Review previous failed attempts in this area before proposing a new path.";
  }
  if (!conflict.hasConflict) {
    return "Proceed to gather supporting evidence in " + DOMAIN_LABELS[domain].toLowerCase() + ".";
  }
  if (conflict.conflictLevel >= 0.8) {
    return "Reformulate the claim to address the primary conflict, then resubmit.";
  }
  if (conflict.conflictLevel >= 0.5) {
    return "Narrow the hypothesis to a single causal pathway and test continuity.";
  }
  return "Add specificity to reduce ambiguity, then resubmit for a cleaner score.";
}

function computeStability(ecl: EclResult, conflict: ConflictResult): "Stable" | "Partial" | "Fragile" {
  if (ecl.ecl >= 5.0 && conflict.conflictLevel < 0.3) return "Stable";
  if (ecl.ecl >= 3.5 && conflict.conflictLevel < 0.6) return "Partial";
  return "Fragile";
}

function stabilityColor(s: "Stable" | "Partial" | "Fragile"): string {
  if (s === "Stable") return "#22c55e";
  if (s === "Partial") return "#eab308";
  return "#ef4444";
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleString();
}

// CSS for the 8-ball shake animation (injected once)
const shakeStyleEl = document.createElement("style");
shakeStyleEl.textContent = [
  "@keyframes loom-shake {",
  "  0%   { transform: translateX(0) rotate(0deg); }",
  "  15%  { transform: translateX(-6px) rotate(-3deg); }",
  "  30%  { transform: translateX(6px) rotate(3deg); }",
  "  45%  { transform: translateX(-4px) rotate(-2deg); }",
  "  60%  { transform: translateX(4px) rotate(2deg); }",
  "  75%  { transform: translateX(-2px) rotate(-1deg); }",
  "  100% { transform: translateX(0) rotate(0deg); }",
  "}",
  ".loom-shake { animation: loom-shake 0.6s ease-in-out; }",
].join("\n");
if (typeof document !== "undefined" && !document.querySelector("[data-loom-shake]")) {
  shakeStyleEl.setAttribute("data-loom-shake", "1");
  document.head.appendChild(shakeStyleEl);
}

// MAIN COMPONENT

export default function LoomInput() {
  const [input, setInput] = useState("");
  const [processing, setProcessing] = useState(false);
  const [current, setCurrent] = useState<BlipResult | null>(null);
  const [history, setHistory] = useState<BlipResult[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    const sessions = await getAllSessions();
    const results: BlipResult[] = sessions.map((s) => {
      const conflict = evaluateConflict(s.claim.text, s.counterArguments);
      const dims = inferDimensions(s.claim.text, conflict, s.counterArguments);
      const eclResult = s.eclScore ?? evaluate(dims);
      return {
        id: s.id,
        input: s.claim.text,
        timestamp: s.createdAt,
        domain: s.claim.domain,
        eclResult,
        conflict,
        counterArguments: s.counterArguments,
        gravityWarning: false,
        resolution: s.resolution ?? "Stored from previous session.",
        conflictText: buildConflict(conflict, s.counterArguments),
        possibility: "Review stored result.",
        alignmentScore: eclResult.ecl,
        alignmentClass: eclResult.eclClass,
        stability: computeStability(eclResult, conflict),
        conflictLoad: 0,
      };
    });
    setHistory(results);
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  async function handleSubmit() {
    const trimmed = input.trim();
    if (!trimmed || processing) return;
    setProcessing(true);
    setCurrent(null);
    setShowHistory(false);

    try {
      const openConflicts = history.filter((r) => r.conflict.hasConflict).length;
      const result = await processBlip(trimmed, openConflicts);
      setCurrent(result);

      const session = {
        id: result.id,
        claim: { text: result.input, domain: result.domain, timestamp: result.timestamp },
        turns: [{ id: "turn-" + result.id, role: "user" as const, text: result.input, timestamp: result.timestamp }],
        counterArguments: result.counterArguments,
        state: result.conflict.hasConflict ? (0 as const) : (1 as const),
        status: result.conflict.hasConflict ? ("active" as const) : ("resolved" as const),
        resolution: result.resolution,
        constraintNote: null,
        eclScore: result.eclResult,
        gravityWellId: null,
        createdAt: result.timestamp,
        updatedAt: result.timestamp,
      };
      await saveSession(session);

      if (result.conflict.conflictLevel >= 0.8) {
        const well: GravityWell = {
          id: "gw-" + Date.now().toString(36) + "-" + Math.random().toString(36).substring(2, 7),
          claim: result.input,
          domain: result.domain,
          mass: 0.1 + result.conflict.conflictLevel * 0.2,
          status: "ACTIVE",
          failedPaths: [result.id],
          observedEffects: [],
          constraintNote: "High conflict: " + result.conflictText,
          sessionIds: [result.id],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        await saveWell(well);
      }

      setHistory((prev) => [result, ...prev]);
      setInput("");
    } catch (err) {
      console.error("BLIP processing error:", err);
    } finally {
      setProcessing(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  const openConflicts = history.filter((r) => r.conflict.hasConflict).length;
  const latest = current ?? (history.length > 0 ? history[0] : null);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col">
      {/* TOP STRIP */}
      <header className="bg-gray-900 border-b border-gray-800 px-4 py-2 shrink-0">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-lg font-bold tracking-wider text-amber-400">LOOM</span>
          <span className="text-[10px] text-gray-600">v4.0</span>
        </div>
        <div className="flex gap-2">
          <div className="flex-1 bg-gray-800 rounded-lg px-3 py-1.5 text-center">
            <div className="text-[9px] text-gray-500 font-semibold tracking-wider">ALIGNMENT</div>
            {latest ? (
              <div className="flex items-center justify-center gap-1.5">
                <span className="text-lg font-mono font-bold" style={{ color: CLASS_COLORS[latest.alignmentClass] }}>
                  {latest.alignmentScore.toFixed(1)}
                </span>
                <span className="text-[9px] font-bold" style={{ color: CLASS_COLORS[latest.alignmentClass] }}>
                  {latest.alignmentClass}
                </span>
              </div>
            ) : (
              <div className="text-sm text-gray-600 font-mono">{"\u2014"}</div>
            )}
          </div>
          <div className="flex-1 bg-gray-800 rounded-lg px-3 py-1.5 text-center">
            <div className="text-[9px] text-gray-500 font-semibold tracking-wider">STABILITY</div>
            {latest ? (
              <div className="text-sm font-bold" style={{ color: stabilityColor(latest.stability) }}>
                {latest.stability}
              </div>
            ) : (
              <div className="text-sm text-gray-600 font-mono">{"\u2014"}</div>
            )}
          </div>
          <div className="flex-1 bg-gray-800 rounded-lg px-3 py-1.5 text-center">
            <div className="text-[9px] text-gray-500 font-semibold tracking-wider">CONFLICTS</div>
            <div className={"text-lg font-mono font-bold " + (openConflicts > 0 ? "text-red-400" : "text-green-400")}>
              {openConflicts}
            </div>
          </div>
        </div>
      </header>

      {/* CONTENT */}
      <main className="flex-1 overflow-y-auto pb-32">
        {current && <OutputCard result={current} />}

        {/* Processing: the 8-ball shakes (you never see inside) */}
        {processing && (
          <div className="max-w-2xl mx-auto mt-12 px-4 flex flex-col items-center">
            <div
              className="loom-shake"
              style={{
                width: 120, height: 120, borderRadius: "50%",
                background: "radial-gradient(circle at 30% 30%, #3a4cff, #05070a 70%)",
                boxShadow: "0 0 40px rgba(0,0,0,0.8)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}
            >
              <div
                style={{
                  width: 52, height: 52, borderRadius: "50%",
                  background: "radial-gradient(circle at 30% 30%, #0f172a, #020617 80%)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  color: "#38bdf8", fontSize: "0.6rem", textAlign: "center" as const,
                }}
              >
                {"0 \u2192 1"}
              </div>
            </div>
          </div>
        )}

        {/* Empty state: the 8-ball at rest */}
        {!current && !processing && !showHistory && (
          <div className="max-w-2xl mx-auto mt-12 px-4 flex flex-col items-center text-center">
            <div
              style={{
                width: 140, height: 140, borderRadius: "50%",
                background: "radial-gradient(circle at 30% 30%, #3a4cff, #05070a 70%)",
                boxShadow: "0 0 40px rgba(0,0,0,0.8)",
                display: "flex", alignItems: "center", justifyContent: "center",
                marginBottom: 16,
              }}
            >
              <div
                style={{
                  width: 60, height: 60, borderRadius: "50%",
                  background: "radial-gradient(circle at 30% 30%, #0f172a, #020617 80%)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  color: "#38bdf8", fontSize: "0.65rem", textAlign: "center" as const,
                  padding: 4,
                }}
              >
                Ask Loom
              </div>
            </div>
            <h2 className="text-xl font-bold text-gray-300 mb-1">LOOM</h2>
            <p className="text-[10px] text-gray-500">Logic Observable Outcome Matrix</p>
            <p className="text-[11px] text-gray-600 max-w-xs mx-auto mt-3 leading-relaxed">
              Type any claim, question, or hypothesis.
            </p>
            {history.length > 0 && (
              <button
                onClick={() => setShowHistory(true)}
                className="mt-4 text-xs text-gray-500 hover:text-gray-300 underline"
              >
                {history.length} previous BLIP{history.length !== 1 ? "s" : ""}
              </button>
            )}
          </div>
        )}

        {/* History */}
        {showHistory && !current && (
          <div className="max-w-2xl mx-auto mt-4 px-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-gray-400 flex items-center gap-2">
                <History size={13} /> BLIP HISTORY ({history.length})
              </h3>
              <button onClick={() => setShowHistory(false)} className="text-gray-500 hover:text-gray-300">
                <X size={14} />
              </button>
            </div>
            <div className="space-y-2">
              {history.map((r) => (
                <div
                  key={r.id}
                  className="bg-gray-900 border border-gray-800 rounded-lg p-3 cursor-pointer hover:border-gray-700"
                  onClick={() => setExpandedId(expandedId === r.id ? null : r.id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-300 truncate">{r.input}</p>
                      <span className="text-[9px] text-gray-600">{formatTime(r.timestamp)}</span>
                    </div>
                    <span className="text-sm font-mono font-bold shrink-0" style={{ color: CLASS_COLORS[r.alignmentClass] }}>
                      {r.alignmentScore.toFixed(1)}
                    </span>
                  </div>
                  {expandedId === r.id && (
                    <div className="mt-3 pt-3 border-t border-gray-800 space-y-2">
                      <div>
                        <span className="text-[9px] font-bold text-amber-400 tracking-wider">RESOLUTION:</span>
                        <p className="text-xs text-gray-300 mt-0.5">{r.resolution}</p>
                      </div>
                      <div>
                        <span className="text-[9px] font-bold text-red-400 tracking-wider">CONFLICT:</span>
                        <p className="text-xs text-gray-400 mt-0.5">{r.conflictText}</p>
                      </div>
                      <div>
                        <span className="text-[9px] font-bold text-green-400 tracking-wider">POSSIBILITY:</span>
                        <p className="text-xs text-gray-300 mt-0.5">{r.possibility}</p>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* INPUT (fixed bottom) */}
      <div className="fixed bottom-0 left-0 right-0 bg-gray-950 border-t border-gray-800 p-3">
        <div className="max-w-2xl mx-auto">
          <div className="flex gap-2 items-end">
            <textarea
              className="flex-1 bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none"
              rows={1}
              placeholder="Type your BLIP..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={processing}
              style={{ minHeight: "48px", maxHeight: "120px" }}
            />
            <button
              onClick={handleSubmit}
              disabled={!input.trim() || processing}
              className="bg-amber-600 hover:bg-amber-500 disabled:bg-gray-700 disabled:text-gray-500 text-white p-3 rounded-xl transition-colors shrink-0"
            >
              <Send size={18} />
            </button>
          </div>
          <div className="flex items-center justify-between mt-1 px-1">
            <span className="text-[10px] text-gray-600">Enter to submit</span>
            {!current && !showHistory && history.length > 0 && (
              <button onClick={() => setShowHistory(true)} className="text-[10px] text-gray-600 hover:text-gray-400 flex items-center gap-1">
                <History size={10} /> {history.length} previous
              </button>
            )}
            {current && (
              <button onClick={() => { setCurrent(null); setShowHistory(true); }} className="text-[10px] text-gray-600 hover:text-gray-400 flex items-center gap-1">
                <History size={10} /> History
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// OUTPUT CARD - The ONLY thing user sees: RESOLUTION / CONFLICT / POSSIBILITY + score

function OutputCard({ result }: { result: BlipResult }) {
  return (
    <div className="max-w-2xl mx-auto mt-4 px-4">
      <div className="bg-gray-900/50 border border-gray-800 rounded-lg px-4 py-3 mb-3">
        <p className="text-sm text-gray-300">{result.input}</p>
        <div className="flex items-center gap-2 mt-1.5">
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-500 font-medium">
            {DOMAIN_LABELS[result.domain]}
          </span>
          {result.gravityWarning && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-900/50 text-red-400 font-medium">
              GRAVITY WELL
            </span>
          )}
        </div>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <div className="h-1.5" style={{
          background: "linear-gradient(to right, " + CLASS_COLORS[result.alignmentClass] + " " + String((result.alignmentScore / 7) * 100) + "%, #1f2937 " + String((result.alignmentScore / 7) * 100) + "%)",
        }} />

        <div className="px-4 pt-4 pb-3">
          <h4 className="text-[10px] font-bold text-amber-400 tracking-widest mb-2">RESOLUTION</h4>
          <p className="text-sm text-gray-200 leading-relaxed">{result.resolution}</p>
        </div>

        <div className="border-t border-gray-800" />

        <div className="px-4 py-3">
          <h4 className="text-[10px] font-bold text-red-400 tracking-widest mb-2">CONFLICT</h4>
          <p className="text-sm text-gray-300 leading-relaxed">{result.conflictText}</p>
        </div>

        <div className="border-t border-gray-800" />

        <div className="px-4 py-3">
          <h4 className="text-[10px] font-bold text-green-400 tracking-widest mb-2">POSSIBILITY</h4>
          <p className="text-sm text-gray-200 leading-relaxed">{result.possibility}</p>
        </div>

        <div className="border-t border-gray-800" />

        <div className="px-4 py-2 flex items-center justify-between">
          <span className="text-[10px] text-gray-600">{formatTime(result.timestamp)}</span>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-500">ALIGNMENT</span>
            <span className="text-sm font-mono font-bold" style={{ color: CLASS_COLORS[result.alignmentClass] }}>
              {result.alignmentScore.toFixed(1)}
            </span>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{
              color: CLASS_COLORS[result.alignmentClass],
              backgroundColor: CLASS_COLORS[result.alignmentClass] + "15",
            }}>
              {result.alignmentClass}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
