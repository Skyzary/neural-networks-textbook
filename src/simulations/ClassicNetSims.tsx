import React, { useState, useMemo } from 'react';
import { RotateCcw, StepForward, Shuffle, Play } from 'lucide-react';

/* ============================================================================
   6. OVERFITTING & L2 REGULARIZATION LAB (Лекція 6 / Лекція 7 PDF)
   ============================================================================ */
const RAW_POINTS = [
  { x: -1.0, y: -0.75 },
  { x: -0.75, y: -0.45 },
  { x: -0.5, y: 0.12 },
  { x: -0.25, y: 0.42 },
  { x: 0.0, y: 0.25 },
  { x: 0.25, y: -0.15 },
  { x: 0.5, y: -0.35 },
  { x: 0.75, y: 0.18 },
  { x: 1.0, y: 0.82 },
];
const VAL_POINTS = [
  { x: -0.88, y: -0.68 },
  { x: -0.38, y: 0.22 },
  { x: 0.12, y: 0.05 },
  { x: 0.62, y: -0.12 },
  { x: 0.88, y: 0.55 },
];

function solveRidge(points: { x: number; y: number }[], deg: number, lambda: number): number[] {
  const m = deg + 1;
  const A = Array.from({ length: m }, () => Array(m).fill(0));
  const b = Array(m).fill(0);
  for (const p of points) {
    const phi = Array.from({ length: m }, (_, k) => Math.pow(p.x, k));
    for (let i = 0; i < m; i++) {
      b[i] += phi[i] * p.y;
      for (let j = 0; j < m; j++) {
        A[i][j] += phi[i] * phi[j];
      }
    }
  }
  for (let i = 1; i < m; i++) A[i][i] += lambda;
  // Gaussian elimination
  for (let i = 0; i < m; i++) {
    let maxR = i;
    for (let r = i + 1; r < m; r++) if (Math.abs(A[r][i]) > Math.abs(A[maxR][i])) maxR = r;
    [A[i], A[maxR]] = [A[maxR], A[i]];
    [b[i], b[maxR]] = [b[maxR], b[i]];
    const diag = A[i][i] || 1e-9;
    for (let j = i; j < m; j++) A[i][j] /= diag;
    b[i] /= diag;
    for (let r = 0; r < m; r++) {
      if (r === i) continue;
      const f = A[r][i];
      for (let j = i; j < m; j++) A[r][j] -= f * A[i][j];
      b[r] -= f * b[i];
    }
  }
  return b;
}

const evalPoly = (coeffs: number[], x: number) =>
  coeffs.reduce((acc, c, k) => acc + c * Math.pow(x, k), 0);

export const OverfittingRegSim: React.FC = () => {
  const [degree, setDegree] = useState(7);
  const [lambda, setLambda] = useState(0.0);

  const coeffs = useMemo(() => solveRidge(RAW_POINTS, degree, lambda), [degree, lambda]);
  const trainMse = useMemo(
    () => RAW_POINTS.reduce((s, p) => s + Math.pow(evalPoly(coeffs, p.x) - p.y, 2), 0) / RAW_POINTS.length,
    [coeffs]
  );
  const valMse = useMemo(
    () => VAL_POINTS.reduce((s, p) => s + Math.pow(evalPoly(coeffs, p.x) - p.y, 2), 0) / VAL_POINTS.length,
    [coeffs]
  );

  const W = 400, H = 200;
  const px = (x: number) => 30 + ((x + 1.1) / 2.2) * (W - 60);
  const py = (y: number) => H - 25 - ((Math.max(-1.4, Math.min(1.4, y)) + 1.4) / 2.8) * (H - 50);

  const curveD = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 100; i++) {
      const x = -1.05 + (i / 100) * 2.1;
      pts.push(`${i === 0 ? 'M' : 'L'} ${px(x).toFixed(1)} ${py(evalPoly(coeffs, x)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [coeffs]);

  const status =
    degree <= 1
      ? { label: 'Недонавчання (Underfitting)', color: 'bg-amber-50 text-amber-800 border-amber-200' }
      : valMse > trainMse * 3.2 && valMse > 0.05
      ? { label: 'Перенавчання (Overfitting)', color: 'bg-rose-50 text-rose-800 border-rose-200' }
      : { label: 'Оптимальний баланс (Узагальнення)', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-stone-50 p-3 border border-stone-200/80">
          <div className="flex justify-between text-xs mb-1">
            <span>Складність моделі (степінь полінома)</span>
            <span className="font-mono font-semibold">{degree}</span>
          </div>
          <input type="range" min={1} max={8} step={1} value={degree} onChange={(e) => setDegree(parseInt(e.target.value, 10))} className="w-full" />
        </div>
        <div className="rounded-xl bg-stone-50 p-3 border border-stone-200/80">
          <div className="flex justify-between text-xs mb-1">
            <span>L2-регуляризація λ</span>
            <span className="font-mono font-semibold">{lambda.toFixed(3)}</span>
          </div>
          <input type="range" min={0} max={0.5} step={0.005} value={lambda} onChange={(e) => setLambda(parseFloat(e.target.value))} className="w-full" />
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl bg-stone-50 border border-stone-200">
        <line x1={30} y1={py(0)} x2={W - 30} y2={py(0)} stroke="#e2e8f0" />
        <path d={curveD} fill="none" stroke="#4f46e5" strokeWidth="2.5" />
        {RAW_POINTS.map((p, i) => (
          <circle key={`t-${i}`} cx={px(p.x)} cy={py(p.y)} r="5" fill="#1e293b" />
        ))}
        {VAL_POINTS.map((p, i) => (
          <circle key={`v-${i}`} cx={px(p.x)} cy={py(p.y)} r="5" fill="#10b981" stroke="#fff" strokeWidth="1.5" />
        ))}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-3 text-xs font-mono">
          <span className="rounded-lg bg-stone-100 px-2.5 py-1">● Train MSE: <strong>{trainMse.toFixed(4)}</strong></span>
          <span className="rounded-lg bg-emerald-50 text-emerald-800 px-2.5 py-1">● Val MSE: <strong>{valMse.toFixed(4)}</strong></span>
        </div>
        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${status.color}`}>
          {status.label}
        </span>
      </div>
    </div>
  );
};

/* ============================================================================
   7. HAMMING NETWORK & MAXNET (Лекція 7 / l_3_Хемінг.pdf)
   ============================================================================ */
const HAMMING_PROTOS: { name: string; vec: number[] }[] = [
  { name: 'V₁ (I)', vec: [-1, 1, -1, -1, 1, -1, -1, 1, -1] },
  { name: 'V₂ (П)', vec: [1, 1, 1, 1, -1, 1, 1, -1, 1] },
  { name: 'V₃ (Н)', vec: [1, -1, 1, 1, 1, 1, 1, -1, 1] },
  { name: 'V₄ (Г)', vec: [1, 1, 1, 1, -1, -1, 1, -1, -1] },
];

export const HammingMaxnetSim: React.FC = () => {
  const [input, setInput] = useState<number[]>([-1, -1, 1, 1, 1, 1, 1, -1, 1]);
  const [iter, setIter] = useState(0);
  const eps = 0.22;

  const { zScores, maxnetHistory } = useMemo(() => {
    const m = 9;
    const z = HAMMING_PROTOS.map((p) => {
      const dot = p.vec.reduce((acc, v, i) => acc + (v / 2) * input[i], 0) + m / 2;
      return dot * 0.1; // k1 = 0.1
    });
    const hist: number[][] = [z];
    let cur = [...z];
    for (let t = 0; t < 8; t++) {
      const sum = cur.reduce((a, b) => a + b, 0);
      const next = cur.map((val) => Math.max(0, val - eps * (sum - val)));
      hist.push(next);
      cur = next;
    }
    return { zScores: z, maxnetHistory: hist };
  }, [input]);

  const activeRow = maxnetHistory[Math.min(iter, maxnetHistory.length - 1)];
  const winners = activeRow.map((v, i) => (v > 0.001 ? i : -1)).filter((i) => i >= 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-5 md:grid-cols-2 items-start">
        <div className="space-y-3">
          <div className="text-xs font-semibold text-stone-600">
            Вхідний образ 3×3 (клікайте по пікселях, щоб додати шум):
          </div>
          <div className="grid grid-cols-3 gap-1.5 w-36">
            {input.map((v, i) => (
              <button
                key={i}
                onClick={() => {
                  const next = [...input];
                  next[i] = v === 1 ? -1 : 1;
                  setInput(next);
                  setIter(0);
                }}
                className={`h-11 w-11 rounded-lg border font-mono text-xs font-bold transition cursor-pointer ${
                  v === 1
                    ? 'bg-indigo-600 text-white border-indigo-700'
                    : 'bg-stone-100 text-stone-400 border-stone-200 hover:bg-stone-200'
                }`}
              >
                {v === 1 ? '+1' : '-1'}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {HAMMING_PROTOS.map((p, idx) => (
              <button
                key={idx}
                onClick={() => { setInput([...p.vec]); setIter(0); }}
                className="rounded-md bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-200 cursor-pointer"
              >
                Еталон {p.name}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-600">
              Шар MAXNET (ітерація t = {iter}, ε = {eps})
            </span>
            <div className="flex gap-1.5">
              <button
                onClick={() => setIter((i) => Math.min(8, i + 1))}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
              >
                <StepForward className="h-3.5 w-3.5" /> Крок
              </button>
              <button
                onClick={() => setIter(0)}
                className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs text-stone-600 cursor-pointer"
              >
                t=0
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {HAMMING_PROTOS.map((p, idx) => {
              const val = activeRow[idx];
              const pct = Math.min(100, (val / 0.9) * 100);
              const isWin = winners.length === 1 && winners[0] === idx;
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <span className={isWin ? 'font-bold text-emerald-700' : 'text-stone-700'}>
                      {p.name} (Z={zScores[idx].toFixed(2)})
                    </span>
                    <span className="font-semibold">{val.toFixed(3)}</span>
                  </div>
                  <div className="h-3 rounded-full bg-stone-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isWin ? 'bg-emerald-500' : 'bg-indigo-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="rounded-lg bg-stone-50 border border-stone-200 px-3 py-2 text-xs text-stone-700">
            {winners.length === 1
              ? `Переможець: ${HAMMING_PROTOS[winners[0]].name} (Y = 1).`
              : winners.length === 0
              ? 'Нічия! Усі нейрони обнулилися (класичний недолік MAXNET при рівній відстані Хеммінга).'
              : 'Натискайте «Крок», щоб спостерігати взаємне гальмування нейронів MAXNET.'}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   8. RBF NETWORK & PNN SIGMA PLAYGROUND (Лекція 8)
   ============================================================================ */
const RBF_CENTERS = [
  { x: -1.6, y: 1.0, cls: 1 },
  { x: -0.3, y: -0.8, cls: -1 },
  { x: 0.9, y: 0.9, cls: 1 },
  { x: 1.8, y: -0.7, cls: -1 },
];

export const RbfPnnSim: React.FC = () => {
  const [sigma, setSigma] = useState(0.75);
  const [probeX, setProbeX] = useState(0.2);

  const W = 400, H = 190;
  const px = (x: number) => 25 + ((x + 2.5) / 5) * (W - 50);
  const py = (y: number) => H / 2 - y * 65;

  const rbfVal = (x: number, cx: number) => Math.exp(-Math.pow(x - cx, 2) / (2 * sigma * sigma));
  const combined = (x: number) => RBF_CENTERS.reduce((s, c) => s + c.cls * rbfVal(x, c.x), 0);

  const sumPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 120; i++) {
      const x = -2.5 + (i / 120) * 5;
      pts.push(`${i === 0 ? 'M' : 'L'} ${px(x).toFixed(1)} ${py(combined(x)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [sigma]);

  const outVal = combined(probeX);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-stone-50 p-3 border border-stone-200/80">
          <div className="flex justify-between text-xs mb-1">
            <span>Ширина гаусівського ядра σ</span>
            <span className="font-mono font-semibold">{sigma.toFixed(2)}</span>
          </div>
          <input type="range" min={0.18} max={1.8} step={0.05} value={sigma} onChange={(e) => setSigma(parseFloat(e.target.value))} className="w-full" />
        </div>
        <div className="rounded-xl bg-stone-50 p-3 border border-stone-200/80">
          <div className="flex justify-between text-xs mb-1">
            <span>Тестова точка x</span>
            <span className="font-mono font-semibold">{probeX.toFixed(2)}</span>
          </div>
          <input type="range" min={-2.3} max={2.3} step={0.05} value={probeX} onChange={(e) => setProbeX(parseFloat(e.target.value))} className="w-full" />
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl bg-stone-50 border border-stone-200">
        <line x1={25} y1={H / 2} x2={W - 25} y2={H / 2} stroke="#cbd5e1" />
        {RBF_CENTERS.map((c, i) => {
          const pts: string[] = [];
          for (let k = 0; k <= 80; k++) {
            const x = -2.5 + (k / 80) * 5;
            pts.push(`${k === 0 ? 'M' : 'L'} ${px(x).toFixed(1)} ${py(c.cls * rbfVal(x, c.x)).toFixed(1)}`);
          }
          return (
            <path
              key={i}
              d={pts.join(' ')}
              fill="none"
              stroke={c.cls > 0 ? '#10b981' : '#f43f5e'}
              strokeWidth="1.2"
              strokeDasharray="4 3"
              opacity="0.7"
            />
          );
        })}
        <path d={sumPath} fill="none" stroke="#4f46e5" strokeWidth="2.5" />
        <line x1={px(probeX)} y1={15} x2={px(probeX)} y2={H - 15} stroke="#f59e0b" strokeDasharray="3 3" />
        <circle cx={px(probeX)} cy={py(outVal)} r="5.5" fill="#4f46e5" stroke="#fff" strokeWidth="2" />
      </svg>

      <div className="flex flex-wrap justify-between gap-2 text-xs bg-stone-50 rounded-lg px-3.5 py-2 border border-stone-200">
        <span>Вихід RBFN: <strong className="font-mono text-indigo-700">y({probeX.toFixed(2)}) = {outVal.toFixed(3)}</strong></span>
        <span>
          Клас PNN/RBF:{' '}
          <strong className={outVal >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
            {outVal >= 0 ? 'Клас +1' : 'Клас −1'}
          </strong>
        </span>
      </div>
    </div>
  );
};

/* ============================================================================
   9. HOPFIELD ASSOCIATIVE MEMORY & LYAPUNOV ENERGY (Лекція 9 / l_4_Хопфілд.pdf)
   ============================================================================ */
const HOP_H = [1, -1, 1, 1, 1, 1, 1, -1, 1]; // Літера Н (з Прикладу 1)
const HOP_T = [1, 1, 1, -1, 1, -1, -1, 1, -1]; // Літера Т (з Прикладу 1)

function buildHopfieldW(patterns: number[][]): number[][] {
  const n = patterns[0].length;
  const W = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      W[i][j] = patterns.reduce((s, p) => s + p[i] * p[j], 0);
    }
  }
  return W;
}

const HOP_W = buildHopfieldW([HOP_H, HOP_T]);

function hopEnergy(state: number[]): number {
  let e = 0;
  for (let i = 0; i < state.length; i++) {
    for (let j = 0; j < state.length; j++) {
      e -= 0.5 * HOP_W[i][j] * state[i] * state[j];
    }
  }
  return e;
}

export const HopfieldMemorySim: React.FC = () => {
  const [state, setState] = useState<number[]>([1, 1, 1, 1, 1, 1, 1, 1, 1]);
  const [energyHist, setEnergyHist] = useState<number[]>(() => [hopEnergy([1, 1, 1, 1, 1, 1, 1, 1, 1])]);

  const recallStep = () => {
    const next = [...state];
    // Asynchronous sweep over neurons
    for (let i = 0; i < next.length; i++) {
      let sum = 0;
      for (let j = 0; j < next.length; j++) sum += HOP_W[i][j] * next[j];
      if (sum > 0) next[i] = 1;
      else if (sum < 0) next[i] = -1;
    }
    setState(next);
    setEnergyHist((h) => [...h.slice(-9), hopEnergy(next)]);
  };

  const resetTo = (arr: number[]) => {
    setState([...arr]);
    setEnergyHist([hopEnergy(arr)]);
  };

  const addNoise = () => {
    const next = [...state];
    const idx = Math.floor(Math.random() * 9);
    next[idx] = -next[idx];
    resetTo(next);
  };

  const curE = hopEnergy(state);
  const matchH = state.every((v, i) => v === HOP_H[i]);
  const matchT = state.every((v, i) => v === HOP_T[i]);

  return (
    <div className="space-y-4">
      <div className="grid gap-5 md:grid-cols-2 items-center">
        <div className="space-y-3">
          <div className="text-xs font-semibold text-stone-600">
            Стан 9-нейронної мережі Хопфілда (еталони «Н» і «Т»):
          </div>
          <div className="grid grid-cols-3 gap-1.5 w-36">
            {state.map((v, i) => (
              <button
                key={i}
                onClick={() => {
                  const next = [...state];
                  next[i] = -v;
                  resetTo(next);
                }}
                className={`h-11 w-11 rounded-lg border font-mono text-xs font-bold transition cursor-pointer ${
                  v === 1 ? 'bg-indigo-600 text-white border-indigo-700' : 'bg-stone-100 text-stone-400 border-stone-200'
                }`}
              >
                {v === 1 ? '+1' : '-1'}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => resetTo(HOP_H)} className="rounded-md bg-stone-100 px-2.5 py-1 text-xs font-medium hover:bg-stone-200 cursor-pointer">Еталон «Н»</button>
            <button onClick={() => resetTo(HOP_T)} className="rounded-md bg-stone-100 px-2.5 py-1 text-xs font-medium hover:bg-stone-200 cursor-pointer">Еталон «Т»</button>
            <button onClick={addNoise} className="inline-flex items-center gap-1 rounded-md bg-amber-100 text-amber-900 px-2.5 py-1 text-xs font-medium hover:bg-amber-200 cursor-pointer">
              <Shuffle className="h-3 w-3" /> Спотворити піксель
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="rounded-lg bg-stone-50 border border-stone-200 px-3 py-2 text-xs font-mono">
              Енергія Ляпунова E = <strong className="text-indigo-700">{curE.toFixed(1)}</strong>
            </div>
            <button
              onClick={recallStep}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" /> Крок релаксації
            </button>
          </div>

          <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
            <div className="text-[11px] text-stone-500 mb-1.5">Динаміка енергії E (монотонно не зростає, ΔE ≤ 0):</div>
            <div className="flex items-end gap-1.5 h-16">
              {energyHist.map((e, i) => {
                const hPct = Math.max(12, Math.min(100, ((e + 45) / 55) * 100));
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
                    <span className="text-[9px] font-mono text-stone-500">{e.toFixed(0)}</span>
                    <div className="w-full rounded-t bg-indigo-500" style={{ height: `${hPct}%` }} />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="text-xs font-medium">
            {matchH ? (
              <span className="text-emerald-700">✓ Атрактор знайдено: еталон «Н» відновлено!</span>
            ) : matchT ? (
              <span className="text-emerald-700">✓ Атрактор знайдено: еталон «Т» відновлено!</span>
            ) : (
              <span className="text-stone-600">Спотворіть образ і натисніть «Крок релаксації», щоб мережа зійшлася до атрактора.</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   10. ELMAN & JORDAN CONTEXT LAYER SIMULATOR (Лекція 10 / Лекція 9 PDF)
   ============================================================================ */
const SEQ = ['A', 'B', 'C', 'A', 'B', 'C'];
const EMB: Record<string, [number, number]> = { A: [1, 0], B: [0, 1], C: [-1, -1] };

export const ElmanJordanSim: React.FC = () => {
  const [arch, setArch] = useState<'elman' | 'jordan'>('elman');
  const [t, setT] = useState(0);

  const trace = useMemo(() => {
    let ctx: [number, number] = [0, 0];
    const rows: { step: number; sym: string; ctx: [number, number]; h: [number, number]; y: [number, number] }[] = [];
    for (let i = 0; i < SEQ.length; i++) {
      const sym = SEQ[i];
      const x = EMB[sym];
      const h: [number, number] = [
        Math.tanh(0.8 * x[0] + 0.5 * ctx[0] - 0.3 * ctx[1]),
        Math.tanh(0.8 * x[1] - 0.4 * ctx[0] + 0.6 * ctx[1]),
      ];
      const y: [number, number] = [Math.tanh(0.9 * h[0] + 0.2 * h[1]), Math.tanh(-0.2 * h[0] + 0.9 * h[1])];
      rows.push({ step: i, sym, ctx: [...ctx], h, y });
      ctx = arch === 'elman' ? h : y;
    }
    return rows;
  }, [arch]);

  const cur = trace[t];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            onClick={() => { setArch('elman'); setT(0); }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              arch === 'elman' ? 'bg-indigo-600 text-white' : 'bg-stone-100 text-stone-700'
            }`}
          >
            Мережа Елмана (c(t) = h(t−1))
          </button>
          <button
            onClick={() => { setArch('jordan'); setT(0); }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              arch === 'jordan' ? 'bg-indigo-600 text-white' : 'bg-stone-100 text-stone-700'
            }`}
          >
            Мережа Джордана (c(t) = y(t−1))
          </button>
        </div>
        <div className="flex gap-1.5">
          <button
            onClick={() => setT((v) => (v + 1) % SEQ.length)}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
          >
            <StepForward className="h-3.5 w-3.5" /> Такт t = {t} → {(t + 1) % SEQ.length}
          </button>
          <button onClick={() => setT(0)} className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs text-stone-600 cursor-pointer">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex gap-1.5">
        {SEQ.map((s, idx) => (
          <button
            key={idx}
            onClick={() => setT(idx)}
            className={`flex-1 rounded-lg py-2 text-center font-mono text-xs font-bold border transition cursor-pointer ${
              idx === t
                ? 'bg-indigo-600 text-white border-indigo-700'
                : idx < t
                ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                : 'bg-stone-50 text-stone-500 border-stone-200'
            }`}
          >
            t={idx}: {s}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-3 text-xs font-mono">
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
          <div className="text-[11px] font-sans font-semibold text-amber-900 mb-1">
            Контекстний шар c(t)
          </div>
          <div>[{cur.ctx[0].toFixed(2)}, {cur.ctx[1].toFixed(2)}]</div>
          <div className="text-[10px] font-sans text-amber-800 mt-1">
            Копія {arch === 'elman' ? 'прихованого h(t−1)' : 'вихідного y(t−1)'}
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3">
          <div className="text-[11px] font-sans font-semibold text-indigo-900 mb-1">
            Прихований шар h(t)
          </div>
          <div>[{cur.h[0].toFixed(2)}, {cur.h[1].toFixed(2)}]</div>
          <div className="text-[10px] font-sans text-indigo-800 mt-1">
            Вхід x(t)=«{cur.sym}» + контекст
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
          <div className="text-[11px] font-sans font-semibold text-emerald-900 mb-1">
            Вихідний шар y(t)
          </div>
          <div>[{cur.y[0].toFixed(2)}, {cur.y[1].toFixed(2)}]</div>
          <div className="text-[10px] font-sans text-emerald-800 mt-1">
            Стан на кроці t = {cur.step}
          </div>
        </div>
      </div>
    </div>
  );
};
