import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Play, Pause, RotateCcw, StepForward, Sparkles } from 'lucide-react';

/* ============================================================================
   1. INTERACTIVE ARTIFICIAL NEURON & ACTIVATION FUNCTIONS (Лекція 1)
   ============================================================================ */
type ActType = 'step' | 'bipolar' | 'sigmoid' | 'tanh' | 'relu' | 'linear';

const ACT_INFO: Record<ActType, { name: string; formula: string; fn: (u: number) => number; range: [number, number] }> = {
  step: { name: 'Порогова (Хевісайда)', formula: 'f(u) = 1 якщо u ≥ 0, інакше 0', fn: (u) => (u >= 0 ? 1 : 0), range: [-0.2, 1.2] },
  bipolar: { name: 'Біполярна (sign)', formula: 'f(u) = +1 якщо u ≥ 0, інакше -1', fn: (u) => (u >= 0 ? 1 : -1), range: [-1.3, 1.3] },
  sigmoid: { name: 'Сигмоїда (логістична)', formula: 'f(u) = 1 / (1 + e^(-u))', fn: (u) => 1 / (1 + Math.exp(-u)), range: [-0.2, 1.2] },
  tanh: { name: 'Гіперболічний тангенс', formula: 'f(u) = tanh(u)', fn: (u) => Math.tanh(u), range: [-1.3, 1.3] },
  relu: { name: 'ReLU', formula: 'f(u) = max(0, u)', fn: (u) => Math.max(0, u), range: [-0.5, 4.5] },
  linear: { name: 'Лінійна', formula: 'f(u) = 0.5·u', fn: (u) => 0.5 * u, range: [-2.5, 2.5] },
};

export const NeuronActivationSim: React.FC = () => {
  const [x, setX] = useState([0.8, -0.5, 0.6]);
  const [w, setW] = useState([1.2, -1.0, 0.7]);
  const [b, setB] = useState(-0.2);
  const [act, setAct] = useState<ActType>('sigmoid');

  const u = x[0] * w[0] + x[1] * w[1] + x[2] * w[2] + b;
  const info = ACT_INFO[act];
  const y = info.fn(u);

  const svgW = 360;
  const svgH = 210;
  const uMin = -5;
  const uMax = 5;
  const [yMin, yMax] = info.range;
  const mapX = (val: number) => 36 + ((Math.max(uMin, Math.min(uMax, val)) - uMin) / (uMax - uMin)) * (svgW - 56);
  const mapY = (val: number) => svgH - 28 - ((Math.max(yMin, Math.min(yMax, val)) - yMin) / (yMax - yMin)) * (svgH - 48);

  const pathD = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 120; i++) {
      const ui = uMin + (i / 120) * (uMax - uMin);
      const yi = info.fn(ui);
      pts.push(`${i === 0 ? 'M' : 'L'} ${mapX(ui).toFixed(1)} ${mapY(yi).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [act]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(ACT_INFO) as ActType[]).map((k) => (
          <button
            key={k}
            onClick={() => setAct(k)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              act === k
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            {ACT_INFO[k].name}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50/70 p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Входи xᵢ та синаптичні ваги wᵢ
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className="grid grid-cols-2 gap-3 rounded-lg bg-white p-2.5 border border-stone-200/70">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-mono text-stone-600">x{i + 1}</span>
                  <span className="font-mono font-semibold text-indigo-700">{x[i].toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={-2}
                  max={2}
                  step={0.1}
                  value={x[i]}
                  onChange={(e) => {
                    const next = [...x];
                    next[i] = parseFloat(e.target.value);
                    setX(next);
                  }}
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-mono text-stone-600">w{i + 1}</span>
                  <span className="font-mono font-semibold text-emerald-700">{w[i].toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={-2.5}
                  max={2.5}
                  step={0.1}
                  value={w[i]}
                  onChange={(e) => {
                    const next = [...w];
                    next[i] = parseFloat(e.target.value);
                    setW(next);
                  }}
                  className="w-full"
                />
              </div>
            </div>
          ))}

          <div className="rounded-lg bg-white p-2.5 border border-stone-200/70">
            <div className="flex justify-between text-xs mb-1">
              <span className="font-mono text-stone-600">Зміщення (bias) b</span>
              <span className="font-mono font-semibold text-amber-700">{b.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={-3}
              max={3}
              step={0.1}
              value={b}
              onChange={(e) => setB(parseFloat(e.target.value))}
              className="w-full"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-stone-200 bg-white p-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-stone-50 p-3 border border-stone-200/70">
              <div className="text-[11px] text-stone-500">Індуковане поле u = Σwᵢxᵢ + b</div>
              <div className="font-mono text-xl font-bold text-stone-900 mt-0.5">{u.toFixed(3)}</div>
            </div>
            <div className="rounded-lg bg-indigo-50 p-3 border border-indigo-200/80">
              <div className="text-[11px] text-indigo-700">Вихід нейрона y = f(u)</div>
              <div className="font-mono text-xl font-bold text-indigo-700 mt-0.5">{y.toFixed(3)}</div>
            </div>
          </div>

          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full rounded-lg bg-stone-50 border border-stone-200/70">
            <line x1={36} y1={mapY(0)} x2={svgW - 20} y2={mapY(0)} stroke="#cbd5e1" strokeWidth="1" />
            <line x1={mapX(0)} y1={16} x2={mapX(0)} y2={svgH - 28} stroke="#cbd5e1" strokeWidth="1" />
            <path d={pathD} fill="none" stroke="#4f46e5" strokeWidth="2.5" />
            <line
              x1={mapX(u)}
              y1={mapY(0)}
              x2={mapX(u)}
              y2={mapY(y)}
              stroke="#f59e0b"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <circle cx={mapX(u)} cy={mapY(y)} r="6" fill="#4f46e5" stroke="#fff" strokeWidth="2" />
            <text x={svgW - 24} y={mapY(0) - 5} fontSize="10" fill="#64748b" textAnchor="end">u</text>
            <text x={mapX(0) + 6} y={24} fontSize="10" fill="#64748b">f(u)</text>
          </svg>

          <div className="text-xs font-mono text-stone-600 bg-stone-50 px-3 py-2 rounded-lg border border-stone-200/70">
            {info.formula}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. HEBBIAN LEARNING STUDIO (Лекція 2)
   ============================================================================ */
type HebbGate = 'AND' | 'OR';
const HEBB_DATA: Record<HebbGate, { x1: number; x2: number; t: number }[]> = {
  AND: [
    { x1: 1, x2: 1, t: 1 },
    { x1: 1, x2: -1, t: -1 },
    { x1: -1, x2: 1, t: -1 },
    { x1: -1, x2: -1, t: -1 },
  ],
  OR: [
    { x1: 1, x2: 1, t: 1 },
    { x1: 1, x2: -1, t: 1 },
    { x1: -1, x2: 1, t: 1 },
    { x1: -1, x2: -1, t: -1 },
  ],
};

export const HebbLearningSim: React.FC = () => {
  const [gate, setGate] = useState<HebbGate>('AND');
  const [step, setStep] = useState(0);

  const samples = HEBB_DATA[gate];
  const history = useMemo(() => {
    let w1 = 0, w2 = 0, b = 0;
    const rows = [{ step: 0, w1, w2, b, sample: null as null | typeof samples[0] }];
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      w1 += s.x1 * s.t;
      w2 += s.x2 * s.t;
      b += s.t;
      rows.push({ step: i + 1, w1, w2, b, sample: s });
    }
    return rows;
  }, [gate]);

  const cur = history[step];
  const sz = 230;
  const toPx = (v: number) => sz / 2 + v * 68;
  const toPy = (v: number) => sz / 2 - v * 68;

  // Boundary w1*x1 + w2*x2 + b = 0
  let lineCoords: [number, number, number, number] | null = null;
  if (Math.abs(cur.w2) > 0.01) {
    const yAtMin = (-cur.w1 * -1.6 - cur.b) / cur.w2;
    const yAtMax = (-cur.w1 * 1.6 - cur.b) / cur.w2;
    lineCoords = [toPx(-1.6), toPy(yAtMin), toPx(1.6), toPy(yAtMax)];
  } else if (Math.abs(cur.w1) > 0.01) {
    const xVal = -cur.b / cur.w1;
    lineCoords = [toPx(xVal), toPy(-1.6), toPx(xVal), toPy(1.6)];
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(['AND', 'OR'] as HebbGate[]).map((g) => (
            <button
              key={g}
              onClick={() => { setGate(g); setStep(0); }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                gate === g ? 'bg-indigo-600 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Біполярна функція {g}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setStep((s) => Math.min(samples.length, s + 1))}
            disabled={step >= samples.length}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40 cursor-pointer"
          >
            <StepForward className="h-3.5 w-3.5" /> Крок навчання ({step}/{samples.length})
          </button>
          <button
            onClick={() => setStep(0)}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Скинути
          </button>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 items-start">
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 text-stone-600 border-b border-stone-200">
              <tr>
                <th className="px-3 py-2">Крок</th>
                <th className="px-3 py-2 font-mono">x₁, x₂</th>
                <th className="px-3 py-2 font-mono">y (ціль)</th>
                <th className="px-3 py-2 font-mono">w₁, w₂, b</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 font-mono">
              {history.map((h) => (
                <tr
                  key={h.step}
                  onClick={() => setStep(h.step)}
                  className={`cursor-pointer transition ${
                    h.step === step ? 'bg-indigo-50 font-semibold text-indigo-950' : 'hover:bg-stone-50'
                  }`}
                >
                  <td className="px-3 py-2">{h.step === 0 ? 'Старт' : `#${h.step}`}</td>
                  <td className="px-3 py-2">{h.sample ? `(${h.sample.x1}, ${h.sample.x2})` : '—'}</td>
                  <td className="px-3 py-2">{h.sample ? (h.sample.t > 0 ? '+1' : '-1') : '—'}</td>
                  <td className="px-3 py-2">({h.w1}, {h.w2}, {h.b})</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="p-3 bg-stone-50 border-t border-stone-200 text-xs text-stone-600">
            Правило Хебба: <span className="font-mono font-semibold">wᵢ(нове) = wᵢ(старе) + xᵢ·y</span>,{' '}
            <span className="font-mono font-semibold">b(нове) = b(старе) + y</span>
          </div>
        </div>

        <div className="flex flex-col items-center rounded-xl border border-stone-200 bg-white p-4">
          <svg viewBox={`0 0 ${sz} ${sz}`} className="w-full max-w-[240px] rounded-lg bg-stone-50 border border-stone-200">
            <line x1={0} y1={sz / 2} x2={sz} y2={sz / 2} stroke="#cbd5e1" />
            <line x1={sz / 2} y1={0} x2={sz / 2} y2={sz} stroke="#cbd5e1" />
            {lineCoords && (
              <line
                x1={lineCoords[0]}
                y1={lineCoords[1]}
                x2={lineCoords[2]}
                y2={lineCoords[3]}
                stroke="#4f46e5"
                strokeWidth="2.5"
              />
            )}
            {samples.map((s, idx) => {
              const pred = cur.w1 * s.x1 + cur.w2 * s.x2 + cur.b >= 0 ? 1 : -1;
              const ok = step > 0 && pred === s.t;
              return (
                <g key={idx}>
                  <circle
                    cx={toPx(s.x1)}
                    cy={toPy(s.x2)}
                    r="11"
                    fill={s.t > 0 ? '#10b981' : '#f43f5e'}
                    stroke={ok ? '#1e1b4b' : '#ffffff'}
                    strokeWidth={ok ? 2.5 : 2}
                  />
                  <text x={toPx(s.x1)} y={toPy(s.x2) + 4} textAnchor="middle" fontSize="11" fill="#fff" fontWeight="700">
                    {s.t > 0 ? '+' : '−'}
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="mt-2 text-xs text-stone-500 text-center">
            {step === 0
              ? 'Ваги нульові. Натисніть «Крок навчання», щоб застосувати правило Хебба.'
              : `Пряма: ${cur.w1}·x₁ + ${cur.w2}·x₂ + (${cur.b}) = 0`}
          </p>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   3. PERCEPTRON & LINEAR SEPARABILITY / XOR (Лекція 3)
   ============================================================================ */
type PercPreset = 'AND' | 'OR' | 'XOR';
export const PerceptronXorSim: React.FC = () => {
  const [preset, setPreset] = useState<PercPreset>('AND');
  const [w, setW] = useState<[number, number, number]>([0.2, -0.3, 0.1]);
  const [epoch, setEpoch] = useState(0);
  const [lr, setLr] = useState(0.3);

  const pts = useMemo(() => {
    if (preset === 'AND') return [{ x: 0, y: 0, t: 0 }, { x: 0, y: 1, t: 0 }, { x: 1, y: 0, t: 0 }, { x: 1, y: 1, t: 1 }];
    if (preset === 'OR') return [{ x: 0, y: 0, t: 0 }, { x: 0, y: 1, t: 1 }, { x: 1, y: 0, t: 1 }, { x: 1, y: 1, t: 1 }];
    return [{ x: 0, y: 0, t: 0 }, { x: 0, y: 1, t: 1 }, { x: 1, y: 0, t: 1 }, { x: 1, y: 1, t: 0 }];
  }, [preset]);

  const reset = (p: PercPreset) => {
    setPreset(p);
    setW([0.2, -0.3, 0.1]);
    setEpoch(0);
  };

  const trainEpoch = () => {
    let [w1, w2, b] = w;
    for (const p of pts) {
      const y = w1 * p.x + w2 * p.y + b >= 0 ? 1 : 0;
      const err = p.t - y;
      w1 += lr * err * p.x;
      w2 += lr * err * p.y;
      b += lr * err;
    }
    setW([w1, w2, b]);
    setEpoch((e) => e + 1);
  };

  const errors = pts.filter((p) => (w[0] * p.x + w[1] * p.y + w[2] >= 0 ? 1 : 0) !== p.t).length;
  const sz = 240;
  const px = (v: number) => 45 + v * 150;
  const py = (v: number) => 195 - v * 150;

  let line: [number, number, number, number] | null = null;
  if (Math.abs(w[1]) > 0.001) {
    line = [px(-0.2), py((-w[0] * -0.2 - w[2]) / w[1]), px(1.2), py((-w[0] * 1.2 - w[2]) / w[1])];
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(['AND', 'OR', 'XOR'] as PercPreset[]).map((p) => (
            <button
              key={p}
              onClick={() => reset(p)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                preset === p ? 'bg-indigo-600 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={trainEpoch}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <StepForward className="h-3.5 w-3.5" /> +1 епоха (епоха {epoch})
          </button>
          <button
            onClick={() => reset(preset)}
            className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50 cursor-pointer"
          >
            Скинути
          </button>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 items-center">
        <svg viewBox={`0 0 ${sz} ${sz}`} className="w-full max-w-[260px] mx-auto rounded-xl bg-stone-50 border border-stone-200">
          <line x1={px(-0.15)} y1={py(0)} x2={px(1.15)} y2={py(0)} stroke="#cbd5e1" />
          <line x1={px(0)} y1={py(-0.15)} x2={px(0)} y2={py(1.15)} stroke="#cbd5e1" />
          {line && <line x1={line[0]} y1={line[1]} x2={line[2]} y2={line[3]} stroke="#4f46e5" strokeWidth="2.5" />}
          {pts.map((p, i) => (
            <g key={i}>
              <circle cx={px(p.x)} cy={py(p.y)} r="12" fill={p.t === 1 ? '#10b981' : '#f43f5e'} stroke="#fff" strokeWidth="2" />
              <text x={px(p.x)} y={py(p.y) + 4} textAnchor="middle" fontSize="11" fill="#fff" fontWeight="700">{p.t}</text>
            </g>
          ))}
        </svg>

        <div className="space-y-3">
          <div className="rounded-xl bg-stone-50 p-3.5 border border-stone-200/80 space-y-1.5 text-xs font-mono">
            <div>w₁ = <strong>{w[0].toFixed(2)}</strong>, w₂ = <strong>{w[1].toFixed(2)}</strong>, b = <strong>{w[2].toFixed(2)}</strong></div>
            <div>Помилок класифікації: <strong className={errors === 0 ? 'text-emerald-600' : 'text-rose-600'}>{errors} / 4</strong></div>
          </div>
          <div className="rounded-xl bg-white p-3.5 border border-stone-200/80">
            <div className="flex justify-between text-xs mb-1">
              <span>Швидкість навчання η</span>
              <span className="font-mono font-semibold">{lr.toFixed(2)}</span>
            </div>
            <input type="range" min={0.05} max={1} step={0.05} value={lr} onChange={(e) => setLr(parseFloat(e.target.value))} className="w-full" />
          </div>
          {preset === 'XOR' && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 leading-relaxed">
              <strong>Проблема Мінського–Пейперта:</strong> Класи XOR лінійно нероздільні — жодна пряма лінія не може відокремити (0,1) і (1,0) від (0,0) і (1,1). Потрібен прихований шар (MLP)!
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   4. LIVE MLP BACKPROPAGATION TRAINER ON XOR (Лекція 4)
   ============================================================================ */
interface MlpState {
  w1: number[][]; // [hidden][2]
  b1: number[];
  w2: number[];
  b2: number;
  epoch: number;
  loss: number;
}

function initMlp(hidden: number): MlpState {
  const rand = () => (Math.random() - 0.5) * 2.4;
  return {
    w1: Array.from({ length: hidden }, () => [rand(), rand()]),
    b1: Array.from({ length: hidden }, () => rand() * 0.5),
    w2: Array.from({ length: hidden }, () => rand()),
    b2: rand() * 0.5,
    epoch: 0,
    loss: 0.25,
  };
}

const sig = (x: number) => 1 / (1 + Math.exp(-x));
const XOR_SAMPLES = [
  { x: [0, 0], t: 0 },
  { x: [0, 1], t: 1 },
  { x: [1, 0], t: 1 },
  { x: [1, 1], t: 0 },
];

export const MlpBackpropSim: React.FC = () => {
  const [hidden, setHidden] = useState(4);
  const [lr, setLr] = useState(1.2);
  const [running, setRunning] = useState(false);
  const [net, setNet] = useState<MlpState>(() => initMlp(4));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stepTrain = (state: MlpState, steps = 25): MlpState => {
    const w1 = state.w1.map((r) => [...r]);
    const b1 = [...state.b1];
    const w2 = [...state.w2];
    let b2 = state.b2;
    let totalLoss = 0;

    for (let s = 0; s < steps; s++) {
      totalLoss = 0;
      for (const sample of XOR_SAMPLES) {
        const h = w1.map((row, j) => sig(row[0] * sample.x[0] + row[1] * sample.x[1] + b1[j]));
        const out = sig(h.reduce((acc, hj, j) => acc + hj * w2[j], b2));
        const err = sample.t - out;
        totalLoss += 0.5 * err * err;
        const dOut = err * out * (1 - out);

        for (let j = 0; j < w2.length; j++) {
          const dH = dOut * w2[j] * h[j] * (1 - h[j]);
          w2[j] += lr * dOut * h[j];
          w1[j][0] += lr * dH * sample.x[0];
          w1[j][1] += lr * dH * sample.x[1];
          b1[j] += lr * dH;
        }
        b2 += lr * dOut;
      }
    }
    return { w1, b1, w2, b2, epoch: state.epoch + steps, loss: totalLoss / 4 };
  };

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setNet((prev) => stepTrain(prev, 30));
    }, 60);
    return () => clearInterval(id);
  }, [running, lr]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const N = 40;
    const cell = canvas.width / N;
    for (let gy = 0; gy < N; gy++) {
      for (let gx = 0; gx < N; gx++) {
        const x1 = gx / (N - 1);
        const x2 = 1 - gy / (N - 1);
        const h = net.w1.map((row, j) => sig(row[0] * x1 + row[1] * x2 + net.b1[j]));
        const out = sig(h.reduce((acc, hj, j) => acc + hj * net.w2[j], net.b2));
        const r = Math.round(244 * (1 - out) + 16 * out);
        const g = Math.round(63 * (1 - out) + 185 * out);
        const b = Math.round(94 * (1 - out) + 129 * out);
        ctx.fillStyle = `rgba(${r},${g},${b},0.65)`;
        ctx.fillRect(gx * cell, gy * cell, cell + 0.5, cell + 0.5);
      }
    }
    // Draw XOR points
    for (const s of XOR_SAMPLES) {
      const cx = 24 + s.x[0] * (canvas.width - 48);
      const cy = canvas.height - 24 - s.x[1] * (canvas.height - 48);
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fillStyle = s.t === 1 ? '#059669' : '#e11d48';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(s.t), cx, cy);
    }
  }, [net]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            onClick={() => setRunning((r) => !r)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {running ? 'Пауза' : 'Навчати Backprop'}
          </button>
          <button
            onClick={() => setNet((prev) => stepTrain(prev, 50))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" /> +50 епох
          </button>
          <button
            onClick={() => { setRunning(false); setNet(initMlp(hidden)); }}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Скинути ваги
          </button>
        </div>
        <div className="font-mono text-xs text-stone-700 bg-stone-100 px-3 py-1.5 rounded-lg">
          Епоха: <strong>{net.epoch}</strong> • MSE Loss: <strong className={net.loss < 0.02 ? 'text-emerald-600' : 'text-indigo-700'}>{net.loss.toFixed(4)}</strong>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 items-center">
        <canvas ref={canvasRef} width={240} height={240} className="w-full max-w-[240px] mx-auto rounded-xl border border-stone-200 shadow-inner" />
        <div className="space-y-3">
          <div className="rounded-xl bg-stone-50 p-3.5 border border-stone-200/80 space-y-2">
            <div className="flex justify-between text-xs">
              <span>Приховані нейрони (архітектура 2–{hidden}–1)</span>
              <span className="font-mono font-semibold">{hidden}</span>
            </div>
            <input
              type="range"
              min={2}
              max={6}
              step={1}
              value={hidden}
              onChange={(e) => {
                const h = parseInt(e.target.value, 10);
                setHidden(h);
                setRunning(false);
                setNet(initMlp(h));
              }}
              className="w-full"
            />
          </div>
          <div className="rounded-xl bg-stone-50 p-3.5 border border-stone-200/80 space-y-2">
            <div className="flex justify-between text-xs">
              <span>Швидкість навчання η</span>
              <span className="font-mono font-semibold">{lr.toFixed(2)}</span>
            </div>
            <input type="range" min={0.2} max={3.0} step={0.1} value={lr} onChange={(e) => setLr(parseFloat(e.target.value))} className="w-full" />
          </div>
          <p className="text-xs text-stone-600 leading-relaxed">
            На відміну від одношарового перцептрона, MLP формує нелінійну поверхню рішень (зелена область = клас 1, червона = клас 0) завдяки зворотному поширенню градієнта.
          </p>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   5. OPTIMIZER RACE ON LOSS LANDSCAPE (Лекція 5)
   ============================================================================ */
// Ravine function: L(x, y) = 0.08*x^2 + 1.8*y^2
const lossFn = (x: number, y: number) => 0.08 * x * x + 1.8 * y * y;
const gradFn = (x: number, y: number): [number, number] => [0.16 * x, 3.6 * y];

export const OptimizerRaceSim: React.FC = () => {
  const [lr, setLr] = useState(0.35);
  const [steps, setSteps] = useState(35);

  const paths = useMemo(() => {
    const start: [number, number] = [-4.2, 1.3];
    // SGD
    const sgd: [number, number][] = [start];
    let [x, y] = start;
    for (let i = 0; i < steps; i++) {
      const [gx, gy] = gradFn(x, y);
      x -= lr * gx;
      y -= lr * gy;
      sgd.push([x, y]);
    }
    // Momentum
    const mom: [number, number][] = [start];
    [x, y] = start;
    let vx = 0, vy = 0;
    for (let i = 0; i < steps; i++) {
      const [gx, gy] = gradFn(x, y);
      vx = 0.78 * vx - lr * gx;
      vy = 0.78 * vy - lr * gy;
      x += vx;
      y += vy;
      mom.push([x, y]);
    }
    // Adam
    const adam: [number, number][] = [start];
    [x, y] = start;
    let mx = 0, my = 0, sx = 0, sy = 0;
    for (let t = 1; t <= steps; t++) {
      const [gx, gy] = gradFn(x, y);
      mx = 0.9 * mx + 0.1 * gx;
      my = 0.9 * my + 0.1 * gy;
      sx = 0.999 * sx + 0.001 * gx * gx;
      sy = 0.999 * sy + 0.001 * gy * gy;
      const mxh = mx / (1 - Math.pow(0.9, t));
      const myh = my / (1 - Math.pow(0.9, t));
      const sxh = sx / (1 - Math.pow(0.999, t));
      const syh = sy / (1 - Math.pow(0.999, t));
      x -= (lr * 0.45 * mxh) / (Math.sqrt(sxh) + 1e-8);
      y -= (lr * 0.45 * myh) / (Math.sqrt(syh) + 1e-8);
      adam.push([x, y]);
    }
    return { sgd, mom, adam };
  }, [lr, steps]);

  const W = 420, H = 200;
  const toX = (v: number) => W / 2 + v * 42;
  const toY = (v: number) => H / 2 - v * 45;
  const toPoly = (arr: [number, number][]) =>
    arr.map(([px, py]) => `${Math.max(4, Math.min(W - 4, toX(px))).toFixed(1)},${Math.max(4, Math.min(H - 4, toY(py))).toFixed(1)}`).join(' ');

  const lastSgd = paths.sgd[paths.sgd.length - 1];
  const lastMom = paths.mom[paths.mom.length - 1];
  const lastAdam = paths.adam[paths.adam.length - 1];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-stone-50 p-3 border border-stone-200/80">
          <div className="flex justify-between text-xs mb-1">
            <span>Крок навчання η</span>
            <span className="font-mono font-semibold">{lr.toFixed(2)}</span>
          </div>
          <input type="range" min={0.05} max={0.55} step={0.02} value={lr} onChange={(e) => setLr(parseFloat(e.target.value))} className="w-full" />
        </div>
        <div className="rounded-xl bg-stone-50 p-3 border border-stone-200/80">
          <div className="flex justify-between text-xs mb-1">
            <span>Кількість ітерацій</span>
            <span className="font-mono font-semibold">{steps}</span>
          </div>
          <input type="range" min={5} max={60} step={1} value={steps} onChange={(e) => setSteps(parseInt(e.target.value, 10))} className="w-full" />
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl bg-stone-50 border border-stone-200">
        {[0.3, 0.8, 1.8, 3.2, 5.2].map((lvl, i) => (
          <ellipse
            key={i}
            cx={W / 2}
            cy={H / 2}
            rx={Math.sqrt(lvl / 0.08) * 42}
            ry={Math.sqrt(lvl / 1.8) * 45}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="1.2"
          />
        ))}
        <circle cx={W / 2} cy={H / 2} r="4" fill="#0f172a" />
        <polyline points={toPoly(paths.sgd)} fill="none" stroke="#ef4444" strokeWidth="2" />
        <polyline points={toPoly(paths.mom)} fill="none" stroke="#f59e0b" strokeWidth="2" />
        <polyline points={toPoly(paths.adam)} fill="none" stroke="#4f46e5" strokeWidth="2.5" />
      </svg>

      <div className="grid grid-cols-3 gap-2 text-xs">
        <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-2.5">
          <div className="font-semibold text-rose-700">SGD</div>
          <div className="font-mono text-stone-700">L = {lossFn(lastSgd[0], lastSgd[1]).toFixed(3)}</div>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5">
          <div className="font-semibold text-amber-700">Momentum</div>
          <div className="font-mono text-stone-700">L = {lossFn(lastMom[0], lastMom[1]).toFixed(3)}</div>
        </div>
        <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-2.5">
          <div className="font-semibold text-indigo-700">Adam</div>
          <div className="font-mono text-stone-700">L = {lossFn(lastAdam[0], lastAdam[1]).toFixed(3)}</div>
        </div>
      </div>
    </div>
  );
};
