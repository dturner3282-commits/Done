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
  DOMAIN_PRINCIPLES,
  STATE_LABELS,
  STATE_COLORS,
  type Domain,
  type CounterArgument,
  type ConflictResult,
  type GravityWell,
  type ResolutionState,
} from "./lib/resolution-engine";
import { evaluate, type EclDimensions, type EclResult, type EclClass, CLASS_COLORS } from "./lib/ecl-engine";
import { getActiveWells, saveSession, getAllSessions, saveWell } from "./lib/dialectic-storage";
import { Send, History, X, RotateCcw } from "lucide-react";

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
  resolutionState: ResolutionState;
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
  const resolution = buildResolution(domain, conflict, counterArguments, gravity.bent, text);
  const conflictText = buildConflict(conflict, counterArguments);
  const possibility = buildPossibility(conflict, domain, gravity.bent, counterArguments, text);
  const stability = computeStability(eclResult, conflict);
  const conflictLoad = priorConflicts + (conflict.hasConflict ? 1 : 0);

  // Determine resolution state: 0 = unresolved, 1 = resolved, -1 = contradiction
  let resolutionState: ResolutionState = 0;
  if (!conflict.hasConflict && eclResult.ecl >= 4.0) {
    resolutionState = 1; // Resolved — aligns with domain, no conflicts
  } else if (conflict.conflictLevel >= 0.8 || gravity.bent) {
    resolutionState = -1; // Contradiction — strong conflict or gravity well
  }
  // else stays 0 — unresolved, needs more work

  return {
    id, input: text, timestamp, domain, eclResult, conflict, counterArguments,
    gravityWarning: gravity.bent,
    resolution, conflictText, possibility,
    alignmentScore: eclResult.ecl, alignmentClass: eclResult.eclClass,
    stability, conflictLoad, resolutionState,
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

// OUTPUT BUILDERS — Detailed explanations of WHY

function buildResolution(
  domain: Domain, conflict: ConflictResult, counterArgs: CounterArgument[], gravityBent: boolean, input: string
): string {
  const dl = DOMAIN_LABELS[domain];
  const principleNames = counterArgs.map((ca) => ca.principle);
  const matchedPrinciples = DOMAIN_PRINCIPLES.filter(
    (p) => principleNames.includes(p.name)
  );

  if (gravityBent) {
    return "GRAVITY WELL DETECTED: This claim overlaps with a previously failed path. " +
      "Your earlier attempts in this area led to contradiction, meaning the logical structure " +
      "collapsed under scrutiny. Before reshaking, review what specifically failed — " +
      conflict.suggestion + " The system remembers dead ends so you don't repeat them.";
  }

  if (!conflict.hasConflict) {
    const aligned = matchedPrinciples.slice(0, 3);
    let detail = "Your claim \"" + truncate(input, 80) + "\" aligns with known " + dl + " principles. ";
    if (aligned.length > 0) {
      detail += "Specifically, it is consistent with: ";
      detail += aligned.map((p) => p.name + " (" + p.description + ")").join("; ") + ". ";
    }
    detail += "No counter-arguments exceeded the conflict threshold. " +
      "This means the claim does not violate any established rules in this domain. " +
      "However, alignment is not proof — it means the claim is logically permissible, not confirmed. " +
      "Empirical verification or further specificity would strengthen it.";
    return detail;
  }

  if (conflict.conflictLevel >= 0.8) {
    const top = counterArgs[0];
    let detail = "STRONG CONFLICT (" + (conflict.conflictLevel * 100).toFixed(0) + "% tension): " +
      "Your claim \"" + truncate(input, 60) + "\" directly challenges " + dl + " principles. ";
    if (top) {
      detail += "The primary conflict is with " + top.principle + ": " + top.text + " ";
      detail += "This principle has a strength rating of " + (top.strength * 100).toFixed(0) + "% against your claim. ";
    }
    if (conflict.conflictingPrinciples.length > 1) {
      detail += "Additional conflicting principles: " + conflict.conflictingPrinciples.slice(1, 4).join(", ") + ". ";
    }
    detail += "Resolution requires fundamentally rethinking the claim or identifying which established principle you believe is incomplete.";
    return detail;
  }

  if (conflict.conflictLevel >= 0.5) {
    const ps = conflict.conflictingPrinciples.slice(0, 3);
    let detail = "MODERATE CONFLICT (" + (conflict.conflictLevel * 100).toFixed(0) + "% tension): " +
      "Your claim has friction with " + dl + " principles. ";
    if (ps.length > 0) {
      detail += "The tension points are: ";
      detail += ps.map((name) => {
        const p = matchedPrinciples.find((mp) => mp.name === name);
        return p ? name + " — " + p.description : name;
      }).join("; ") + ". ";
    }
    const ca = counterArgs.find((c) => c.strength >= 0.5);
    if (ca) {
      detail += "Strongest counter-argument: " + ca.text + " ";
    }
    detail += "This doesn't mean the claim is wrong — it means specific points need refinement. " +
      "Try narrowing the scope or addressing the conflicting principles directly, then shake again.";
    return detail;
  }

  let detail = "MINOR TENSION (" + (conflict.conflictLevel * 100).toFixed(0) + "% tension): " +
    "Your claim is largely compatible with " + dl + " but has some ambiguity. ";
  if (counterArgs.length > 0) {
    detail += "The system found " + counterArgs.length + " potential counter-point" +
      (counterArgs.length !== 1 ? "s" : "") + ", but none are strong enough to block resolution. ";
    detail += "Weakest friction: " + counterArgs[counterArgs.length - 1].principle + " (" +
      (counterArgs[counterArgs.length - 1].strength * 100).toFixed(0) + "% strength). ";
  }
  detail += "Adding more specificity to your claim would reduce ambiguity and give a cleaner alignment score.";
  return detail;
}

function buildConflict(conflict: ConflictResult, counterArgs: CounterArgument[]): string {
  if (!conflict.hasConflict) {
    return "No conflicts detected. Your claim does not violate any established principles in the detected domain. " +
      "The counter-argument engine tested " + counterArgs.length + " principle" +
      (counterArgs.length !== 1 ? "s" : "") + " against your input and none exceeded the conflict threshold (30%). " +
      "This is a good sign — but remember, absence of conflict is not proof of truth.";
  }

  const sorted = [...counterArgs].sort((a, b) => b.strength - a.strength);
  const strongest = sorted[0];
  let detail = "";

  if (strongest) {
    detail += "PRIMARY CONFLICT — " + strongest.principle + " (" +
      (strongest.strength * 100).toFixed(0) + "% strength):\n";
    detail += strongest.text + "\n\n";
  }

  if (sorted.length > 1) {
    detail += "SECONDARY CONFLICTS:\n";
    for (const ca of sorted.slice(1, 4)) {
      detail += "- " + ca.principle + " (" + (ca.strength * 100).toFixed(0) + "%): " +
        ca.text.split("How does")[0].trim() + "\n";
    }
  }

  detail += "\nOverall conflict level: " + (conflict.conflictLevel * 100).toFixed(0) + "%. " +
    conflict.suggestion;
  return detail;
}

function buildPossibility(conflict: ConflictResult, domain: Domain, gravityBent: boolean, counterArgs: CounterArgument[], input: string): string {
  const dl = DOMAIN_LABELS[domain];

  if (gravityBent) {
    return "BLOCKED BY GRAVITY WELL: This area has known dead ends from previous attempts. " +
      "Before shaking again, review your history for what failed. " +
      "Try approaching from a completely different angle — change one core assumption in your claim and resubmit. " +
      "The gravity well will release when a new path avoids the same contradiction.";
  }

  if (!conflict.hasConflict) {
    return "YOUR CLAIM PASSED INITIAL ALIGNMENT. Next steps to strengthen it:\n" +
      "1. Gather empirical evidence specific to " + dl + " that supports your position\n" +
      "2. Test the claim against edge cases — try submitting a more extreme version to find where it breaks\n" +
      "3. If this is a hypothesis, design a falsification test — what observation would prove it wrong?\n" +
      "Shake again with more detail to push the alignment score higher.";
  }

  if (conflict.conflictLevel >= 0.8) {
    const top = counterArgs[0];
    let detail = "HIGH CONFLICT — The claim needs significant rework before it can resolve:\n";
    if (top) {
      detail += "1. The main blocker is " + top.principle + ". Your claim must account for: " + top.text.split("How does")[0].trim() + "\n";
    }
    detail += "2. Try breaking the claim into smaller parts — which specific piece triggers the conflict?\n";
    detail += "3. Reformulate: instead of \"" + truncate(input, 50) + "\", try isolating the causal mechanism you're proposing\n";
    detail += "4. Shake again with the refined version to see if the conflict level drops.";
    return detail;
  }

  if (conflict.conflictLevel >= 0.5) {
    let detail = "MODERATE CONFLICT — Fixable with targeted refinement:\n";
    detail += "1. The claim is partially aligned but friction points exist in " + conflict.conflictingPrinciples.slice(0, 2).join(" and ") + "\n";
    detail += "2. Narrow your hypothesis to a single causal pathway — broad claims create more surface area for conflict\n";
    detail += "3. Address the strongest counter-argument directly in your next shake\n";
    detail += "4. Consider: is there a version of this claim that preserves your core idea but avoids the friction?";
    return detail;
  }

  return "MINOR TENSION — Close to resolution:\n" +
    "1. Your claim is mostly aligned but needs more precision\n" +
    "2. Add specific details, measurements, or conditions to reduce ambiguity\n" +
    "3. Shake again with a more detailed version — you're close to a clean alignment.";
}

function truncate(s: string, max: number): string {
  return s.length <= max ? s : s.substring(0, max) + "...";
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
    const activeWells = await getActiveWells();
    const results: BlipResult[] = sessions.map((s) => {
      const conflict = evaluateConflict(s.claim.text, s.counterArguments);
      const dims = inferDimensions(s.claim.text, conflict, s.counterArguments);
      const eclResult = s.eclScore ?? evaluate(dims);
      const gravity = computeGravityEffect(activeWells, s.claim.text, s.claim.domain);
      let resState: ResolutionState = 0;
      if (!conflict.hasConflict && eclResult.ecl >= 4.0) {
        resState = 1;
      } else if (conflict.conflictLevel >= 0.8 || gravity.bent) {
        resState = -1;
      }
      return {
        id: s.id,
        input: s.claim.text,
        timestamp: s.createdAt,
        domain: s.claim.domain,
        eclResult,
        conflict,
        counterArguments: s.counterArguments,
        gravityWarning: gravity.bent,
        resolution: s.resolution ?? "Stored from previous session.",
        conflictText: buildConflict(conflict, s.counterArguments),
        possibility: "Review stored result.",
        alignmentScore: eclResult.ecl,
        alignmentClass: eclResult.eclClass,
        stability: computeStability(eclResult, conflict),
        conflictLoad: 0,
        resolutionState: resState,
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
        state: result.resolutionState,
        status: result.resolutionState === 1 ? ("resolved" as const) : result.resolutionState === -1 ? ("contradicted" as const) : ("active" as const),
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
        {current && <OutputCard result={current} onShakeAgain={(text) => { setInput(text); setCurrent(null); }} />}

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

// OUTPUT CARD - The ONLY thing user sees: RESOLUTION / CONFLICT / POSSIBILITY + score + state + shake again

function OutputCard({ result, onShakeAgain }: { result: BlipResult; onShakeAgain: (text: string) => void }) {
  const stateLabel = STATE_LABELS[result.resolutionState];
  const stateColor = STATE_COLORS[result.resolutionState];

  return (
    <div className="max-w-2xl mx-auto mt-4 px-4">
      {/* Input + domain + state badge */}
      <div className="bg-gray-900/50 border border-gray-800 rounded-lg px-4 py-3 mb-3">
        <p className="text-sm text-gray-300">{result.input}</p>
        <div className="flex items-center gap-2 mt-1.5">
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-500 font-medium">
            {DOMAIN_LABELS[result.domain]}
          </span>
          {/* Resolution State: 0 / 1 / -1 */}
          <span className="text-[9px] px-2 py-0.5 rounded font-bold" style={{
            color: stateColor,
            backgroundColor: stateColor + "20",
            border: "1px solid " + stateColor + "40",
          }}>
            {result.resolutionState === 1 ? "1" : result.resolutionState === -1 ? "-1" : "0"} {stateLabel}
          </span>
          {result.gravityWarning && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-900/50 text-red-400 font-medium">
              GRAVITY WELL
            </span>
          )}
        </div>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        {/* Alignment bar */}
        <div className="h-1.5" style={{
          background: "linear-gradient(to right, " + CLASS_COLORS[result.alignmentClass] + " " + String((result.alignmentScore / 7) * 100) + "%, #1f2937 " + String((result.alignmentScore / 7) * 100) + "%)",
        }} />

        {/* RESOLUTION */}
        <div className="px-4 pt-4 pb-3">
          <h4 className="text-[10px] font-bold text-amber-400 tracking-widest mb-2">RESOLUTION</h4>
          <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-line">{result.resolution}</p>
        </div>

        <div className="border-t border-gray-800" />

        {/* CONFLICT */}
        <div className="px-4 py-3">
          <h4 className="text-[10px] font-bold text-red-400 tracking-widest mb-2">CONFLICT</h4>
          <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-line">{result.conflictText}</p>
        </div>

        <div className="border-t border-gray-800" />

        {/* POSSIBILITY */}
        <div className="px-4 py-3">
          <h4 className="text-[10px] font-bold text-green-400 tracking-widest mb-2">POSSIBILITY</h4>
          <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-line">{result.possibility}</p>
        </div>

        <div className="border-t border-gray-800" />

        {/* Footer: timestamp + alignment + shake again */}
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

        {/* SHAKE AGAIN button — only show when not resolved (state !== 1) */}
        {result.resolutionState !== 1 && (
          <div className="border-t border-gray-800">
            <button
              onClick={() => onShakeAgain(result.input)}
              className="w-full flex items-center justify-center gap-2 py-3 text-sm font-semibold transition-colors hover:bg-gray-800/50"
              style={{ color: stateColor }}
            >
              <RotateCcw size={14} />
              Shake Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
