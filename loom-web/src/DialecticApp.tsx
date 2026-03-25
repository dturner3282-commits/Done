import { useState, useEffect, useCallback } from "react";
import {
  type DialecticalSession,
  type GravityWell,
  type Domain,
  type TurnRole,
  type SessionStatus,
  createSession,
  addTurn,
  resolveSession,
  contradictSession,
  abandonSession,
  createGravityWell,
  increaseWellMass,
  computeGravityEffect,
  generateCounterArguments,
  evaluateConflict,
  DOMAIN_LABELS,
  DOMAIN_ICONS,
  STATE_LABELS,
  STATE_COLORS,
  STATUS_COLORS,
  WELL_STATUS_COLORS,
} from "./lib/resolution-engine";
import {
  saveSession,
  getAllSessions,
  deleteSession,
  saveWell,
  getAllWells,
  deleteWell,
} from "./lib/dialectic-storage";
import {
  Atom,
  Brain,
  Shield,
  HeartPulse,
  Calculator,
  Globe,
  Code,
  Smartphone,
  FlaskConical,
  ClipboardList,
  Send,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Trash2,
  Plus,
  History,
  Map,
  MessageSquare,
} from "lucide-react";

// ── Types ──────────────────────────────────────────────
type DScreen =
  | "propose"
  | "dialectic"
  | "sessions"
  | "session-detail"
  | "wells"
  | "well-detail";

// ── Helpers ────────────────────────────────────────────
function formatDate(ts: number): string {
  return new Date(ts).toLocaleString();
}

function getDomainIcon(domain: Domain) {
  const iconProps = { size: 16, className: "inline-block" };
  switch (DOMAIN_ICONS[domain]) {
    case "atom": return <Atom {...iconProps} />;
    case "brain": return <Brain {...iconProps} />;
    case "shield": return <Shield {...iconProps} />;
    case "heart-pulse": return <HeartPulse {...iconProps} />;
    case "calculator": return <Calculator {...iconProps} />;
    case "globe": return <Globe {...iconProps} />;
    case "code": return <Code {...iconProps} />;
    case "smartphone": return <Smartphone {...iconProps} />;
    case "flask": return <FlaskConical {...iconProps} />;
    case "clipboard": return <ClipboardList {...iconProps} />;
    default: return <Globe {...iconProps} />;
  }
}

function stateIcon(state: number): string {
  if (state === 1) return "1";
  if (state === -1) return "-1";
  return "0";
}

function statusBadge(status: SessionStatus) {
  return (
    <span
      className="px-2 py-0.5 rounded text-xs font-bold uppercase"
      style={{
        backgroundColor: `${STATUS_COLORS[status]}20`,
        color: STATUS_COLORS[status],
      }}
    >
      {status}
    </span>
  );
}

// ── Main Component ─────────────────────────────────────
export default function DialecticApp() {
  const [screen, setScreen] = useState<DScreen>("propose");
  const [sessions, setSessions] = useState<DialecticalSession[]>([]);
  const [wells, setWells] = useState<GravityWell[]>([]);
  const [currentSession, setCurrentSession] = useState<DialecticalSession | null>(null);
  const [selectedSession, setSelectedSession] = useState<DialecticalSession | null>(null);
  const [selectedWell, setSelectedWell] = useState<GravityWell | null>(null);
  const [claimText, setClaimText] = useState("");
  const [selectedDomain, setSelectedDomain] = useState<Domain | undefined>(undefined);
  const [userInput, setUserInput] = useState("");

  const loadSessions = useCallback(async () => {
    const s = await getAllSessions();
    setSessions(s);
  }, []);

  const loadWells = useCallback(async () => {
    const w = await getAllWells();
    setWells(w);
  }, []);

  useEffect(() => {
    loadSessions();
    loadWells();
  }, [loadSessions, loadWells]);

  // ── Navigation ──
  function goPropose() {
    setClaimText("");
    setSelectedDomain(undefined);
    setCurrentSession(null);
    setUserInput("");
    setScreen("propose");
  }

  function goSessions() {
    loadSessions();
    setScreen("sessions");
  }

  function goWells() {
    loadWells();
    setScreen("wells");
  }

  function goSessionDetail(session: DialecticalSession) {
    setSelectedSession(session);
    setScreen("session-detail");
  }

  function goWellDetail(well: GravityWell) {
    setSelectedWell(well);
    setScreen("well-detail");
  }

  // ── Actions ──
  async function handleStartDialectic() {
    if (!claimText.trim()) return;
    const session = createSession(claimText.trim(), selectedDomain);

    // Check gravity wells for nearby dead ends
    const gravityEffect = computeGravityEffect(wells, claimText.trim(), session.claim.domain);
    if (gravityEffect.bent) {
      // Warn but still allow — the user might have a new angle
      const warningTurn = {
        id: `turn-${Date.now().toString(36)}-warn`,
        role: "standard" as TurnRole,
        text: `Warning: This claim is near ${gravityEffect.nearbyWells.length} gravity well(s) (previous dead ends). Total gravity: ${gravityEffect.totalGravity.toFixed(2)}. Previous attempts in this area failed. Proceed with caution or try a different angle.`,
        timestamp: Date.now(),
      };
      session.turns.push(warningTurn);
    }

    // Add initial counter-arguments as standard turns
    if (session.counterArguments.length > 0) {
      const counterText = session.counterArguments
        .slice(0, 3) // Top 3 counter-arguments
        .map((ca, i) => `${i + 1}. [${ca.principle}] ${ca.text}`)
        .join("\n\n");

      const conflict = evaluateConflict(claimText.trim(), session.counterArguments);

      const standardTurn = {
        id: `turn-${Date.now().toString(36)}-1`,
        role: "standard" as TurnRole,
        text: `Domain: ${DOMAIN_LABELS[session.claim.domain]}\nConflict Level: ${(conflict.conflictLevel * 100).toFixed(0)}%\n\n${counterText}\n\n${conflict.suggestion}`,
        timestamp: Date.now(),
      };
      session.turns.push(standardTurn);
    }

    await saveSession(session);
    setCurrentSession(session);
    setScreen("dialectic");
    await loadSessions();
  }

  async function handleUserRespond() {
    if (!userInput.trim() || !currentSession) return;

    // Add user turn
    let updated = addTurn(currentSession, "user", userInput.trim());

    // Generate new counter-arguments based on user's response
    const newCounters = generateCounterArguments(userInput.trim(), updated.claim.domain);
    const conflict = evaluateConflict(userInput.trim(), newCounters);

    // Add standard response
    if (newCounters.length > 0) {
      const counterText = newCounters
        .slice(0, 2)
        .map((ca, i) => `${i + 1}. [${ca.principle}] ${ca.text}`)
        .join("\n\n");

      const responseText = `Conflict Level: ${(conflict.conflictLevel * 100).toFixed(0)}%\n\n${counterText}\n\n${conflict.suggestion}`;
      updated = addTurn(updated, "standard", responseText);
    }

    await saveSession(updated);
    setCurrentSession(updated);
    setUserInput("");
    await loadSessions();
  }

  async function handleResolve() {
    if (!currentSession) return;
    const resolutionText = userInput.trim() || "Resolution reached through dialectical process.";
    const resolved = resolveSession(currentSession, resolutionText);
    await saveSession(resolved);
    setCurrentSession(resolved);
    setUserInput("");
    await loadSessions();
  }

  async function handleContradict() {
    if (!currentSession) return;
    const constraintNote = userInput.trim() || "Contradiction found — no resolution possible on this path.";

    // Create gravity well
    const well = createGravityWell(currentSession, constraintNote);

    // Check if a similar well exists and increase its mass instead
    const existingWells = await getAllWells();
    const claimWords = currentSession.claim.text.toLowerCase().split(/\s+/);
    const similarWell = existingWells.find((w) => {
      if (w.domain !== currentSession.claim.domain || w.status !== "ACTIVE") return false;
      const wellWords = w.claim.toLowerCase().split(/\s+/);
      const overlap = wellWords.filter((ww) =>
        claimWords.some((cw) => cw.includes(ww) || ww.includes(cw))
      ).length;
      const similarity = overlap / Math.max(wellWords.length, 1);
      return similarity > 0.3;
    });

    let wellId: string;
    if (similarWell) {
      const increased = increaseWellMass(similarWell, currentSession.id, 0.2);
      await saveWell(increased);
      wellId = increased.id;
    } else {
      await saveWell(well);
      wellId = well.id;
    }

    const contradicted = contradictSession(currentSession, constraintNote, wellId);
    await saveSession(contradicted);
    setCurrentSession(contradicted);
    setUserInput("");
    await loadSessions();
    await loadWells();
  }

  async function handleAbandon() {
    if (!currentSession) return;
    const abandoned = abandonSession(currentSession);
    await saveSession(abandoned);
    setCurrentSession(null);
    goSessions();
    await loadSessions();
  }

  async function handleDeleteSession(id: string) {
    await deleteSession(id);
    await loadSessions();
    if (screen === "session-detail") goSessions();
  }

  async function handleDeleteWell(id: string) {
    await deleteWell(id);
    await loadWells();
    if (screen === "well-detail") goWells();
  }

  async function handleResolveWell(well: GravityWell) {
    const resolved: GravityWell = { ...well, status: "RESOLVED", updatedAt: Date.now() };
    await saveWell(resolved);
    await loadWells();
    if (selectedWell?.id === well.id) setSelectedWell(resolved);
  }

  // ── Render ──
  return (
    <div className="flex-1 overflow-y-auto">
      {screen === "propose" && (
        <ProposeScreen
          claimText={claimText}
          setClaimText={setClaimText}
          selectedDomain={selectedDomain}
          setSelectedDomain={setSelectedDomain}
          onStart={handleStartDialectic}
          wells={wells}
        />
      )}
      {screen === "dialectic" && currentSession && (
        <DialecticScreen
          session={currentSession}
          userInput={userInput}
          setUserInput={setUserInput}
          onRespond={handleUserRespond}
          onResolve={handleResolve}
          onContradict={handleContradict}
          onAbandon={handleAbandon}
          onBack={goSessions}
        />
      )}
      {screen === "sessions" && (
        <SessionsScreen
          sessions={sessions}
          onSelect={goSessionDetail}
          onNew={goPropose}
          onDelete={handleDeleteSession}
          onResume={(s) => { setCurrentSession(s); setScreen("dialectic"); }}
        />
      )}
      {screen === "session-detail" && selectedSession && (
        <SessionDetailScreen
          session={selectedSession}
          onBack={goSessions}
          onDelete={handleDeleteSession}
          onResume={(s) => { setCurrentSession(s); setScreen("dialectic"); }}
        />
      )}
      {screen === "wells" && (
        <WellsScreen
          wells={wells}
          onSelect={goWellDetail}
          onDelete={handleDeleteWell}
        />
      )}
      {screen === "well-detail" && selectedWell && (
        <WellDetailScreen
          well={selectedWell}
          onBack={goWells}
          onDelete={handleDeleteWell}
          onResolve={handleResolveWell}
        />
      )}

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-gray-900 border-t border-gray-800 px-2 py-2 flex justify-around">
        <button
          onClick={goPropose}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded transition-colors ${
            screen === "propose" || screen === "dialectic" ? "text-violet-400" : "text-gray-500"
          }`}
        >
          <MessageSquare size={18} />
          <span className="text-xs">Dialectic</span>
        </button>
        <button
          onClick={goSessions}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded transition-colors ${
            screen === "sessions" || screen === "session-detail" ? "text-violet-400" : "text-gray-500"
          }`}
        >
          <History size={18} />
          <span className="text-xs">Sessions ({sessions.length})</span>
        </button>
        <button
          onClick={goWells}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded transition-colors ${
            screen === "wells" || screen === "well-detail" ? "text-violet-400" : "text-gray-500"
          }`}
        >
          <Map size={18} />
          <span className="text-xs">Wells ({wells.length})</span>
        </button>
      </nav>
    </div>
  );
}

// ── Screen: Propose ────────────────────────────────────
function ProposeScreen({
  claimText,
  setClaimText,
  selectedDomain,
  setSelectedDomain,
  onStart,
  wells,
}: {
  claimText: string;
  setClaimText: (v: string) => void;
  selectedDomain: Domain | undefined;
  setSelectedDomain: (v: Domain | undefined) => void;
  onStart: () => void;
  wells: GravityWell[];
}) {
  const domains: Domain[] = ["physics", "logic", "ethics", "biology", "mathematics", "general", "coding", "devices", "stem", "organizational"];
  const activeWells = wells.filter((w) => w.status === "ACTIVE");

  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="mt-6 mb-4">
        <h2 className="text-lg font-semibold text-violet-400 mb-1">PROPOSE A CLAIM</h2>
        <p className="text-sm text-gray-500">
          State your hypothesis, logic, or claim. The system will counter-argue using standard/accepted knowledge to find resolution or identify contradictions.
        </p>
      </div>

      {/* Claim Input */}
      <textarea
        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-violet-500 resize-none"
        rows={5}
        placeholder="What do you believe? What logic are you testing?"
        value={claimText}
        onChange={(e) => setClaimText(e.target.value)}
        autoFocus
      />

      {/* Domain Selection (Optional) */}
      <div className="mt-4">
        <h3 className="text-xs font-semibold text-gray-500 mb-2">DOMAIN (auto-detected if not selected)</h3>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedDomain(undefined)}
            className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
              selectedDomain === undefined
                ? "bg-violet-600 text-white"
                : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            }`}
          >
            Auto
          </button>
          {domains.map((d) => (
            <button
              key={d}
              onClick={() => setSelectedDomain(d)}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors flex items-center gap-1 ${
                selectedDomain === d
                  ? "bg-violet-600 text-white"
                  : "bg-gray-800 text-gray-400 hover:bg-gray-700"
              }`}
            >
              {getDomainIcon(d)}
              {DOMAIN_LABELS[d]}
            </button>
          ))}
        </div>
      </div>

      {/* Active Gravity Wells Warning */}
      {activeWells.length > 0 && (
        <div className="mt-4 bg-red-950 border border-red-900 rounded-lg p-3">
          <h3 className="text-xs font-semibold text-red-400 mb-1 flex items-center gap-1">
            <AlertTriangle size={12} />
            ACTIVE GRAVITY WELLS ({activeWells.length})
          </h3>
          <p className="text-xs text-red-300 mb-2">
            These are known dead ends from previous sessions. The system will warn you if your claim is near one.
          </p>
          <div className="space-y-1">
            {activeWells.slice(0, 3).map((w) => (
              <div key={w.id} className="text-xs text-red-400 truncate">
                Mass {w.mass.toFixed(1)} — {w.claim}
              </div>
            ))}
            {activeWells.length > 3 && (
              <div className="text-xs text-red-500">+{activeWells.length - 3} more</div>
            )}
          </div>
        </div>
      )}

      {/* Start Button */}
      <button
        onClick={onStart}
        disabled={!claimText.trim()}
        className="mt-6 w-full bg-violet-600 hover:bg-violet-500 disabled:bg-gray-700 disabled:text-gray-500 text-white font-semibold py-3 rounded-lg transition-colors"
      >
        Begin Dialectic
      </button>

      {/* Explanation */}
      <div className="mt-6 p-4 bg-gray-900 rounded-lg border border-gray-800">
        <h3 className="text-sm font-semibold text-gray-400 mb-2">HOW IT WORKS</h3>
        <div className="space-y-2 text-xs text-gray-500">
          <p><span className="text-yellow-400 font-bold">0</span> = Unresolved — your claim is in superposition (Schrodinger's cat)</p>
          <p><span className="text-green-400 font-bold">1</span> = Resolved — your logic and standard knowledge align (box opened)</p>
          <p><span className="text-red-400 font-bold">-1</span> = Contradiction — dead end recorded as gravity well</p>
        </div>
      </div>
    </div>
  );
}

// ── Screen: Dialectic (Active Session) — TRI-VIEW ─────────
// Three panels: Your Logic | Domain Logic | Resolution Status
function DialecticScreen({
  session,
  userInput,
  setUserInput,
  onRespond,
  onResolve,
  onContradict,
  onAbandon,
  onBack,
}: {
  session: DialecticalSession;
  userInput: string;
  setUserInput: (v: string) => void;
  onRespond: () => void;
  onResolve: () => void;
  onContradict: () => void;
  onAbandon: () => void;
  onBack: () => void;
}) {
  const isActive = session.status === "active";
  const userTurns = session.turns.filter((t) => t.role === "user");
  const standardTurns = session.turns.filter((t) => t.role === "standard");
  const conflictLevel = session.counterArguments.length > 0
    ? Math.min(1.0, session.counterArguments.reduce((s, c) => s + c.strength, 0) / session.counterArguments.length)
    : 0;
  const turnsTotal = session.turns.length;

  return (
    <div className="p-3 max-w-2xl mx-auto pb-20">
      {/* Header */}
      <div className="mt-2 mb-3">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-violet-400">TRI-VIEW DIALECTIC</h2>
            {statusBadge(session.status)}
          </div>
          <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-300 underline">
            Back
          </button>
        </div>
      </div>

      {/* ── TRI-VIEW PANELS ── */}
      <div className="space-y-3 mb-4">

        {/* Panel 1: YOUR LOGIC (Chaos / Superposition) */}
        <div className="bg-violet-950/50 border border-violet-800 rounded-lg p-3">
          <h3 className="text-xs font-bold text-violet-400 uppercase tracking-wider mb-2 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-violet-500 inline-block" />
            YOUR LOGIC (Superposition)
          </h3>
          <div className="text-sm text-violet-200 mb-2 font-medium">
            &quot;{session.claim.text}&quot;
          </div>
          {userTurns.length > 1 && (
            <div className="space-y-1.5 mt-2 border-t border-violet-800/50 pt-2">
              {userTurns.slice(1).map((turn) => (
                <div key={turn.id} className="text-xs text-violet-300/80 pl-2 border-l-2 border-violet-700">
                  {turn.text}
                </div>
              ))}
            </div>
          )}
          <div className="text-xs text-violet-500 mt-2">
            {userTurns.length} input{userTurns.length !== 1 ? "s" : ""} submitted
          </div>
        </div>

        {/* Panel 2: DOMAIN LOGIC (Standard / Observed) */}
        <div className="bg-blue-950/50 border border-blue-800 rounded-lg p-3">
          <h3 className="text-xs font-bold text-blue-400 uppercase tracking-wider mb-2 flex items-center gap-1">
            {getDomainIcon(session.claim.domain)}
            DOMAIN: {DOMAIN_LABELS[session.claim.domain]} (Observed State)
          </h3>
          {session.counterArguments.length > 0 ? (
            <div className="space-y-2">
              {session.counterArguments.map((ca, i) => (
                <div key={i} className="bg-blue-950/80 rounded p-2 border border-blue-900/50">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-blue-300">{ca.principle}</span>
                    <span className="text-xs px-1.5 py-0.5 rounded bg-blue-900 text-blue-400 font-mono">
                      {(ca.strength * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="text-xs text-blue-200/70">{ca.text}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-blue-500 italic">No domain counter-arguments found.</p>
          )}
          {standardTurns.length > 0 && (
            <div className="space-y-1.5 mt-2 border-t border-blue-800/50 pt-2">
              {standardTurns.map((turn) => (
                <div key={turn.id} className="text-xs text-blue-300/80 pl-2 border-l-2 border-blue-700">
                  {turn.text}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Panel 3: RESOLUTION STATUS (Alignment / Where You're Missing) */}
        <div
          className={`border rounded-lg p-3 ${
            session.state === 1
              ? "bg-green-950/50 border-green-800"
              : session.state === -1
              ? "bg-red-950/50 border-red-800"
              : "bg-yellow-950/30 border-yellow-800/50"
          }`}
        >
          <h3
            className={`text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-1 ${
              session.state === 1
                ? "text-green-400"
                : session.state === -1
                ? "text-red-400"
                : "text-yellow-400"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full inline-block ${
                session.state === 1
                  ? "bg-green-500"
                  : session.state === -1
                  ? "bg-red-500"
                  : "bg-yellow-500 animate-pulse"
              }`}
            />
            RESOLUTION: {stateIcon(session.state)} {STATE_LABELS[session.state]}
          </h3>

          {/* Status metrics */}
          <div className="grid grid-cols-3 gap-2 mb-2">
            <div className="bg-gray-900/50 rounded p-2 text-center">
              <div className="text-xs text-gray-500">Conflict</div>
              <div
                className="text-sm font-bold font-mono"
                style={{
                  color: conflictLevel > 0.7 ? "#dc2626" : conflictLevel > 0.4 ? "#eab308" : "#22c55e",
                }}
              >
                {(conflictLevel * 100).toFixed(0)}%
              </div>
            </div>
            <div className="bg-gray-900/50 rounded p-2 text-center">
              <div className="text-xs text-gray-500">Turns</div>
              <div className="text-sm font-bold font-mono text-gray-300">{turnsTotal}</div>
            </div>
            <div className="bg-gray-900/50 rounded p-2 text-center">
              <div className="text-xs text-gray-500">Principles</div>
              <div className="text-sm font-bold font-mono text-gray-300">
                {session.counterArguments.length}
              </div>
            </div>
          </div>

          {/* What's missing / alignment gaps */}
          {session.state === 0 && (
            <div className="text-xs text-yellow-400/80 bg-yellow-950/30 rounded p-2">
              <span className="font-semibold">GAPS:</span>{" "}
              {conflictLevel > 0.5
                ? "Strong disagreement with domain principles. Address the counter-arguments or refine your claim to narrow the gap."
                : conflictLevel > 0.2
                ? "Some tension remains. Your logic partially aligns but needs further specificity to reach resolution."
                : "Low conflict detected. You may be close to resolution — consider accepting if aligned."}
            </div>
          )}

          {/* Resolution banner */}
          {session.state === 1 && session.resolution && (
            <div className="mt-2">
              <div className="flex items-center gap-1 mb-1">
                <CheckCircle2 size={12} className="text-green-400" />
                <span className="text-xs font-semibold text-green-400">BOX OPENED — ALIGNED</span>
              </div>
              <p className="text-sm text-green-300">{session.resolution}</p>
              {session.eclScore && (
                <div className="mt-1 text-xs text-green-500">
                  ECL: {session.eclScore.ecl.toFixed(2)} | Class: {session.eclScore.eclClass} | Flags: {session.eclScore.redflagcount}
                </div>
              )}
            </div>
          )}

          {/* Contradiction banner */}
          {session.state === -1 && session.constraintNote && (
            <div className="mt-2">
              <div className="flex items-center gap-1 mb-1">
                <XCircle size={12} className="text-red-400" />
                <span className="text-xs font-semibold text-red-400">DEAD END — GRAVITY WELL CREATED</span>
              </div>
              <p className="text-sm text-red-300">{session.constraintNote}</p>
            </div>
          )}
        </div>
      </div>

      {/* Input Area (only if active) */}
      {isActive && (
        <div className="space-y-3">
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-violet-500 resize-none"
            rows={3}
            placeholder="Respond, refine your logic, or propose an alternative..."
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onRespond}
              disabled={!userInput.trim()}
              className="flex items-center justify-center gap-1 bg-violet-600 hover:bg-violet-500 disabled:bg-gray-700 disabled:text-gray-500 text-white font-semibold py-2.5 rounded-lg transition-colors text-sm"
            >
              <Send size={14} />
              Counter
            </button>
            <button
              onClick={onResolve}
              className="flex items-center justify-center gap-1 bg-green-700 hover:bg-green-600 text-white font-semibold py-2.5 rounded-lg transition-colors text-sm"
            >
              <CheckCircle2 size={14} />
              Resolve (1)
            </button>
            <button
              onClick={onContradict}
              className="flex items-center justify-center gap-1 bg-red-800 hover:bg-red-700 text-white font-semibold py-2.5 rounded-lg transition-colors text-sm"
            >
              <XCircle size={14} />
              Contradict (-1)
            </button>
            <button
              onClick={onAbandon}
              className="flex items-center justify-center gap-1 bg-gray-800 hover:bg-gray-700 text-gray-300 font-semibold py-2.5 rounded-lg transition-colors text-sm border border-gray-700"
            >
              Abandon
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Screen: Sessions List ──────────────────────────────
function SessionsScreen({
  sessions,
  onSelect,
  onNew,
  onDelete,
  onResume,
}: {
  sessions: DialecticalSession[];
  onSelect: (s: DialecticalSession) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onResume: (s: DialecticalSession) => void;
}) {
  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="mt-4 mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-violet-400">DIALECTIC SESSIONS</h2>
        <button
          onClick={onNew}
          className="px-3 py-1 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded transition-colors flex items-center gap-1"
        >
          <Plus size={14} />
          New
        </button>
      </div>

      {sessions.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-4xl mb-4 text-gray-700">---</div>
          <p className="text-gray-500">No dialectic sessions yet.</p>
          <p className="text-gray-600 text-sm mt-1">Start by proposing a claim.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="bg-gray-900 border border-gray-800 rounded-lg p-3 hover:border-gray-700 transition-colors cursor-pointer"
              onClick={() => onSelect(s)}
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  {getDomainIcon(s.claim.domain)}
                  {statusBadge(s.status)}
                  <span
                    className="text-sm font-mono font-bold"
                    style={{ color: STATE_COLORS[s.state] }}
                  >
                    [{stateIcon(s.state)}]
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {s.status === "active" && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onResume(s); }}
                      className="text-xs text-violet-400 hover:text-violet-300 px-2 py-1 transition-colors"
                    >
                      resume
                    </button>
                  )}
                  <button
                    onClick={(e) => { e.stopPropagation(); onDelete(s.id); }}
                    className="text-xs text-gray-600 hover:text-red-400 px-2 py-1 transition-colors"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
              <p className="text-sm text-gray-300 truncate">{s.claim.text}</p>
              <div className="flex items-center gap-2 text-xs text-gray-600 mt-1">
                <span>{s.turns.length} turns</span>
                <span>|</span>
                <span>{formatDate(s.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Screen: Session Detail ─────────────────────────────
function SessionDetailScreen({
  session,
  onBack,
  onDelete,
  onResume,
}: {
  session: DialecticalSession;
  onBack: () => void;
  onDelete: (id: string) => void;
  onResume: (s: DialecticalSession) => void;
}) {
  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="mt-4 mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-violet-400">SESSION DETAIL</h2>
        <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-300 underline">
          Back
        </button>
      </div>

      {/* Status Card */}
      <div
        className="rounded-xl p-4 mb-4 border-2"
        style={{
          borderColor: STATE_COLORS[session.state],
          background: `${STATE_COLORS[session.state]}10`,
        }}
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {getDomainIcon(session.claim.domain)}
            <span className="text-sm text-gray-400">{DOMAIN_LABELS[session.claim.domain]}</span>
          </div>
          {statusBadge(session.status)}
        </div>
        <div
          className="text-4xl font-mono font-bold text-center my-3"
          style={{ color: STATE_COLORS[session.state] }}
        >
          {stateIcon(session.state)}
        </div>
        <div className="text-center text-sm font-bold" style={{ color: STATE_COLORS[session.state] }}>
          {STATE_LABELS[session.state]}
        </div>
      </div>

      {/* Claim */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 mb-4">
        <h3 className="text-xs font-semibold text-gray-500 mb-1">ORIGINAL CLAIM</h3>
        <p className="text-sm text-gray-300">{session.claim.text}</p>
        <div className="text-xs text-gray-600 mt-1">{formatDate(session.claim.timestamp)}</div>
      </div>

      {/* Resolution */}
      {session.resolution && (
        <div className="bg-green-950 border border-green-800 rounded-lg p-3 mb-4">
          <h3 className="text-xs font-semibold text-green-400 mb-1">RESOLUTION</h3>
          <p className="text-sm text-green-300">{session.resolution}</p>
          {session.eclScore && (
            <div className="mt-2 text-xs text-green-500">
              ECL: {session.eclScore.ecl.toFixed(2)} | Class: {session.eclScore.eclClass} | Flags: {session.eclScore.redflagcount}
            </div>
          )}
        </div>
      )}

      {/* Constraint */}
      {session.constraintNote && (
        <div className="bg-red-950 border border-red-800 rounded-lg p-3 mb-4">
          <h3 className="text-xs font-semibold text-red-400 mb-1">CONSTRAINT (Dead End)</h3>
          <p className="text-sm text-red-300">{session.constraintNote}</p>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500">TURNS</div>
          <div className="text-lg font-mono font-bold text-white">{session.turns.length}</div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500">COUNTERS</div>
          <div className="text-lg font-mono font-bold text-white">{session.counterArguments.length}</div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500">STATE</div>
          <div className="text-lg font-mono font-bold" style={{ color: STATE_COLORS[session.state] }}>
            {stateIcon(session.state)}
          </div>
        </div>
      </div>

      {/* Turns */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 mb-4">
        <h3 className="text-xs font-semibold text-gray-500 mb-2">CONVERSATION ({session.turns.length} turns)</h3>
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {session.turns.map((turn) => (
            <div
              key={turn.id}
              className={`rounded p-2 text-xs ${
                turn.role === "user"
                  ? "bg-violet-950 border border-violet-900"
                  : "bg-gray-800 border border-gray-700"
              }`}
            >
              <span className={`font-bold ${turn.role === "user" ? "text-violet-400" : "text-blue-400"}`}>
                {turn.role === "user" ? "YOU" : "STANDARD"}
              </span>
              <p className="text-gray-400 mt-1 whitespace-pre-wrap">{turn.text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2 mb-4">
        {session.status === "active" && (
          <button
            onClick={() => onResume(session)}
            className="flex-1 bg-violet-600 hover:bg-violet-500 text-white font-semibold py-2 rounded-lg transition-colors text-sm"
          >
            Resume Dialectic
          </button>
        )}
        <button
          onClick={() => onDelete(session.id)}
          className="flex-1 bg-red-900 hover:bg-red-800 text-red-300 font-semibold py-2 rounded-lg transition-colors text-sm"
        >
          Delete Session
        </button>
      </div>
    </div>
  );
}

// ── Screen: Gravity Wells ──────────────────────────────
function WellsScreen({
  wells,
  onSelect,
  onDelete,
}: {
  wells: GravityWell[];
  onSelect: (w: GravityWell) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="mt-4 mb-4">
        <h2 className="text-lg font-semibold text-violet-400">GRAVITY WELLS</h2>
        <p className="text-xs text-gray-500 mt-1">
          Negative knowledge base — dead ends and contradictions that bend future decisions away.
        </p>
      </div>

      {wells.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-4xl mb-4 text-gray-700">---</div>
          <p className="text-gray-500">No gravity wells recorded yet.</p>
          <p className="text-gray-600 text-sm mt-1">Contradictions from dialectic sessions appear here.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {wells.map((w) => (
            <div
              key={w.id}
              className="bg-gray-900 border border-gray-800 rounded-lg p-3 hover:border-gray-700 transition-colors cursor-pointer"
              onClick={() => onSelect(w)}
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  {getDomainIcon(w.domain)}
                  <span
                    className="px-2 py-0.5 rounded text-xs font-bold"
                    style={{
                      backgroundColor: `${WELL_STATUS_COLORS[w.status]}20`,
                      color: WELL_STATUS_COLORS[w.status],
                    }}
                  >
                    {w.status}
                  </span>
                  <span className="text-xs font-mono text-red-400">
                    Mass: {w.mass.toFixed(1)}
                  </span>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); onDelete(w.id); }}
                  className="text-xs text-gray-600 hover:text-red-400 px-2 py-1 transition-colors"
                >
                  <Trash2 size={12} />
                </button>
              </div>
              <p className="text-sm text-gray-300 truncate">{w.claim}</p>
              <div className="text-xs text-gray-600 mt-1">
                {w.sessionIds.length} session(s) | {formatDate(w.createdAt)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Screen: Well Detail ────────────────────────────────
function WellDetailScreen({
  well,
  onBack,
  onDelete,
  onResolve,
}: {
  well: GravityWell;
  onBack: () => void;
  onDelete: (id: string) => void;
  onResolve: (w: GravityWell) => void;
}) {
  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="mt-4 mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-violet-400">GRAVITY WELL</h2>
        <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-300 underline">
          Back
        </button>
      </div>

      {/* Well Card */}
      <div
        className="rounded-xl p-4 mb-4 border-2"
        style={{
          borderColor: WELL_STATUS_COLORS[well.status],
          background: `${WELL_STATUS_COLORS[well.status]}10`,
        }}
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {getDomainIcon(well.domain)}
            <span className="text-sm text-gray-400">{DOMAIN_LABELS[well.domain]}</span>
          </div>
          <span
            className="px-2 py-0.5 rounded text-xs font-bold"
            style={{
              backgroundColor: `${WELL_STATUS_COLORS[well.status]}20`,
              color: WELL_STATUS_COLORS[well.status],
            }}
          >
            {well.status}
          </span>
        </div>
        <div className="text-center my-3">
          <div className="text-4xl font-mono font-bold text-red-400">
            {well.mass.toFixed(1)}
          </div>
          <div className="text-xs text-gray-500 mt-1">MASS (gravitational pull)</div>
        </div>
      </div>

      {/* Claim */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 mb-4">
        <h3 className="text-xs font-semibold text-gray-500 mb-1">FAILED CLAIM</h3>
        <p className="text-sm text-gray-300">{well.claim}</p>
      </div>

      {/* Constraint */}
      <div className="bg-red-950 border border-red-900 rounded-lg p-3 mb-4">
        <h3 className="text-xs font-semibold text-red-400 mb-1">CONSTRAINT (Why it failed)</h3>
        <p className="text-sm text-red-300">{well.constraintNote}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500">MASS</div>
          <div className="text-lg font-mono font-bold text-red-400">{well.mass.toFixed(1)}</div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500">SESSIONS</div>
          <div className="text-lg font-mono font-bold text-white">{well.sessionIds.length}</div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500">PATHS</div>
          <div className="text-lg font-mono font-bold text-white">{well.failedPaths.length}</div>
        </div>
      </div>

      {/* Observed Effects */}
      {well.observedEffects.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 mb-4">
          <h3 className="text-xs font-semibold text-gray-500 mb-2">OBSERVED EFFECTS (Decisions bent by this well)</h3>
          <div className="space-y-1">
            {well.observedEffects.map((effect, i) => (
              <p key={i} className="text-xs text-gray-400">{effect}</p>
            ))}
          </div>
        </div>
      )}

      {/* Timestamps */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 mb-4">
        <div className="text-xs text-gray-500">Created: {formatDate(well.createdAt)}</div>
        <div className="text-xs text-gray-500">Updated: {formatDate(well.updatedAt)}</div>
      </div>

      {/* Actions */}
      <div className="flex gap-2 mb-4">
        {well.status === "ACTIVE" && (
          <button
            onClick={() => onResolve(well)}
            className="flex-1 bg-green-700 hover:bg-green-600 text-white font-semibold py-2 rounded-lg transition-colors text-sm flex items-center justify-center gap-1"
          >
            <CheckCircle2 size={14} />
            Mark Resolved
          </button>
        )}
        <button
          onClick={() => onDelete(well.id)}
          className="flex-1 bg-red-900 hover:bg-red-800 text-red-300 font-semibold py-2 rounded-lg transition-colors text-sm"
        >
          Delete Well
        </button>
      </div>
    </div>
  );
}
