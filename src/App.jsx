import { useState, useCallback, useMemo } from "react";

const RANKS = ["A","K","Q","J","10","9","8","7","6","5","4","3","2"];
const RANK_VALUES = {A:14,K:13,Q:12,J:11,"10":10,"9":9,"8":8,"7":7,"6":6,"5":5,"4":4,"3":3,"2":2};
const SUITS = [{s:"♠",c:"#1a1a2e"},{s:"♥",c:"#c0392b"},{s:"♦",c:"#2980b9"},{s:"♣",c:"#27ae60"}];
const HAND_NAMES = ["High card","Pair","Two pair","Trips","Straight","Flush","Full house","Quads","Straight flush"];

const INFO_TYPES = [
  { id: "suit", label: "Next card suit" },
  { id: "color", label: "Next card color" },
  { id: "range", label: "Next card range" },
  { id: "highlow", label: "High/low signal" },
  { id: "pair", label: "Pair indicator" },
  { id: "trips", label: "Trips indicator" },
  { id: "face", label: "Face card (J/Q/K/A)" },
  { id: "connector", label: "Connector (±1)" },
  { id: "overcard", label: "Overcard signal" },
  { id: "undercard", label: "Undercard signal" },
  { id: "suitmatch", label: "Suit match signal" },
];

function handRank(hand) {
  const ranks = hand.map(c => c[0]).sort((a,b) => b-a);
  const suits = hand.map(c => c[1]);
  const counts = {};
  ranks.forEach(r => counts[r] = (counts[r]||0)+1);
  const vals = Object.values(counts).sort((a,b) => b-a);
  const isFlush = new Set(suits).size === 1;
  const unique = [...new Set(ranks)].sort((a,b) => b-a);
  let isStraight = false;
  if (unique.length === 5) {
    if (unique[0] - unique[4] === 4) isStraight = true;
    if (unique[0]===14 && unique[1]===5 && unique[2]===4 && unique[3]===3 && unique[4]===2) isStraight = true;
  }
  if (isStraight && isFlush) return 8;
  if (vals[0]===4) return 7;
  if (vals[0]===3 && vals[1]===2) return 6;
  if (isFlush) return 5;
  if (isStraight) return 4;
  if (vals[0]===3) return 3;
  if (vals[0]===2 && vals[1]===2) return 2;
  if (vals[0]===2) return 1;
  return 0;
}

function bestHand(cards) {
  let best = -1;
  const n = cards.length;
  for (let i=0;i<n;i++)
    for (let j=i+1;j<n;j++)
      for (let k=j+1;k<n;k++)
        for (let l=k+1;l<n;l++)
          for (let m=l+1;m<n;m++) {
            const r = handRank([cards[i],cards[j],cards[k],cards[l],cards[m]]);
            if (r > best) best = r;
          }
  return best;
}

function buildDeck() {
  const d = [];
  for (let r = 2; r <= 14; r++)
    for (let s = 0; s < 4; s++)
      d.push([r, s]);
  return d;
}

function shuffle(arr) {
  for (let i = arr.length-1; i > 0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [arr[i],arr[j]] = [arr[j],arr[i]];
  }
}

function buildNextCardFilter(constraints, boardCards) {
  const boardRanks = boardCards.map(c => c[0]);
  const boardSuits = boardCards.map(c => c[1]);
  const rankCounts = {};
  boardRanks.forEach(r => rankCounts[r] = (rankCounts[r]||0)+1);

  return (card) => {
    const [rank, suit] = card;
    for (const con of constraints) {
      switch (con.type) {
        case "suit":
          if (suit !== con.value) return false;
          break;
        case "color": {
          const isRed = suit === 1 || suit === 2;
          if (con.value === "red" && !isRed) return false;
          if (con.value === "black" && isRed) return false;
          break;
        }
        case "range":
          if (con.value === "low" && rank > 7) return false;
          if (con.value === "high" && rank <= 7) return false;
          break;
        case "highlow":
          if (con.value.dir === "above" && rank <= con.value.rank) return false;
          if (con.value.dir === "below" && rank >= con.value.rank) return false;
          break;
        case "pair": {
          const pairsBoard = boardRanks.includes(rank);
          if (con.value === "yes" && !pairsBoard) return false;
          if (con.value === "no" && pairsBoard) return false;
          break;
        }
        case "trips": {
          const makesTrips = (rankCounts[rank] || 0) >= 2;
          if (con.value === "yes" && !makesTrips) return false;
          if (con.value === "no" && makesTrips) return false;
          break;
        }
        case "face": {
          const isFace = rank >= 11;
          if (con.value === "yes" && !isFace) return false;
          if (con.value === "no" && isFace) return false;
          break;
        }
        case "connector": {
          const isConn = boardRanks.some(br => Math.abs(br - rank) === 1 || (br===14 && rank===2) || (rank===14 && br===2));
          if (con.value === "yes" && !isConn) return false;
          if (con.value === "no" && isConn) return false;
          break;
        }
        case "overcard": {
          const isOver = boardRanks.length === 0 || rank > Math.max(...boardRanks);
          if (con.value === "yes" && !isOver) return false;
          if (con.value === "no" && isOver) return false;
          break;
        }
        case "undercard": {
          const isUnder = boardRanks.length === 0 || rank < Math.min(...boardRanks);
          if (con.value === "yes" && !isUnder) return false;
          if (con.value === "no" && isUnder) return false;
          break;
        }
        case "suitmatch": {
          const matchesSuit = boardSuits.includes(suit);
          if (con.value === "yes" && !matchesSuit) return false;
          if (con.value === "no" && matchesSuit) return false;
          break;
        }
      }
    }
    return true;
  };
}

function simulate(selected, constraints) {
  const selSet = new Set(selected.map(c => c[0]*10+c[1]));
  const remaining = buildDeck().filter(c => !selSet.has(c[0]*10+c[1]));
  const need = 7 - selected.length;
  const counts = new Array(9).fill(0);
  let total = 0;
  const hasConstraints = constraints.length > 0 && need > 0;

  if (hasConstraints) {
    const filter = buildNextCardFilter(constraints, selected);
    const validNext = remaining.filter(filter);
    if (validNext.length === 0) return null;

    const trials = need >= 5 ? 80000 : need >= 3 ? 150000 : 200000;
    for (let t = 0; t < trials; t++) {
      const nextCard = validNext[Math.floor(Math.random() * validNext.length)];
      if (need === 1) {
        counts[bestHand([...selected, nextCard])]++;
        total++;
      } else {
        const restPool = remaining.filter(c => !(c[0]===nextCard[0] && c[1]===nextCard[1]));
        shuffle(restPool);
        counts[bestHand([...selected, nextCard, ...restPool.slice(0, need - 1)])]++;
        total++;
      }
    }
  } else if (need === 0) {
    counts[bestHand(selected)]++;
    total = 1;
  } else if (need <= 3) {
    const combos = [];
    function go(start, combo) {
      if (combo.length === need) { combos.push([...combo]); return; }
      for (let i = start; i <= remaining.length - (need - combo.length); i++) {
        combo.push(remaining[i]);
        go(i+1, combo);
        combo.pop();
      }
    }
    go(0, []);
    for (const combo of combos) {
      counts[bestHand([...selected, ...combo])]++;
      total++;
    }
  } else {
    const trials = need >= 6 ? 80000 : 150000;
    for (let t = 0; t < trials; t++) {
      shuffle(remaining);
      counts[bestHand([...selected, ...remaining.slice(0, need)])]++;
      total++;
    }
  }
  return counts.map(c => c/total);
}

function CardButton({ rank, suitInfo, isSelected, onClick }) {
  return (
    <button onClick={onClick} style={{
      width: 46, height: 58,
      border: isSelected ? "2.5px solid #e8b931" : "1px solid rgba(128,128,128,0.25)",
      borderRadius: 6,
      background: isSelected ? "rgba(232,185,49,0.12)" : "var(--color-background-primary)",
      cursor: "pointer", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", gap: 1, padding: 0,
      transition: "all 0.1s",
      boxShadow: isSelected ? "0 0 8px rgba(232,185,49,0.3)" : "none",
    }}>
      <span style={{fontSize:15, fontWeight:600, color: "var(--color-text-primary)", lineHeight:1}}>{rank}</span>
      <span style={{fontSize:16, color: suitInfo.c, lineHeight:1}}>{suitInfo.s}</span>
    </button>
  );
}

function ConstraintEditor({ constraint, onChange, onRemove }) {
  const pillStyle = (active) => ({
    fontSize: 12, padding: "4px 10px", borderRadius: 4, cursor: "pointer",
    border: active ? "1.5px solid #e8b931" : "1px solid rgba(128,128,128,0.3)",
    background: active ? "rgba(232,185,49,0.15)" : "transparent",
    color: active ? "var(--color-text-primary)" : "var(--color-text-secondary)",
    fontFamily: "inherit", fontWeight: active ? 600 : 400,
  });
  const selectStyle = {
    fontSize: 13, padding: "4px 8px", borderRadius: 5,
    border: "1px solid rgba(128,128,128,0.3)",
    background: "var(--color-background-primary)",
    color: "var(--color-text-primary)", fontFamily: "inherit",
  };

  const renderParams = () => {
    switch (constraint.type) {
      case "suit":
        return (
          <div style={{display:"flex",gap:4}}>
            {SUITS.map((s,i) => (
              <button key={i} style={pillStyle(constraint.value === i)}
                onClick={() => onChange({...constraint, value: i})}>
                <span style={{color: s.c}}>{s.s}</span>
              </button>
            ))}
          </div>
        );
      case "color":
        return (
          <div style={{display:"flex",gap:4}}>
            {["red","black"].map(c => (
              <button key={c} style={pillStyle(constraint.value===c)}
                onClick={() => onChange({...constraint,value:c})}>{c.charAt(0).toUpperCase()+c.slice(1)}</button>
            ))}
          </div>
        );
      case "range":
        return (
          <div style={{display:"flex",gap:4}}>
            <button style={pillStyle(constraint.value==="low")} onClick={() => onChange({...constraint,value:"low"})}>2–7</button>
            <button style={pillStyle(constraint.value==="high")} onClick={() => onChange({...constraint,value:"high"})}>8–A</button>
          </div>
        );
      case "highlow": {
        const val = constraint.value || { dir: "above", rank: 7 };
        return (
          <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
            <div style={{display:"flex",gap:4}}>
              <button style={pillStyle(val.dir==="above")} onClick={() => onChange({...constraint,value:{...val,dir:"above"}})}>Above</button>
              <button style={pillStyle(val.dir==="below")} onClick={() => onChange({...constraint,value:{...val,dir:"below"}})}>Below</button>
            </div>
            <select style={selectStyle} value={val.rank}
              onChange={e => onChange({...constraint,value:{...val,rank:parseInt(e.target.value)}})}>
              {RANKS.map(r => <option key={r} value={RANK_VALUES[r]}>{r}</option>)}
            </select>
          </div>
        );
      }
      default:
        return (
          <div style={{display:"flex",gap:4}}>
            <button style={pillStyle(constraint.value==="yes")} onClick={() => onChange({...constraint,value:"yes"})}>Yes</button>
            <button style={pillStyle(constraint.value==="no")} onClick={() => onChange({...constraint,value:"no"})}>No</button>
          </div>
        );
    }
  };

  return (
    <div style={{
      display:"flex", alignItems:"center", gap:8, padding:"6px 10px",
      border:"1px solid rgba(128,128,128,0.2)", borderRadius:6,
      background:"var(--color-background-secondary)", flexWrap:"wrap",
    }}>
      <select style={{...selectStyle, minWidth: 150}} value={constraint.type}
        onChange={e => onChange({...constraint, type: e.target.value, value: null})}>
        {INFO_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
      {renderParams()}
      <button onClick={onRemove} style={{
        marginLeft:"auto", fontSize:14, width:24, height:24, borderRadius:4,
        border:"none", background:"rgba(128,128,128,0.15)", color:"var(--color-text-secondary)",
        cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"inherit",
      }}>×</button>
    </div>
  );
}

export default function PokerCalculator() {
  const [selected, setSelected] = useState([]);
  const [results, setResults] = useState(null);
  const [computing, setComputing] = useState(false);
  const [constraints, setConstraints] = useState([]);

  const selectedSet = useMemo(() => new Set(selected.map(c => c.key)), [selected]);

  const toggleCard = useCallback((rank, suitIdx, key) => {
    setSelected(prev => {
      if (prev.find(c => c.key === key)) return prev.filter(c => c.key !== key);
      if (prev.length >= 7) return prev;
      return [...prev, { rank, suit: suitIdx, rv: RANK_VALUES[rank], key }];
    });
    setResults(null);
  }, []);

  const clearAll = () => { setSelected([]); setResults(null); setConstraints([]); };

  const addConstraint = () => {
    setConstraints(prev => [...prev, { id: Date.now(), type: "suit", value: null }]);
    setResults(null);
  };

  const validConstraints = constraints.filter(c => c.value !== null);

  const runSim = useCallback(() => {
    if (computing) return;
    setComputing(true);
    setTimeout(() => {
      const cards = selected.map(c => [c.rv, c.suit]);
      const probs = simulate(cards, validConstraints);
      setResults(probs);
      setComputing(false);
    }, 20);
  }, [selected, validConstraints, computing]);

  const maxProb = results && Array.isArray(results) ? Math.max(...results) : 0;

  return (
    <div style={{ fontFamily: "'IBM Plex Mono', 'SF Mono', 'Fira Code', monospace", maxWidth: 700 }}>
      <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet" />

      <div style={{ fontSize:11, fontWeight:500, letterSpacing:2, textTransform:"uppercase", color:"var(--color-text-tertiary)", marginBottom:12 }}>
        Board cards (0–7)
      </div>

      <div style={{ display:"flex", flexDirection:"column", gap:4, marginBottom:16 }}>
        {SUITS.map((suitInfo, si) => (
          <div key={si} style={{ display:"flex", gap:3, flexWrap:"wrap" }}>
            {RANKS.map(rank => {
              const key = `${rank}${si}`;
              return <CardButton key={key} rank={rank} suitInfo={suitInfo} isSelected={selectedSet.has(key)} onClick={() => toggleCard(rank, si, key)} />;
            })}
          </div>
        ))}
      </div>

      {/* Selected cards display */}
      <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:16, minHeight:40, flexWrap:"wrap" }}>
        <div style={{ display:"flex", gap:4, flexWrap:"wrap", flex:1 }}>
          {selected.length === 0 && <span style={{fontSize:13, color:"var(--color-text-tertiary)", fontStyle:"italic"}}>No cards — will show priors</span>}
          {selected.map(c => (
            <span key={c.key} style={{
              display:"inline-flex", alignItems:"center", gap:3,
              background:"rgba(232,185,49,0.12)", border:"1px solid rgba(232,185,49,0.3)",
              borderRadius:5, padding:"3px 8px", fontSize:14, fontWeight:600,
            }}>
              {c.rank}<span style={{color: SUITS[c.suit].c}}>{SUITS[c.suit].s}</span>
            </span>
          ))}
        </div>
        {(selected.length > 0 || constraints.length > 0) && (
          <button onClick={clearAll} style={{
            fontSize:12, padding:"6px 12px", borderRadius:5,
            border:"1px solid rgba(128,128,128,0.3)", background:"transparent",
            color:"var(--color-text-secondary)", cursor:"pointer", fontFamily:"inherit",
          }}>Clear all</button>
        )}
      </div>

      {/* Private info */}
      <div style={{
        display:"flex", alignItems:"center", justifyContent:"space-between",
        marginBottom:8,
      }}>
        <span style={{ fontSize:11, fontWeight:500, letterSpacing:2, textTransform:"uppercase", color:"var(--color-text-tertiary)" }}>
          Private info on next card
        </span>
        {selected.length < 7 && (
          <button onClick={addConstraint} style={{
            fontSize:12, padding:"3px 10px", borderRadius:4,
            border:"1px solid rgba(128,128,128,0.3)", background:"transparent",
            color:"var(--color-text-secondary)", cursor:"pointer", fontFamily:"inherit",
          }}>+ Add signal</button>
        )}
      </div>

      {constraints.length === 0 && (
        <div style={{fontSize:13, color:"var(--color-text-tertiary)", fontStyle:"italic", marginBottom:12}}>
          No private info
        </div>
      )}

      <div style={{display:"flex", flexDirection:"column", gap:6, marginBottom:16}}>
        {constraints.map(c => (
          <ConstraintEditor key={c.id} constraint={c}
            onChange={(u) => { setConstraints(prev => prev.map(x => x.id===c.id ? {...u, id:c.id} : x)); setResults(null); }}
            onRemove={() => { setConstraints(prev => prev.filter(x => x.id!==c.id)); setResults(null); }} />
        ))}
      </div>

      <button onClick={runSim} disabled={computing} style={{
        fontSize:12, fontWeight:600, padding:"8px 20px", borderRadius:5,
        border:"none", cursor:"pointer", fontFamily:"inherit",
        letterSpacing:1, textTransform:"uppercase", width:"100%",
        background:"#e8b931", color:"#1a1a2e", opacity:computing?0.6:1, marginBottom:16,
      }}>
        {computing ? "Computing..." : selected.length===0 && constraints.length===0 ? "Show Priors" : selected.length===7 ? "Evaluate" : "Calculate"}
      </button>

      {Array.isArray(results) && (
        <div style={{ border:"1px solid rgba(128,128,128,0.2)", borderRadius:8, overflow:"hidden" }}>
          <div style={{
            display:"grid", gridTemplateColumns:"140px 80px 1fr",
            fontSize:12, fontWeight:600, letterSpacing:1, textTransform:"uppercase",
            color:"var(--color-text-tertiary)", padding:"8px 14px",
            borderBottom:"1px solid rgba(128,128,128,0.15)", background:"var(--color-background-secondary)",
          }}>
            <span>Hand</span><span style={{textAlign:"right"}}>Prob</span><span></span>
          </div>
          {HAND_NAMES.map((name, i) => {
            const prob = results[i];
            const pct = prob * 100;
            const barWidth = maxProb > 0 ? (prob / maxProb) * 100 : 0;
            const isTop = prob === maxProb && prob > 0;
            return (
              <div key={i} style={{
                display:"grid", gridTemplateColumns:"140px 80px 1fr", alignItems:"center",
                padding:"7px 14px",
                borderBottom: i<8 ? "1px solid rgba(128,128,128,0.08)" : "none",
                background: isTop ? "rgba(232,185,49,0.06)" : "transparent",
              }}>
                <span style={{ fontSize:13, fontWeight:isTop?600:400, color:prob>0?"var(--color-text-primary)":"var(--color-text-tertiary)" }}>{name}</span>
                <span style={{ fontSize:14, fontWeight:500, textAlign:"right", fontVariantNumeric:"tabular-nums", color:prob>0?"var(--color-text-primary)":"var(--color-text-tertiary)" }}>
                  {pct < 0.01 && prob > 0 ? "<0.01" : pct.toFixed(1)}%
                </span>
                <div style={{paddingLeft:14}}>
                  <div style={{
                    height:14, borderRadius:3, width:`${barWidth}%`, minWidth:prob>0?2:0,
                    background: isTop ? "linear-gradient(90deg,#e8b931,#f0d060)" : "rgba(128,128,128,0.2)",
                    transition:"width 0.3s ease",
                  }} />
                </div>
              </div>
            );
          })}
          <div style={{
            padding:"8px 14px", fontSize:11, color:"var(--color-text-tertiary)",
            background:"var(--color-background-secondary)", borderTop:"1px solid rgba(128,128,128,0.15)",
          }}>
            {selected.length===0 ? "Unconditional priors" : `${selected.length} cards shown`} · {7-selected.length} remaining
            {validConstraints.length > 0 && ` · ${validConstraints.length} signal${validConstraints.length>1?"s":""}`}
          </div>
        </div>
      )}

      {results === null ? null : !Array.isArray(results) && (
        <div style={{
          padding:"16px", border:"1px solid rgba(239,68,68,0.3)", borderRadius:8,
          background:"rgba(239,68,68,0.08)", color:"var(--color-text-primary)", fontSize:13,
        }}>
          Impossible constraints — no cards in the remaining deck match all signals.
        </div>
      )}
    </div>
  );
}
