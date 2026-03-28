import { useState, useCallback, useMemo } from "react";

const RANKS = ["A","K","Q","J","10","9","8","7","6","5","4","3","2"];
const RANK_VALUES = {A:14,K:13,Q:12,J:11,"10":10,"9":9,"8":8,"7":7,"6":6,"5":5,"4":4,"3":3,"2":2};
const SUITS = [{s:"♠",c:"#1a1a2e"},{s:"♥",c:"#c0392b"},{s:"♦",c:"#2980b9"},{s:"♣",c:"#27ae60"}];
const SUIT_LABELS = ["♠","♥","♦","♣"];
const HAND_NAMES = ["High card","Pair","Two pair","Trips","Straight","Flush","Full house","Quads","Straight flush"];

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

function combinations(arr, k) {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const results = [];
  function go(start, combo) {
    if (combo.length === k) { results.push([...combo]); return; }
    for (let i = start; i <= arr.length - (k - combo.length); i++) {
      combo.push(arr[i]);
      go(i+1, combo);
      combo.pop();
    }
  }
  go(0, []);
  return results;
}

function shuffle(arr) {
  for (let i = arr.length-1; i > 0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [arr[i],arr[j]] = [arr[j],arr[i]];
  }
}

function simulate(selected, useExact) {
  const selSet = new Set(selected.map(c => c[0]*10+c[1]));
  const remaining = buildDeck().filter(c => !selSet.has(c[0]*10+c[1]));
  const need = 7 - selected.length;
  const counts = new Array(9).fill(0);
  let total = 0;

  if (useExact) {
    const combos = combinations(remaining, need);
    for (const combo of combos) {
      const full = [...selected, ...combo];
      counts[bestHand(full)]++;
      total++;
    }
  } else {
    const trials = need >= 4 ? 150000 : 200000;
    for (let t = 0; t < trials; t++) {
      shuffle(remaining);
      const full = [...selected, ...remaining.slice(0, need)];
      counts[bestHand(full)]++;
      total++;
    }
  }
  return counts.map(c => c/total);
}

function CardButton({ rank, suit, suitInfo, isSelected, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: 46, height: 58,
        border: isSelected ? "2.5px solid #e8b931" : "1px solid rgba(128,128,128,0.25)",
        borderRadius: 6,
        background: isSelected ? "rgba(232,185,49,0.12)" : "var(--color-background-primary)",
        cursor: "pointer",
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        gap: 1, padding: 0,
        transition: "all 0.1s",
        boxShadow: isSelected ? "0 0 8px rgba(232,185,49,0.3)" : "none",
        position: "relative",
      }}
    >
      <span style={{fontSize:15, fontWeight:600, color: "var(--color-text-primary)", lineHeight:1}}>{rank}</span>
      <span style={{fontSize:16, color: suitInfo.c, lineHeight:1}}>{suitInfo.s}</span>
    </button>
  );
}

export default function PokerCalculator() {
  const [selected, setSelected] = useState([]);
  const [results, setResults] = useState(null);
  const [computing, setComputing] = useState(false);

  const selectedSet = useMemo(() => new Set(selected.map(c => c.key)), [selected]);

  const toggleCard = useCallback((rank, suitIdx, key) => {
    setSelected(prev => {
      if (prev.find(c => c.key === key)) return prev.filter(c => c.key !== key);
      if (prev.length >= 7) return prev;
      return [...prev, { rank, suit: suitIdx, rv: RANK_VALUES[rank], key }];
    });
    setResults(null);
  }, []);

  const clearAll = () => { setSelected([]); setResults(null); };

  const runSim = useCallback(() => {
    if (selected.length < 3) return;
    setComputing(true);
    setTimeout(() => {
      const cards = selected.map(c => [c.rv, c.suit]);
      const need = 7 - selected.length;
      const useExact = need <= 3;
      const probs = simulate(cards, useExact);
      setResults(probs);
      setComputing(false);
    }, 20);
  }, [selected]);

  const maxProb = results ? Math.max(...results) : 0;

  return (
    <div style={{ fontFamily: "'IBM Plex Mono', 'SF Mono', 'Fira Code', monospace", maxWidth: 660 }}>
      <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet" />

      <div style={{
        fontSize: 11, fontWeight: 500, letterSpacing: 2, textTransform: "uppercase",
        color: "var(--color-text-tertiary)", marginBottom: 12
      }}>
        Select 3–7 cards revealed
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 16 }}>
        {SUITS.map((suitInfo, si) => (
          <div key={si} style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
            {RANKS.map(rank => {
              const key = `${rank}${si}`;
              return (
                <CardButton
                  key={key} rank={rank} suit={si} suitInfo={suitInfo}
                  isSelected={selectedSet.has(key)}
                  onClick={() => toggleCard(rank, si, key)}
                />
              );
            })}
          </div>
        ))}
      </div>

      <div style={{
        display: "flex", alignItems: "center", gap: 12, marginBottom: 16,
        minHeight: 48, flexWrap: "wrap"
      }}>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", flex: 1 }}>
          {selected.length === 0 && (
            <span style={{ fontSize: 13, color: "var(--color-text-tertiary)", fontStyle: "italic" }}>
              No cards selected
            </span>
          )}
          {selected.map(c => (
            <span key={c.key} style={{
              display: "inline-flex", alignItems: "center", gap: 3,
              background: "rgba(232,185,49,0.12)", border: "1px solid rgba(232,185,49,0.3)",
              borderRadius: 5, padding: "3px 8px", fontSize: 14, fontWeight: 600,
            }}>
              {c.rank}<span style={{ color: SUITS[c.suit].c }}>{SUITS[c.suit].s}</span>
            </span>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          {selected.length > 0 && (
            <button onClick={clearAll} style={{
              fontSize: 12, padding: "6px 12px", borderRadius: 5,
              border: "1px solid rgba(128,128,128,0.3)", background: "transparent",
              color: "var(--color-text-secondary)", cursor: "pointer", fontFamily: "inherit",
            }}>
              Clear
            </button>
          )}
          <button
            onClick={runSim}
            disabled={selected.length < 3 || computing}
            style={{
              fontSize: 12, fontWeight: 600, padding: "6px 16px", borderRadius: 5,
              border: "none", cursor: selected.length < 3 ? "default" : "pointer",
              fontFamily: "inherit", letterSpacing: 1, textTransform: "uppercase",
              background: selected.length < 3 ? "rgba(128,128,128,0.15)" : "#e8b931",
              color: selected.length < 3 ? "var(--color-text-tertiary)" : "#1a1a2e",
              opacity: computing ? 0.6 : 1,
            }}
          >
            {computing ? "Computing..." : selected.length === 7 ? "Evaluate" : "Calculate"}
          </button>
        </div>
      </div>

      {results && (
        <div style={{
          border: "1px solid rgba(128,128,128,0.2)",
          borderRadius: 8, overflow: "hidden",
        }}>
          <div style={{
            display: "grid",
            gridTemplateColumns: "140px 80px 1fr",
            fontSize: 12, fontWeight: 600, letterSpacing: 1,
            textTransform: "uppercase",
            color: "var(--color-text-tertiary)",
            padding: "8px 14px",
            borderBottom: "1px solid rgba(128,128,128,0.15)",
            background: "var(--color-background-secondary)",
          }}>
            <span>Hand</span>
            <span style={{ textAlign: "right" }}>Prob</span>
            <span></span>
          </div>

          {HAND_NAMES.map((name, i) => {
            const prob = results[i];
            const pct = (prob * 100);
            const barWidth = maxProb > 0 ? (prob / maxProb) * 100 : 0;
            const isTop = prob === maxProb && prob > 0;
            return (
              <div key={i} style={{
                display: "grid",
                gridTemplateColumns: "140px 80px 1fr",
                alignItems: "center",
                padding: "7px 14px",
                borderBottom: i < 8 ? "1px solid rgba(128,128,128,0.08)" : "none",
                background: isTop ? "rgba(232,185,49,0.06)" : "transparent",
              }}>
                <span style={{
                  fontSize: 13, fontWeight: isTop ? 600 : 400,
                  color: prob > 0 ? "var(--color-text-primary)" : "var(--color-text-tertiary)",
                }}>
                  {name}
                </span>
                <span style={{
                  fontSize: 14, fontWeight: 500, textAlign: "right",
                  color: prob > 0 ? "var(--color-text-primary)" : "var(--color-text-tertiary)",
                  fontVariantNumeric: "tabular-nums",
                }}>
                  {pct < 0.01 && prob > 0 ? "<0.01" : pct.toFixed(1)}%
                </span>
                <div style={{ paddingLeft: 14 }}>
                  <div style={{
                    height: 14, borderRadius: 3,
                    width: `${barWidth}%`,
                    minWidth: prob > 0 ? 2 : 0,
                    background: isTop
                      ? "linear-gradient(90deg, #e8b931, #f0d060)"
                      : "rgba(128,128,128,0.2)",
                    transition: "width 0.3s ease",
                  }} />
                </div>
              </div>
            );
          })}

          <div style={{
            padding: "8px 14px", fontSize: 11, color: "var(--color-text-tertiary)",
            background: "var(--color-background-secondary)",
            borderTop: "1px solid rgba(128,128,128,0.15)",
          }}>
            {7 - selected.length <= 3
              ? `Exact enumeration · ${selected.length} cards shown · ${7-selected.length} remaining`
              : `Monte Carlo · ${selected.length} cards shown · ${7-selected.length} remaining`
            }
          </div>
        </div>
      )}
    </div>
  );
}
