import React, { useState, useMemo } from 'react';
import { RotateCcw, StepForward, ArrowLeftRight } from 'lucide-react';

/* ============================================================================
   11. KOSKO BAM (BIDIRECTIONAL ASSOCIATIVE MEMORY) (Лекція 11 / Лекція 10 PDF)
   ============================================================================ */
const BAM_PAIRS = [
  { name: 'Пара 1', x: [1, -1, 1, -1, 1, -1], y: [1, 1, -1, -1] },
  { name: 'Пара 2', x: [1, 1, 1, -1, -1, -1], y: [-1, 1, 1, -1] },
];

const BAM_W = (() => {
  const W = Array.from({ length: 6 }, () => Array(4).fill(0));
  for (const p of BAM_PAIRS) {
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 4; j++) W[i][j] += p.x[i] * p.y[j];
    }
  }
  return W;
})();

export const BoltzmannAnnealingSim: React.FC = () => {
  const [xVec, setXVec] = useState<number[]>([1, -1, 1, 1, 1, -1]);
  const [yVec, setYVec] = useState<number[]>([1, 1, -1, -1]);
  const [dir, setDir] = useState<'X→Y' | 'Y→X'>('X→Y');

  const propagateXY = () => {
    const nextY = Array.from({ length: 4 }, (_, j) => {
      const s = xVec.reduce((acc, xv, i) => acc + xv * BAM_W[i][j], 0);
      return s >= 0 ? 1 : -1;
    });
    setYVec(nextY);
    setDir('X→Y');
  };

  const propagateYX = () => {
    const nextX = Array.from({ length: 6 }, (_, i) => {
      const s = yVec.reduce((acc, yv, j) => acc + yv * BAM_W[i][j], 0);
      return s >= 0 ? 1 : -1;
    });
    setXVec(nextX);
    setDir('Y→X');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {BAM_PAIRS.map((p, idx) => (
            <button
              key={idx}
              onClick={() => { setXVec([...p.x]); setYVec([...p.y]); }}
              className="rounded-lg bg-stone-100 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-200 cursor-pointer"
            >
              Завантажити {p.name}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            onClick={propagateXY}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            X → Y (S⁽²⁾ = sign(Wᵀ·X))
          </button>
          <button
            onClick={propagateYX}
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
          >
            Y → X (S⁽¹⁾ = sign(W·Y))
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] items-center">
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 space-y-2">
          <div className="text-xs font-semibold text-stone-700">Вектор X (клікайте для спотворення):</div>
          <div className="flex gap-1.5">
            {xVec.map((v, i) => (
              <button
                key={i}
                onClick={() => { const n = [...xVec]; n[i] = -v; setXVec(n); }}
                className={`flex-1 py-2 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                  v === 1 ? 'bg-indigo-600 text-white border-indigo-700' : 'bg-white text-stone-500 border-stone-200'
                }`}
              >
                {v === 1 ? '+1' : '-1'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center text-stone-400">
          <ArrowLeftRight className="h-5 w-5 text-indigo-500" />
          <span className="text-[10px] font-mono mt-0.5">{dir}</span>
        </div>

        <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 space-y-2">
          <div className="text-xs font-semibold text-stone-700">Асоціативний вектор Y:</div>
          <div className="flex gap-1.5">
            {yVec.map((v, i) => (
              <button
                key={i}
                onClick={() => { const n = [...yVec]; n[i] = -v; setYVec(n); }}
                className={`flex-1 py-2 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                  v === 1 ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-white text-stone-500 border-stone-200'
                }`}
              >
                {v === 1 ? '+1' : '-1'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="text-xs text-stone-600">
        Спотворіть 1–2 біти у векторі X та виконайте <strong>X → Y</strong>, а потім <strong>Y → X</strong> — двонаправлена асоціативна пам'ять Коско (ДАП) відновить резонансну пару.
      </p>
    </div>
  );
};

/* ============================================================================
   12. KOHONEN SOM 2D SELF-ORGANIZING MAP (Лекція 12 / L_6_Kohonen.pdf)
   ============================================================================ */
interface Pt { x: number; y: number }
function makeInitialGrid(): Pt[][] {
  return Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 5 }, (_, c) => ({
      x: 0.3 + c * 0.1 + (Math.random() - 0.5) * 0.04,
      y: 0.3 + r * 0.1 + (Math.random() - 0.5) * 0.04,
    }))
  );
}

const SOM_CLUSTERS: Pt[] = [
  ...Array.from({ length: 12 }, (_, i) => ({ x: 0.2 + Math.cos(i) * 0.1, y: 0.22 + Math.sin(i) * 0.1 })),
  ...Array.from({ length: 12 }, (_, i) => ({ x: 0.8 + Math.cos(i) * 0.1, y: 0.25 + Math.sin(i) * 0.1 })),
  ...Array.from({ length: 12 }, (_, i) => ({ x: 0.5 + Math.cos(i) * 0.12, y: 0.8 + Math.sin(i) * 0.1 })),
];

export const KohonenSomSim: React.FC = () => {
  const [grid, setGrid] = useState<Pt[][]>(() => makeInitialGrid());
  const [alpha, setAlpha] = useState(0.5);
  const [radius, setRadius] = useState(1.6);
  const [iters, setIters] = useState(0);

  const trainBatch = (steps = 15) => {
    const next = grid.map((row) => row.map((p) => ({ ...p })));
    let a = alpha;
    for (let s = 0; s < steps; s++) {
      const sample = SOM_CLUSTERS[Math.floor(Math.random() * SOM_CLUSTERS.length)];
      let bestR = 0, bestC = 0, bestD = Infinity;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const d = Math.hypot(next[r][c].x - sample.x, next[r][c].y - sample.y);
          if (d < bestD) { bestD = d; bestR = r; bestC = c; }
        }
      }
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const gridDist = Math.hypot(r - bestR, c - bestC);
          if (gridDist <= radius) {
            const h = Math.exp(-(gridDist * gridDist) / (2 * Math.max(0.25, radius * radius * 0.4)));
            next[r][c].x += a * h * (sample.x - next[r][c].x);
            next[r][c].y += a * h * (sample.y - next[r][c].y);
          }
        }
      }
      a *= 0.99;
    }
    setGrid(next);
    setIters((n) => n + steps);
  };

  const sz = 250;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            onClick={() => trainBatch(20)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            <StepForward className="h-3.5 w-3.5" /> +20 ітерацій (всього {iters})
          </button>
          <button
            onClick={() => { setGrid(makeInitialGrid()); setIters(0); }}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-600 hover:bg-stone-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Скинути сітку
          </button>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 items-center">
        <svg viewBox={`0 0 ${sz} ${sz}`} className="w-full max-w-[250px] mx-auto rounded-xl bg-stone-50 border border-stone-200">
          {SOM_CLUSTERS.map((p, i) => (
            <circle key={i} cx={p.x * sz} cy={p.y * sz} r="3" fill="#cbd5e1" />
          ))}
          {grid.map((row, r) =>
            row.map((p, c) => (
              <g key={`${r}-${c}`}>
                {c < 4 && (
                  <line x1={p.x * sz} y1={p.y * sz} x2={grid[r][c + 1].x * sz} y2={grid[r][c + 1].y * sz} stroke="#6366f1" strokeWidth="1.5" />
                )}
                {r < 4 && (
                  <line x1={p.x * sz} y1={p.y * sz} x2={grid[r + 1][c].x * sz} y2={grid[r + 1][c].y * sz} stroke="#6366f1" strokeWidth="1.5" />
                )}
                <circle cx={p.x * sz} cy={p.y * sz} r="4.5" fill="#4f46e5" stroke="#fff" strokeWidth="1.2" />
              </g>
            ))
          )}
        </svg>

        <div className="space-y-3">
          <div className="rounded-xl bg-stone-50 p-3 border border-stone-200/80">
            <div className="flex justify-between text-xs mb-1">
              <span>Коефіцієнт навчання α</span>
              <span className="font-mono font-semibold">{alpha.toFixed(2)}</span>
            </div>
            <input type="range" min={0.05} max={0.9} step={0.05} value={alpha} onChange={(e) => setAlpha(parseFloat(e.target.value))} className="w-full" />
          </div>
          <div className="rounded-xl bg-stone-50 p-3 border border-stone-200/80">
            <div className="flex justify-between text-xs mb-1">
              <span>Радіус околиці R</span>
              <span className="font-mono font-semibold">{radius.toFixed(1)}</span>
            </div>
            <input type="range" min={0.5} max={3.0} step={0.1} value={radius} onChange={(e) => setRadius(parseFloat(e.target.value))} className="w-full" />
          </div>
          <p className="text-xs text-stone-600 leading-relaxed">
            Сірі точки — 3 кластери вхідних даних. Синя 5×5 решітка нейронів Кохонена «розтягується» на дані, зберігаючи топологічне сусідство.
          </p>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   13. ART-1 VIGILANCE (ρ) & RESONANCE LAB (Лекція 13 / L_7_ART-1.pdf)
   ============================================================================ */
const ART_VECTORS = [
  { id: 'S₁', v: [1, 1, 0, 0, 0] },
  { id: 'S₂', v: [0, 0, 1, 1, 0] },
  { id: 'S₃', v: [1, 0, 0, 0, 0] },
  { id: 'S₄', v: [0, 0, 0, 1, 1] },
];

export const Art1VigilanceSim: React.FC = () => {
  const [rho, setRho] = useState(0.45);

  const clusters = useMemo(() => {
    const L = 2;
    const n = 5;
    const prototypes: { id: string; t: number[]; b: number[]; members: string[] }[] = [];

    for (const sample of ART_VECTORS) {
      const normS = sample.v.reduce((a, b) => a + b, 0);
      // Score existing clusters
      const scored = prototypes
        .map((c, idx) => ({ idx, score: sample.v.reduce((acc, x, i) => acc + x * c.b[i], 0) }))
        .sort((a, b) => b.score - a.score);

      let placed = false;
      for (const cand of scored) {
        const c = prototypes[cand.idx];
        const inter = sample.v.map((x, i) => x * c.t[i]);
        const normZ = inter.reduce((a, b) => a + b, 0);
        if (normZ / normS >= rho) {
          c.t = inter;
          c.b = inter.map((z) => (L * z) / (L - 1 + normZ));
          c.members.push(sample.id);
          placed = true;
          break;
        }
      }
      if (!placed) {
        prototypes.push({
          id: `Y${prototypes.length + 1}`,
          t: [...sample.v],
          b: sample.v.map((z) => (L * z) / (L - 1 + normS)),
          members: [sample.id],
        });
      }
    }
    return prototypes;
  }, [rho]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-stone-50 p-3.5 border border-stone-200/80">
        <div className="flex justify-between text-xs mb-1">
          <span>Параметр пильності (vigilance) ρ — спробуйте 0.45 vs 0.80 з лекції!</span>
          <span className="font-mono font-bold text-indigo-700">ρ = {rho.toFixed(2)}</span>
        </div>
        <input type="range" min={0.1} max={1.0} step={0.05} value={rho} onChange={(e) => setRho(parseFloat(e.target.value))} className="w-full" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {clusters.map((c) => (
          <div key={c.id} className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-indigo-800">Кластер {c.id}</span>
              <span className="rounded-full bg-white border border-indigo-200 px-2 py-0.5 text-[11px] font-mono text-indigo-700">
                {c.members.join(', ')}
              </span>
            </div>
            <div className="text-xs font-mono text-stone-700">
              Прототип T = [{c.t.join(', ')}]
            </div>
          </div>
        ))}
      </div>

      <div className="text-xs text-stone-600 bg-stone-50 rounded-lg px-3 py-2 border border-stone-200">
        Сформовано кластерів: <strong className="text-indigo-700">{clusters.length}</strong> з 4 векторів (S₁=[1,1,0,0,0], S₂=[0,0,1,1,0], S₃=[1,0,0,0,0], S₄=[0,0,0,1,1]). Чим вище ρ, тим тонша кластеризація!
      </div>
    </div>
  );
};

/* ============================================================================
   14. DEEP HIERARCHY & VANISHING GRADIENT FLOW (Лекція 14 / L_9 PDF)
   ============================================================================ */
export const DeepGradientsSim: React.FC = () => {
  const [depth, setDepth] = useState(8);
  const [mode, setMode] = useState<'sigmoid' | 'relu' | 'resnet'>('sigmoid');

  const grads = useMemo(() => {
    const arr: number[] = [];
    let g = 1.0;
    for (let l = depth; l >= 1; l--) {
      arr.unshift(g);
      if (mode === 'sigmoid') g *= 0.25; // max derivative of sigmoid is 0.25
      else if (mode === 'relu') g *= 0.85;
      else g = g * 0.85 + 0.15; // skip connection highway
    }
    return arr;
  }, [depth, mode]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {[
            { id: 'sigmoid', label: 'Sigmoid (згасання)' },
            { id: 'relu', label: 'ReLU (стабільніше)' },
            { id: 'resnet', label: 'ReLU + Skip Connections' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id as 'sigmoid' | 'relu' | 'resnet')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                mode === m.id ? 'bg-indigo-600 text-white' : 'bg-stone-100 text-stone-700'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span>Глибина: <strong className="font-mono">{depth}</strong> шарів</span>
          <input type="range" min={3} max={12} value={depth} onChange={(e) => setDepth(parseInt(e.target.value, 10))} className="w-24" />
        </div>
      </div>

      <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
        <div className="text-xs text-stone-500 mb-3">
          Відносна величина градієнта |∂L/∂Wₗ| від першого шару до виходу:
        </div>
        <div className="flex items-end gap-2 h-32">
          {grads.map((g, idx) => (
            <div key={idx} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
              <span className="text-[9px] font-mono text-stone-500">
                {g < 0.001 ? '<1e-3' : g.toFixed(2)}
              </span>
              <div
                className={`w-full rounded-t-md transition-all duration-300 ${
                  g < 0.05 ? 'bg-rose-400' : g < 0.3 ? 'bg-amber-400' : 'bg-emerald-500'
                }`}
                style={{ height: `${Math.max(4, g * 100)}%` }}
              />
              <span className="text-[10px] font-mono text-stone-600">L{idx + 1}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   15. INTERACTIVE 2D CONVOLUTION KERNEL EXPLORER (Лекція 15 / Лекція 11 PDF)
   ============================================================================ */
const IMG_5X5 = [
  [0, 0, 1, 0, 0],
  [0, 1, 1, 1, 0],
  [1, 1, 1, 1, 1],
  [0, 1, 1, 1, 0],
  [0, 0, 1, 0, 0],
];

const KERNELS: Record<string, { name: string; k: number[][] }> = {
  edge: { name: 'Детектор країв', k: [[-1, -1, -1], [-1, 8, -1], [-1, -1, -1]] },
  sobelX: { name: 'Собель (верт. краї)', k: [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]] },
  blur: { name: 'Розмиття (Box Blur)', k: [[1, 1, 1], [1, 1, 1], [1, 1, 1]] },
  sharpen: { name: 'Різкість (Sharpen)', k: [[0, -1, 0], [-1, 5, -1], [0, -1, 0]] },
};

export const CnnConvolutionSim: React.FC = () => {
  const [kernelKey, setKernelKey] = useState('edge');
  const [pos, setPos] = useState<[number, number]>([1, 1]); // 0..2, 0..2
  const kernel = KERNELS[kernelKey].k;

  const featureMap = useMemo(() => {
    return Array.from({ length: 3 }, (_, r) =>
      Array.from({ length: 3 }, (_, c) => {
        let sum = 0;
        for (let kr = 0; kr < 3; kr++) {
          for (let kc = 0; kc < 3; kc++) sum += IMG_5X5[r + kr][c + kc] * kernel[kr][kc];
        }
        return sum;
      })
    );
  }, [kernel]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(KERNELS).map(([key, item]) => (
          <button
            key={key}
            onClick={() => setKernelKey(key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              kernelKey === key ? 'bg-indigo-600 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-3 items-start">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-stone-600">Вхідне зображення 5×5</div>
          <div className="grid grid-cols-5 gap-1 w-44">
            {IMG_5X5.map((row, r) =>
              row.map((val, c) => {
                const inWin = r >= pos[0] && r < pos[0] + 3 && c >= pos[1] && c < pos[1] + 3;
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`h-8 w-8 flex items-center justify-center rounded font-mono text-xs font-bold border ${
                      inWin ? 'ring-2 ring-amber-400 border-amber-500' : 'border-stone-200'
                    } ${val === 1 ? 'bg-indigo-600 text-white' : 'bg-stone-100 text-stone-500'}`}
                  >
                    {val}
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-stone-600">Ядро (фільтр) 3×3</div>
          <div className="grid grid-cols-3 gap-1 w-32">
            {kernel.map((row, r) =>
              row.map((val, c) => (
                <div
                  key={`${r}-${c}`}
                  className="h-9 w-9 flex items-center justify-center rounded bg-amber-50 border border-amber-200 font-mono text-xs font-bold text-amber-900"
                >
                  {val}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-stone-600">Карта ознак 3×3 (клікайте!)</div>
          <div className="grid grid-cols-3 gap-1.5 w-36">
            {featureMap.map((row, r) =>
              row.map((val, c) => {
                const active = pos[0] === r && pos[1] === c;
                return (
                  <button
                    key={`${r}-${c}`}
                    onClick={() => setPos([r, c])}
                    className={`h-10 w-10 rounded-lg font-mono text-xs font-bold border transition cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-700 scale-105'
                        : 'bg-white text-stone-800 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {val}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="text-xs text-stone-600 bg-stone-50 rounded-lg px-3 py-2 border border-stone-200 font-mono">
        Позиція вікна ({pos[0]}, {pos[1]}) → скалярний добуток = <strong className="text-emerald-700">{featureMap[pos[0]][pos[1]]}</strong> • ReLU = <strong>{Math.max(0, featureMap[pos[0]][pos[1]])}</strong>
      </div>
    </div>
  );
};
