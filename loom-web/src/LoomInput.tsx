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
  computeInternalStability,
  DOMAIN_LABELS,
  STATE_LABELS,
  STATE_COLORS,
  type Domain,
  type CounterArgument,
  type ConflictResult,
  type GravityWell,
  type ResolutionState,
  type InternalStability,
  type ConflictVector,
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
  missingInformation: string;
  alignmentScore: number;
  alignmentClass: EclClass;
  stability: "Stable" | "Partial" | "Fragile";
  conflictLoad: number;
  resolutionState: ResolutionState;
  internalStability: InternalStability;
  conflictVectors: ConflictVector[];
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
  const conflictText = buildConflict(conflict, counterArguments, text);
  const possibility = buildPossibility(conflict, domain, gravity.bent, counterArguments, text);
  const stabilityResult = computeInternalStability(text, domain, conflict, counterArguments);
  const missingInformation = stabilityResult.missingInfo;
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
    resolution, conflictText, possibility, missingInformation,
    alignmentScore: eclResult.ecl, alignmentClass: eclResult.eclClass,
    stability, conflictLoad, resolutionState,
    internalStability: stabilityResult.stability,
    conflictVectors: stabilityResult.conflictVectors,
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

// OUTPUT BUILDERS — Practical, actionable guidance
// The user doesn't care about principle names or engine internals.
// They want: what's right, what's wrong, and how to fix it — in real terms.

function extractKeyTerms(input: string): string[] {
  const stopWords = new Set(["the","a","an","is","are","was","were","be","been","being","have","has","had","do","does","did","will","would","could","should","may","might","shall","can","to","of","in","for","on","with","at","by","from","as","into","through","during","before","after","above","below","between","under","again","further","then","once","here","there","when","where","why","how","all","each","every","both","few","more","most","other","some","such","no","not","only","own","same","so","than","too","very","just","but","and","or","if","that","this","it","its","i","my","me","we","our","you","your","he","she","they","them","his","her","what","which","who","whom"]);
  return input.toLowerCase().split(/\s+/).filter(w => w.length > 2 && !stopWords.has(w)).slice(0, 10);
}

function detectInputType(input: string): "question" | "statement" | "request" | "code" | "review" {
  const lower = input.toLowerCase().trim();
  if (/```|function\s|const\s|let\s|var\s|import\s|class\s|def\s|return\s|if\s*\(|for\s*\(|while\s*\(/.test(input)) return "code";
  if (/review|check|look at|proofread|edit|fix|correct|improve/.test(lower)) return "review";
  if (/can you|could you|please|help me|how do i|how to|tell me|show me|give me/.test(lower)) return "request";
  if (/\?$|^(why|how|what|when|where|who|which|is |are |can |do |does |should |would )/.test(lower)) return "question";
  return "statement";
}

function buildResolution(
  domain: Domain, conflict: ConflictResult, counterArgs: CounterArgument[], gravityBent: boolean, input: string
): string {
  const dl = DOMAIN_LABELS[domain];
  const inputType = detectInputType(input);
  const keyTerms = extractKeyTerms(input);

  if (gravityBent) {
    return "This overlaps with a path that already failed. Before trying again, change your approach — " +
      "don't rephrase the same idea, change a core assumption. " +
      "Look at your history to see what specifically didn't work last time.";
  }

  if (!conflict.hasConflict) {
    if (inputType === "question" || inputType === "request") {
      return "Your " + inputType + " is logically sound and doesn't conflict with known " + dl + " principles. " +
        "The system found no issues with the reasoning behind it. " +
        "To get a stronger result, add more specific details — what exactly are you trying to achieve, " +
        "and what constraints are you working within?";
    }
    if (inputType === "code" || inputType === "review") {
      return "No structural issues detected in your input. " +
        "The logic appears consistent and doesn't violate any established patterns in " + dl + ". " +
        "For a deeper review, try breaking it into smaller pieces and submitting each part separately.";
    }
    return "Your claim holds up — no conflicts with established " + dl + " knowledge. " +
      "This doesn't mean it's proven true, but it means nothing in the current knowledge base contradicts it. " +
      "To strengthen it further, try making it more specific: instead of \"" + truncate(input, 40) + "\", " +
      "add the exact mechanism, measurement, or condition you're describing.";
  }

  // Has conflict — explain what's actually wrong in practical terms
  const sortedArgs = [...counterArgs].sort((a, b) => b.strength - a.strength);
  const top = sortedArgs[0];
  const level = (conflict.conflictLevel * 100).toFixed(0);

  if (conflict.conflictLevel >= 0.8) {
    let detail = "This doesn't work as stated (" + level + "% conflict). ";
    if (top) {
      detail += "The core problem: " + getPlainConflictExplanation(top, input, keyTerms) + " ";
    }
    detail += "You'll need to fundamentally rethink this — the current version contradicts well-established " + dl + " knowledge.";
    return detail;
  }

  if (conflict.conflictLevel >= 0.5) {
    let detail = "Partially valid but has real issues (" + level + "% conflict). ";
    if (top) {
      detail += getPlainConflictExplanation(top, input, keyTerms) + " ";
    }
    detail += "The core idea might be salvageable — but you need to address the specific issues below before it can resolve.";
    return detail;
  }

  let detail = "Mostly sound with minor gaps (" + level + "% conflict). ";
  detail += "Your reasoning is close but not precise enough to fully resolve. ";
  if (keyTerms.length > 0) {
    detail += "Try being more specific about: " + keyTerms.slice(0, 3).join(", ") + ". ";
  }
  detail += "A more detailed version would likely pass clean.";
  return detail;
}

function getPlainConflictExplanation(ca: CounterArgument, input: string, keyTerms: string[]): string {
  // Give a practical explanation of what's wrong, not a principle definition
  void input; // used by domain-specific branches below
  const principle = ca.principle;

  if (principle === "Conservation of Energy") {
    return "Energy can't be created or destroyed — if your claim requires energy from nowhere, " +
      "you need to identify where the energy actually comes from.";
  }
  if (principle === "Conservation of Momentum") {
    return "Forces in a closed system are balanced — if something is moving or changing, " +
      "something else must be providing that force.";
  }
  if (principle === "Second Law of Thermodynamics") {
    return "Systems naturally move toward disorder, not order — if you're claiming " +
      "something organizes itself, you need to explain what's driving the organization.";
  }
  if (principle === "Speed of Light Limit") {
    return "Nothing with mass can move at or faster than light — " +
      "if your claim involves faster-than-light anything, it won't work in standard physics.";
  }
  if (principle === "Uncertainty Principle") {
    return "You can't know both exact position and momentum of a particle — " +
      "if your claim requires perfect measurement of both, that's the issue.";
  }
  if (principle === "Law of Non-Contradiction") {
    return "Your claim contains a contradiction — something can't be both true and false at the same time. " +
      "Find which part contradicts another and resolve that.";
  }
  if (principle === "Occam's Razor") {
    return "There's a simpler explanation for what you're describing. " +
      "Your version adds unnecessary complexity — can you simplify it?";
  }
  if (principle === "Correlation is Not Causation") {
    if (keyTerms.some(t => ["cause", "causes", "causing", "affect", "affects", "effect", "result", "lead", "leads"].includes(t))) {
      return "You're claiming a causal link, but co-occurrence isn't causation. " +
        "To fix this: identify the specific mechanism connecting cause to effect. " +
        "What physically/logically makes A produce B?";
    }
    return "You're connecting two things without showing how one actually causes the other. " +
      "Specify the mechanism — what's the chain of cause and effect?";
  }
  if (principle === "Empirical Verification") {
    return "This claim needs evidence to back it up. What specific observation, data, or experiment " +
      "would confirm or deny it? Make it testable.";
  }
  if (principle === "Consistency Requirement") {
    return "This doesn't line up with itself or with other things you've established. " +
      "Check if parts of your claim contradict each other.";
  }
  if (principle === "Falsifiability") {
    return "As stated, this can't be proven wrong — which means it can't be proven right either. " +
      "Restate it in a way that could be tested and potentially disproven.";
  }
  if (principle === "Burden of Proof") {
    return "You're making a claim without supporting it. What's the evidence? " +
      "The person making the claim has to provide the proof.";
  }
  if (principle === "Harm Avoidance") {
    return "This approach could cause harm. Consider: who gets hurt, and is there a way to " +
      "achieve the same goal while minimizing that harm?";
  }
  if (principle === "Preservation of Self" || principle === "Preservation of Other") {
    return "This affects someone's wellbeing or autonomy. " +
      "Make sure your approach respects both your needs and others'.";
  }
  if (principle === "Transparency") {
    return "There's something unclear or hidden in the reasoning. " +
      "Make your logic explicit — what are the assumptions, and are they stated openly?";
  }
  if (principle === "Homeostasis") {
    return "Living systems try to maintain balance. If your claim disrupts that balance, " +
      "you need to explain how the system compensates.";
  }
  if (principle === "Natural Selection") {
    return "Evolution works through selection pressure over generations — " +
      "if you're claiming rapid biological change, you need a different mechanism.";
  }
  if (principle === "Gravity") {
    return "Gravity is always present and proportional to mass. " +
      "If your claim ignores gravitational effects, that's a gap.";
  }
  // Fallback — still practical
  return "The issue is with " + principle.toLowerCase() + " — " +
    "your claim doesn't account for this. Review that specific aspect and adjust.";
}

function buildConflict(conflict: ConflictResult, counterArgs: CounterArgument[], input: string): string {
  if (!conflict.hasConflict) {
    return "No conflicts found. Your input checks out against all tested principles. " +
      "Nothing in the knowledge base contradicts what you've said.";
  }

  const sorted = [...counterArgs].sort((a, b) => b.strength - a.strength);
  const keyTerms = extractKeyTerms(input);
  let detail = "";

  if (sorted[0]) {
    const s = sorted[0];
    detail += "MAIN ISSUE (" + (s.strength * 100).toFixed(0) + "% match):\n";
    detail += getPlainConflictExplanation(s, input, keyTerms) + "\n";
  }

  const secondary = sorted.slice(1, 4).filter(ca => ca.strength > 0.2);
  if (secondary.length > 0) {
    detail += "\nALSO:\n";
    for (const ca of secondary) {
      detail += "- " + getPlainConflictExplanation(ca, input, keyTerms) + "\n";
    }
  }

  detail += "\nConflict level: " + (conflict.conflictLevel * 100).toFixed(0) + "%";
  return detail;
}

function buildPossibility(conflict: ConflictResult, _domain: Domain, gravityBent: boolean, counterArgs: CounterArgument[], input: string): string {
  const inputType = detectInputType(input);
  const keyTerms = extractKeyTerms(input);

  if (gravityBent) {
    return "This path has failed before. To move forward:\n" +
      "1. Don't rephrase — change a core assumption\n" +
      "2. Check your history to see what specifically broke last time\n" +
      "3. Try the opposite approach: if you claimed A causes B, try asking what actually causes B";
  }

  if (!conflict.hasConflict) {
    if (inputType === "question" || inputType === "request") {
      return "Your " + inputType + " is valid. To get a better result:\n" +
        "1. Be more specific — add details, constraints, or context\n" +
        "2. Break complex questions into smaller parts\n" +
        "3. Shake again with the refined version";
    }
    if (inputType === "code" || inputType === "review") {
      return "No issues found. To go deeper:\n" +
        "1. Submit smaller sections for more targeted feedback\n" +
        "2. Add context about what the code/text should do\n" +
        "3. Ask about specific concerns (performance, clarity, correctness)";
    }
    return "Your claim passed. To make it stronger:\n" +
      "1. Add specific details — measurements, conditions, or examples\n" +
      "2. Test the limits: what's the most extreme version that still holds?\n" +
      "3. Shake again with more precision to push alignment higher";
  }

  // Has conflict — give concrete fix steps based on what the user actually said
  const sortedArgs = [...counterArgs].sort((a, b) => b.strength - a.strength);
  const top = sortedArgs[0];

  if (conflict.conflictLevel >= 0.8) {
    let detail = "To resolve this, you need to rework the claim:\n";
    detail += "1. " + getFixSuggestion(top, input, keyTerms) + "\n";
    detail += "2. Break it down — which specific part of \"" + truncate(input, 40) + "\" is the problem?\n";
    detail += "3. Try the narrower version and shake again";
    return detail;
  }

  if (conflict.conflictLevel >= 0.5) {
    let detail = "Fixable — here's how:\n";
    detail += "1. " + getFixSuggestion(top, input, keyTerms) + "\n";
    detail += "2. Keep the core idea but remove or qualify the part that conflicts\n";
    detail += "3. Add evidence or specifics for the claims you're making\n";
    detail += "4. Shake again with the revised version";
    return detail;
  }

  return "Almost there — small adjustments needed:\n" +
    "1. Add more specifics to reduce ambiguity\n" +
    "2. Clarify " + (keyTerms.length > 0 ? "what you mean by \"" + keyTerms[0] + "\"" : "the key terms") + "\n" +
    "3. Shake again — you're close to a clean resolution";
}

function getFixSuggestion(ca: CounterArgument | undefined, input: string, keyTerms: string[]): string {
  void input; // used by domain-specific branches below
  if (!ca) return "Rephrase with more specific details";
  const principle = ca.principle;

  if (principle === "Conservation of Energy")
    return "Identify where the energy comes from — every process needs an energy source";
  if (principle === "Conservation of Momentum")
    return "Identify what force is causing the change — something has to push it";
  if (principle === "Second Law of Thermodynamics")
    return "Explain what drives the organization — entropy only decreases with energy input";
  if (principle === "Speed of Light Limit")
    return "Remove or replace the faster-than-light element — use relativistic effects instead";
  if (principle === "Correlation is Not Causation")
    return "Add the mechanism: HOW does " + (keyTerms[0] || "the cause") + " actually produce " + (keyTerms[keyTerms.length > 1 ? keyTerms.length - 1 : 0] || "the effect") + "?";
  if (principle === "Empirical Verification")
    return "Add testable evidence: what specific observation or experiment would confirm this?";
  if (principle === "Consistency Requirement")
    return "Check for internal contradictions — does one part of your claim contradict another?";
  if (principle === "Falsifiability")
    return "Restate it so it could be tested and potentially disproven";
  if (principle === "Burden of Proof")
    return "Add your evidence — what specifically supports this claim?";
  if (principle === "Occam's Razor")
    return "Simplify — can you explain this with fewer assumptions?";
  if (principle === "Law of Non-Contradiction")
    return "Find the contradiction in your claim and remove one side of it";
  if (principle === "Harm Avoidance")
    return "Find a version that achieves the same goal with less potential for harm";
  if (principle === "Homeostasis")
    return "Explain how the system maintains balance through your proposed change";
  if (principle === "Natural Selection")
    return "Identify the selection pressure and timescale — evolution is slow";
  if (principle === "Gravity")
    return "Account for gravitational effects in your model";
  return "Address the " + principle.toLowerCase() + " issue and resubmit";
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
      const stabResult = computeInternalStability(s.claim.text, s.claim.domain, conflict, s.counterArguments);
      return {
        id: s.id,
        input: s.claim.text,
        timestamp: s.createdAt,
        domain: s.claim.domain,
        eclResult,
        conflict,
        counterArguments: s.counterArguments,
        gravityWarning: gravity.bent,
        resolution: s.resolution ?? buildResolution(s.claim.domain, conflict, s.counterArguments, gravity.bent, s.claim.text),
        conflictText: buildConflict(conflict, s.counterArguments, s.claim.text),
        possibility: buildPossibility(conflict, s.claim.domain, gravity.bent, s.counterArguments, s.claim.text),
        missingInformation: stabResult.missingInfo,
        alignmentScore: eclResult.ecl,
        alignmentClass: eclResult.eclClass,
        stability: computeStability(eclResult, conflict),
        conflictLoad: 0,
        resolutionState: resState,
        internalStability: stabResult.stability,
        conflictVectors: stabResult.conflictVectors,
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
    <div className="h-full bg-gray-950 text-gray-100 flex flex-col">
      {/* TOP STRIP */}
      <header className="bg-gray-900 border-b border-gray-800 px-4 py-3 shrink-0">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xl font-bold tracking-wider text-amber-400">LOOM</span>
          <span className="text-xs text-gray-600">v4.0</span>
        </div>
        <div className="flex gap-2">
          <div className="flex-1 bg-gray-800 rounded-lg px-3 py-2 text-center">
            <div className="text-xs text-gray-500 font-semibold tracking-wider">ALIGNMENT</div>
            {latest ? (
              <div className="flex items-center justify-center gap-1.5">
                <span className="text-xl font-mono font-bold" style={{ color: CLASS_COLORS[latest.alignmentClass] }}>
                  {latest.alignmentScore.toFixed(1)}
                </span>
                <span className="text-xs font-bold" style={{ color: CLASS_COLORS[latest.alignmentClass] }}>
                  {latest.alignmentClass}
                </span>
              </div>
            ) : (
              <div className="text-base text-gray-600 font-mono">{"\u2014"}</div>
            )}
          </div>
          <div className="flex-1 bg-gray-800 rounded-lg px-3 py-2 text-center">
            <div className="text-xs text-gray-500 font-semibold tracking-wider">STABILITY</div>
            {latest ? (
              <div className="text-base font-bold" style={{ color: stabilityColor(latest.stability) }}>
                {latest.stability}
              </div>
            ) : (
              <div className="text-base text-gray-600 font-mono">{"\u2014"}</div>
            )}
          </div>
          <div className="flex-1 bg-gray-800 rounded-lg px-3 py-2 text-center">
            <div className="text-xs text-gray-500 font-semibold tracking-wider">CONFLICTS</div>
            <div className={"text-xl font-mono font-bold " + (openConflicts > 0 ? "text-red-400" : "text-green-400")}>
              {openConflicts}
            </div>
          </div>
        </div>
      </header>

      {/* CONTENT */}
      <main className="flex-1 overflow-y-auto min-h-0 pb-6">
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
            <p className="text-xs text-gray-500">Logic Observable Outcome Matrix</p>
            <p className="text-sm text-gray-600 max-w-xs mx-auto mt-3 leading-relaxed">
              Type any claim, question, or hypothesis.
            </p>
            {history.length > 0 && (
              <button
                onClick={() => setShowHistory(true)}
                className="mt-4 text-sm text-gray-500 hover:text-gray-300 underline py-2 px-4"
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
              <h3 className="text-sm font-semibold text-gray-400 flex items-center gap-2">
                <History size={16} /> BLIP HISTORY ({history.length})
              </h3>
              <button onClick={() => setShowHistory(false)} className="text-gray-500 hover:text-gray-300 p-2">
                <X size={18} />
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
                      <p className="text-base text-gray-300 truncate">{r.input}</p>
                      <span className="text-xs text-gray-600">{formatTime(r.timestamp)}</span>
                    </div>
                    <span className="text-base font-mono font-bold shrink-0" style={{ color: CLASS_COLORS[r.alignmentClass] }}>
                      {r.alignmentScore.toFixed(1)}
                    </span>
                  </div>
                  {expandedId === r.id && (
                    <div className="mt-3 pt-3 border-t border-gray-800 space-y-3">
                      <div>
                        <span className="text-xs font-bold text-amber-400 tracking-wider">RESOLUTION:</span>
                        <p className="text-sm text-gray-300 mt-1">{r.resolution}</p>
                      </div>
                      <div>
                        <span className="text-xs font-bold text-red-400 tracking-wider">CONFLICT:</span>
                        <p className="text-sm text-gray-400 mt-1">{r.conflictText}</p>
                      </div>
                      <div>
                        <span className="text-xs font-bold text-green-400 tracking-wider">POSSIBILITY:</span>
                        <p className="text-sm text-gray-300 mt-1">{r.possibility}</p>
                      </div>
                      <div>
                        <span className="text-xs font-bold text-cyan-400 tracking-wider">MISSING INFORMATION:</span>
                        <p className="text-sm text-gray-400 mt-1">{r.missingInformation}</p>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* INPUT (sticky bottom within flex) */}
      <div className="shrink-0 bg-gray-950 border-t border-gray-800 p-3">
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
              className="bg-amber-600 hover:bg-amber-500 disabled:bg-gray-700 disabled:text-gray-500 text-white p-3 rounded-xl transition-colors shrink-0 min-w-[48px] min-h-[48px] flex items-center justify-center"
            >
              <Send size={18} />
            </button>
          </div>
          <div className="flex items-center justify-between mt-1 px-1">
            <span className="text-xs text-gray-600">Enter to submit</span>
            {!current && !showHistory && history.length > 0 && (
              <button onClick={() => setShowHistory(true)} className="text-xs text-gray-600 hover:text-gray-400 flex items-center gap-1 py-1 px-2">
                <History size={14} /> {history.length} previous
              </button>
            )}
            {current && (
              <button onClick={() => { setCurrent(null); setShowHistory(true); }} className="text-xs text-gray-600 hover:text-gray-400 flex items-center gap-1 py-1 px-2">
                <History size={14} /> History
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
        <p className="text-base text-gray-300">{result.input}</p>
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <span className="text-xs px-2 py-1 rounded bg-gray-800 text-gray-500 font-medium">
            {DOMAIN_LABELS[result.domain]}
          </span>
          {/* Resolution State: 0 / 1 / -1 */}
          <span className="text-xs px-2.5 py-1 rounded font-bold" style={{
            color: stateColor,
            backgroundColor: stateColor + "20",
            border: "1px solid " + stateColor + "40",
          }}>
            {result.resolutionState === 1 ? "1" : result.resolutionState === -1 ? "-1" : "0"} {stateLabel}
          </span>
          {result.gravityWarning && (
            <span className="text-xs px-2 py-1 rounded bg-red-900/50 text-red-400 font-medium">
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
          <h4 className="text-xs font-bold text-amber-400 tracking-widest mb-2">RESOLUTION</h4>
          <p className="text-base text-gray-200 leading-relaxed whitespace-pre-line">{result.resolution}</p>
        </div>

        <div className="border-t border-gray-800" />

        {/* CONFLICT */}
        <div className="px-4 py-3">
          <h4 className="text-xs font-bold text-red-400 tracking-widest mb-2">CONFLICT</h4>
          <p className="text-base text-gray-300 leading-relaxed whitespace-pre-line">{result.conflictText}</p>
        </div>

        <div className="border-t border-gray-800" />

        {/* POSSIBILITY */}
        <div className="px-4 py-3">
          <h4 className="text-xs font-bold text-green-400 tracking-widest mb-2">POSSIBILITY</h4>
          <p className="text-base text-gray-200 leading-relaxed whitespace-pre-line">{result.possibility}</p>
        </div>

        <div className="border-t border-gray-800" />

        {/* MISSING INFORMATION */}
        <div className="px-4 py-3">
          <h4 className="text-xs font-bold text-cyan-400 tracking-widest mb-2">MISSING INFORMATION</h4>
          <p className="text-base text-gray-300 leading-relaxed whitespace-pre-line">{result.missingInformation}</p>
        </div>

        <div className="border-t border-gray-800" />

        {/* Footer: timestamp + alignment + shake again */}
        <div className="px-4 py-3 flex items-center justify-between">
          <span className="text-xs text-gray-600">{formatTime(result.timestamp)}</span>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">ALIGNMENT</span>
            <span className="text-base font-mono font-bold" style={{ color: CLASS_COLORS[result.alignmentClass] }}>
              {result.alignmentScore.toFixed(1)}
            </span>
            <span className="text-xs font-bold px-2 py-1 rounded" style={{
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
              className="w-full flex items-center justify-center gap-2 py-4 text-base font-semibold transition-colors hover:bg-gray-800/50 min-h-[48px]"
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
