import { useState, useRef, useCallback, useEffect } from "react";

const DEFAULT_PLAYERS = [
  { name: "Player 1", pos: "S", isLibero: false },
  { name: "Player 2", pos: "OH", isLibero: false },
  { name: "Player 3", pos: "MB", isLibero: false },
  { name: "Player 4", pos: "OPP", isLibero: false },
  { name: "Player 5", pos: "OH", isLibero: false },
  { name: "Player 6", pos: "MB", isLibero: false },
];

const ROTATIONS_51 = [
  // Each rotation: indices into players array for positions [1,2,3,4,5,6]
  // Zone 1=back-right, 2=front-right, 3=front-center, 4=front-left, 5=back-left, 6=back-center
  [0,1,2,3,4,5],
  [5,0,1,2,3,4],
  [4,5,0,1,2,3],
  [3,4,5,0,1,2],
  [2,3,4,5,0,1],
  [1,2,3,4,5,0],
];

const ROTATIONS_62 = ROTATIONS_51; // same rotation order, different tactical interpretation
const ROTATIONS_42 = ROTATIONS_51;

const ZONE_POSITIONS = {
  // x,y as percentage of court width/height
  4: { x: 20, y: 28 },  // front-left
  3: { x: 50, y: 25 },  // front-center
  2: { x: 80, y: 28 },  // front-right
  5: { x: 20, y: 72 },  // back-left
  6: { x: 50, y: 75 },  // back-center
  1: { x: 80, y: 72 },  // back-right
};

const ZONE_LABELS = { 1:"Z1",2:"Z2",3:"Z3",4:"Z4",5:"Z5",6:"Z6" };
const ZONES_ORDER = [4,3,2,5,6,1];

function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0,2).toUpperCase();
  return (parts[0][0] + parts[parts.length-1][0]).toUpperCase();
}

const ROLE_COLORS = {
  S:   { bg: "#fbbf24", text: "#78350f" },
  OH:  { bg: "#60a5fa", text: "#1e3a5f" },
  MB:  { bg: "#f87171", text: "#7f1d1d" },
  OPP: { bg: "#a78bfa", text: "#3b0764" },
  L:   { bg: "#34d399", text: "#064e3b" },
};

function getRoleColor(player) {
  if (player.isLibero) return ROLE_COLORS.L;
  return ROLE_COLORS[player.pos] || { bg: "#94a3b8", text: "#1e293b" };
}

export default function App() {
  const [players, setPlayers] = useState(DEFAULT_PLAYERS);
  const [liberoName, setLiberoName] = useState("Libero");
  const [liberoEnabled, setLiberoEnabled] = useState(false);
  const [liberoFor, setLiberoFor] = useState(2); // index of player libero replaces (default MB1)
  const [rotation, setRotation] = useState(0);
  const [system, setSystem] = useState("5-1");
  const [dragIdx, setDragIdx] = useState(null);
  const [customPositions, setCustomPositions] = useState({});
  const [showSetup, setShowSetup] = useState(true);
  const courtRef = useRef(null);

  const getRotations = () => {
    if (system === "6-2") return ROTATIONS_62;
    if (system === "4-2") return ROTATIONS_42;
    return ROTATIONS_51;
  };

  const getCurrentPlayers = useCallback(() => {
    const rots = getRotations();
    const order = rots[rotation];
    return ZONES_ORDER.map((zone, i) => {
      const pIdx = order[i];
      let player = { ...players[pIdx], originalIndex: pIdx };
      // Libero replaces designated player in back row
      if (liberoEnabled && pIdx === liberoFor && [1,5,6].includes(zone)) {
        player = { name: liberoName, pos: "L", isLibero: true, originalIndex: -1 };
      }
      return { zone, player };
    });
  }, [rotation, players, liberoEnabled, liberoFor, liberoName, system]);

  const getPositionForZone = (zone) => {
    const key = `${rotation}-${zone}`;
    if (customPositions[key]) return customPositions[key];
    return ZONE_POSITIONS[zone];
  };

  // Reset custom positions when rotation changes
  useEffect(() => { /* custom positions persist per rotation */ }, [rotation]);

  const handleDragStart = (zone, e) => {
    setDragIdx(zone);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (dragIdx === null || !courtRef.current) return;
    const rect = courtRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const key = `${rotation}-${dragIdx}`;
    setCustomPositions(prev => ({ ...prev, [key]: { x: Math.max(5,Math.min(95,x)), y: Math.max(5,Math.min(95,y)) } }));
    setDragIdx(null);
  };

  const handleTouchMove = (zone, e) => {
    e.preventDefault();
    if (!courtRef.current) return;
    const touch = e.touches[0];
    const rect = courtRef.current.getBoundingClientRect();
    const x = ((touch.clientX - rect.left) / rect.width) * 100;
    const y = ((touch.clientY - rect.top) / rect.height) * 100;
    const key = `${rotation}-${zone}`;
    setCustomPositions(prev => ({ ...prev, [key]: { x: Math.max(5,Math.min(95,x)), y: Math.max(5,Math.min(95,y)) } }));
  };

  const resetPositions = () => {
    const keysToRemove = Object.keys(customPositions).filter(k => k.startsWith(`${rotation}-`));
    setCustomPositions(prev => {
      const next = { ...prev };
      keysToRemove.forEach(k => delete next[k]);
      return next;
    });
  };

  const updatePlayer = (idx, field, value) => {
    setPlayers(prev => prev.map((p, i) => i === idx ? { ...p, [field]: value } : p));
  };

  const currentPlayers = getCurrentPlayers();

  return (
    <div style={{ fontFamily: "system-ui, -apple-system, sans-serif", maxWidth: 900, margin: "0 auto", padding: 16, color: "#1e293b", background: "#ffffff", borderRadius: 12, minHeight: "100vh" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Volleyball Rotations</h1>
        <button
          onClick={() => setShowSetup(!showSetup)}
          style={{ padding: "6px 14px", borderRadius: 6, border: "1px solid #cbd5e1", background: showSetup ? "#f1f5f9" : "#fff", cursor: "pointer", fontSize: 13, fontWeight: 500 }}
        >
          {showSetup ? "Hide Setup" : "Edit Roster"}
        </button>
      </div>

      {showSetup && (
        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: 16, marginBottom: 16 }}>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 14 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#64748b", display: "block", marginBottom: 4 }}>System</label>
              <select value={system} onChange={e => { setSystem(e.target.value); setRotation(0); setCustomPositions({}); }}
                style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 14 }}>
                <option value="5-1">5-1</option>
                <option value="6-2">6-2</option>
                <option value="4-2">4-2</option>
              </select>
            </div>
            <div style={{ display: "flex", alignItems: "end", gap: 8 }}>
              <label style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                <input type="checkbox" checked={liberoEnabled} onChange={e => setLiberoEnabled(e.target.checked)} />
                <span style={{ fontWeight: 500 }}>Libero</span>
              </label>
              {liberoEnabled && (
                <>
                  <input value={liberoName} onChange={e => setLiberoName(e.target.value)}
                    placeholder="Libero name" style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 13, width: 110 }} />
                  <select value={liberoFor} onChange={e => setLiberoFor(Number(e.target.value))}
                    style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 13 }}>
                    {players.map((p,i) => <option key={i} value={i}>Replaces {p.name || `P${i+1}`}</option>)}
                  </select>
                </>
              )}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 8 }}>
            {players.map((p, i) => (
              <div key={i} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: getRoleColor(p).bg, flexShrink: 0 }} />
                <input value={p.name} onChange={e => updatePlayer(i, "name", e.target.value)}
                  placeholder={`Player ${i+1}`} style={{ flex: 1, padding: "5px 8px", borderRadius: 5, border: "1px solid #cbd5e1", fontSize: 13, minWidth: 0 }} />
                <select value={p.pos} onChange={e => updatePlayer(i, "pos", e.target.value)}
                  style={{ padding: "5px 6px", borderRadius: 5, border: "1px solid #cbd5e1", fontSize: 12, width: 58 }}>
                  <option value="S">S</option>
                  <option value="OH">OH</option>
                  <option value="MB">MB</option>
                  <option value="OPP">OPP</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Rotation controls */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginBottom: 14 }}>
        <button onClick={() => { setRotation((rotation + 5) % 6); }}
          style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 14, fontWeight: 600 }}>
          ← Prev
        </button>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 700 }}>Rotation {rotation + 1}</div>
          <div style={{ fontSize: 11, color: "#64748b" }}>{system} system</div>
        </div>
        <button onClick={() => { setRotation((rotation + 1) % 6); }}
          style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 14, fontWeight: 600 }}>
          Next →
        </button>
        <button onClick={resetPositions}
          style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e2e8f0", background: "#f8fafc", cursor: "pointer", fontSize: 12, color: "#64748b" }}>
          Reset Pos
        </button>
      </div>

      {/* Rotation dots */}
      <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 14 }}>
        {[0,1,2,3,4,5].map(r => (
          <button key={r} onClick={() => setRotation(r)}
            style={{ width: 28, height: 28, borderRadius: "50%", border: rotation === r ? "2px solid #3b82f6" : "1px solid #cbd5e1",
              background: rotation === r ? "#3b82f6" : "#fff", color: rotation === r ? "#fff" : "#64748b",
              cursor: "pointer", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {r+1}
          </button>
        ))}
      </div>

      {/* Court */}
      <div
        ref={courtRef}
        onDragOver={e => e.preventDefault()}
        onDrop={handleDrop}
        style={{
          position: "relative", width: "100%", maxWidth: 500, margin: "0 auto",
          aspectRatio: "5/6", background: "#f97316", borderRadius: 10,
          border: "3px solid #fff", overflow: "hidden", boxShadow: "0 4px 20px rgba(0,0,0,0.15)"
        }}
      >
        {/* Net line */}
        <div style={{ position: "absolute", top: "40%", left: 0, right: 0, height: 3, background: "#fff", zIndex: 1 }} />
        <div style={{ position: "absolute", top: "40%", left: "50%", transform: "translate(-50%, -50%)", background: "#fff",
          color: "#f97316", fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 4, zIndex: 2 }}>NET</div>

        {/* 3m attack line */}
        <div style={{ position: "absolute", top: "58%", left: "5%", right: "5%", height: 2, background: "rgba(255,255,255,0.4)",
          borderTop: "2px dashed rgba(255,255,255,0.5)", zIndex: 1 }} />
        <div style={{ position: "absolute", top: "58%", right: "6%", transform: "translateY(-50%)", fontSize: 9,
          color: "rgba(255,255,255,0.6)", fontWeight: 600, zIndex: 1 }}>3m</div>

        {/* Zone labels */}
        {Object.entries(ZONE_POSITIONS).map(([zone, pos]) => (
          <div key={`label-${zone}`} style={{ position: "absolute", left: `${pos.x}%`, top: `${pos.y + 8}%`,
            transform: "translate(-50%, 0)", fontSize: 9, color: "rgba(255,255,255,0.35)", fontWeight: 700, zIndex: 0 }}>
            {ZONE_LABELS[zone]}
          </div>
        ))}

        {/* Front/back labels */}
        <div style={{ position: "absolute", top: "45%", left: "50%", transform: "translate(-50%,0)", fontSize: 10,
          color: "rgba(255,255,255,0.3)", fontWeight: 600 }}>FRONT ROW</div>
        <div style={{ position: "absolute", top: "88%", left: "50%", transform: "translate(-50%,0)", fontSize: 10,
          color: "rgba(255,255,255,0.3)", fontWeight: 600 }}>BACK ROW</div>

        {/* Players */}
        {currentPlayers.map(({ zone, player }) => {
          const pos = getPositionForZone(zone);
          const colors = getRoleColor(player);
          return (
            <div
              key={`${rotation}-${zone}`}
              draggable
              onDragStart={e => handleDragStart(zone, e)}
              onTouchMove={e => handleTouchMove(zone, e)}
              style={{
                position: "absolute", left: `${pos.x}%`, top: `${pos.y}%`,
                transform: "translate(-50%, -50%)", zIndex: 10, cursor: "grab",
                display: "flex", flexDirection: "column", alignItems: "center", gap: 2,
                transition: customPositions[`${rotation}-${zone}`] ? "none" : "left 0.4s ease, top 0.4s ease",
              }}
            >
              <div style={{
                width: 44, height: 44, borderRadius: "50%", background: colors.bg,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontWeight: 700, fontSize: 15, color: colors.text,
                border: player.isLibero ? "3px dashed #065f46" : "3px solid rgba(255,255,255,0.8)",
                boxShadow: "0 2px 8px rgba(0,0,0,0.25)",
                userSelect: "none",
              }}>
                {getInitials(player.name)}
              </div>
              <div style={{ fontSize: 9, color: "#fff", fontWeight: 600, textShadow: "0 1px 3px rgba(0,0,0,0.5)",
                background: "rgba(0,0,0,0.25)", padding: "1px 5px", borderRadius: 3, whiteSpace: "nowrap" }}>
                {player.pos}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div style={{ display: "flex", justifyContent: "center", gap: 12, marginTop: 14, flexWrap: "wrap" }}>
        {Object.entries(ROLE_COLORS).map(([role, colors]) => (
          <div key={role} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11 }}>
            <div style={{ width: 12, height: 12, borderRadius: "50%", background: colors.bg,
              border: role === "L" ? "2px dashed #065f46" : "2px solid rgba(0,0,0,0.1)" }} />
            <span style={{ color: "#64748b", fontWeight: 500 }}>
              {role === "S" ? "Setter" : role === "OH" ? "Outside" : role === "MB" ? "Middle" : role === "OPP" ? "Opposite" : "Libero"}
            </span>
          </div>
        ))}
      </div>
      <p style={{ textAlign: "center", fontSize: 11, color: "#94a3b8", marginTop: 10 }}>
        Drag players to adjust positions within each rotation
      </p>
    </div>
  );
}
