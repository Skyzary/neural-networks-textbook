import React, { useState, useMemo } from 'react';

/* ============================================================================
   16. CNN DIMENSION & POOLING CALCULATOR (Лекція 16 / Лекція 12 PDF)
   ============================================================================ */
const POOL_GRID = [
  [2, 8, 1, 3],
  [5, 3, 7, 2],
  [1, 4, 9, 6],
  [6, 2, 0, 4],
];

export const CnnPoolingCalcSim: React.FC = () => {
  const [W, setW] = useState(32);
  const [K, setK] = useState(3);
  const [S, setS] = useState(1);
  const [P, setP] = useState(1);
  const [poolMode, setPoolMode] = useState<'max' | 'avg'>('max');

  const outSize = Math.floor((W - K + 2 * P) / S) + 1;

  const pooled = useMemo(() => {
    const res: number[][] = [];
    for (let r = 0; r < 4; r += 2) {
      const row: number[] = [];
      for (let c = 0; c < 4; c += 2) {
        const vals = [POOL_GRID[r][c], POOL_GRID[r][c + 1], POOL_GRID[r + 1][c], POOL_GRID[r + 1][c + 1]];
        row.push(poolMode === 'max' ? Math.max(...vals) : +(vals.reduce((a, b) => a + b, 0) / 4).toFixed(1));
      }
      res.push(row);
    }
    return res;
  }, [poolMode]);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { label: 'Вхід W', val: W, set: setW, min: 8, max: 128 },
          { label: 'Ядро K', val: K, set: setK, min: 1, max: 7 },
          { label: 'Крок (Stride) S', val: S, set: setS, min: 1, max: 4 },
          { label: 'Padding P', val: P, set: setP, min: 0, max: 3 },
        ].map((ctrl) => (
          <div key={ctrl.label} className="rounded-xl bg-stone-50 p-3 border border-stone-200/80">
            <div className="flex justify-between text-xs mb-1">
              <span>{ctrl.label}</span>
              <span className="font-mono font-bold text-indigo-700">{ctrl.val}</span>
            </div>
            <input type="range" min={ctrl.min} max={ctrl.max} value={ctrl.val} onChange={(e) => ctrl.set(parseInt(e.target.value, 10))} className="w-full" />
          </div>
        ))}
      </div>

      <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span>Вихідний розмір: ⌊({W} − {K} + 2·{P}) / {S}⌋ + 1 = <strong className="text-indigo-800 text-base">{outSize} × {outSize}</strong></span>
        <span className="text-indigo-700">{outSize === W ? 'Same Padding ✓' : P === 0 ? 'Valid Padding' : 'Custom Padding'}</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 items-center pt-1">
        <div>
          <div className="text-xs font-semibold text-stone-600 mb-2">Карта ознак 4×4 (2×2 блоки):</div>
          <div className="grid grid-cols-4 gap-1 w-40">
            {POOL_GRID.map((row, r) =>
              row.map((v, c) => {
                const blockBg = (r < 2 ? 0 : 2) + (c < 2 ? 0 : 1);
                const colors = ['bg-indigo-50', 'bg-emerald-50', 'bg-amber-50', 'bg-rose-50'];
                return (
                  <div key={`${r}-${c}`} className={`h-9 w-9 flex items-center justify-center rounded border border-stone-200 font-mono text-xs font-semibold ${colors[blockBg]}`}>
                    {v}
                  </div>
                );
              })
            )}
          </div>
        </div>
        <div className="space-y-2.5">
          <div className="flex gap-2">
            <button onClick={() => setPoolMode('max')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${poolMode === 'max' ? 'bg-indigo-600 text-white' : 'bg-stone-100 text-stone-700'}`}>
              Max Pooling 2×2
            </button>
            <button onClick={() => setPoolMode('avg')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${poolMode === 'avg' ? 'bg-indigo-600 text-white' : 'bg-stone-100 text-stone-700'}`}>
              Average Pooling 2×2
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 w-28">
            {pooled.map((row, r) =>
              row.map((v, c) => (
                <div key={`${r}-${c}`} className="h-12 w-12 flex items-center justify-center rounded-lg bg-indigo-600 text-white font-mono text-sm font-bold shadow-sm">
                  {v}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   17. LSTM CELL GATE INSPECTOR (Лекція 17 / Лекція 13 PDF)
   ============================================================================ */
export const LstmGatesSim: React.FC = () => {
  const [cPrev, setCPrev] = useState(0.8);
  const [fGate, setFGate] = useState(0.85);
  const [iGate, setIGate] = useState(0.5);
  const [cCand, setCCand] = useState(0.7);
  const [oGate, setOGate] = useState(0.9);

  const cNext = fGate * cPrev + iGate * cCand;
  const hNext = oGate * Math.tanh(cNext);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { label: 'Попередня памʼять Cₜ₋₁', val: cPrev, set: setCPrev, min: -1, max: 1 },
          { label: 'Forget Gate fₜ (забути/зберегти)', val: fGate, set: setFGate, min: 0, max: 1 },
          { label: 'Input Gate iₜ (пропустити нове)', val: iGate, set: setIGate, min: 0, max: 1 },
          { label: 'Кандидат Ĉₜ (нова інф.)', val: cCand, set: setCCand, min: -1, max: 1 },
          { label: 'Output Gate oₜ (вивести назовні)', val: oGate, set: setOGate, min: 0, max: 1 },
        ].map((g) => (
          <div key={g.label} className="rounded-xl bg-stone-50 p-3 border border-stone-200/80">
            <div className="flex justify-between text-xs mb-1">
              <span className="truncate pr-2">{g.label}</span>
              <span className="font-mono font-bold text-indigo-700">{g.val.toFixed(2)}</span>
            </div>
            <input type="range" min={g.min} max={g.max} step={0.05} value={g.val} onChange={(e) => g.set(parseFloat(e.target.value))} className="w-full" />
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-1">
          <div className="text-xs font-semibold text-indigo-900">Новий стан клітини памʼяті Cₜ</div>
          <div className="font-mono text-xs text-indigo-700">
            Cₜ = fₜ·Cₜ₋₁ + iₜ·Ĉₜ = ({fGate.toFixed(2)})({cPrev.toFixed(2)}) + ({iGate.toFixed(2)})({cCand.toFixed(2)})
          </div>
          <div className="font-mono text-2xl font-bold text-indigo-800">{cNext.toFixed(3)}</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-1">
          <div className="text-xs font-semibold text-emerald-900">Новий прихований стан hₜ</div>
          <div className="font-mono text-xs text-emerald-700">
            hₜ = oₜ · tanh(Cₜ) = ({oGate.toFixed(2)}) · tanh({cNext.toFixed(2)})
          </div>
          <div className="font-mono text-2xl font-bold text-emerald-800">{hNext.toFixed(3)}</div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   18. AUTOENCODER BOTTLENECK & DENOISING LAB (Лекція 18 / Лекція 14 PDF)
   ============================================================================ */
const AE_SHAPES: Record<string, number[]> = {
  cross: [0,0,1,1,0,0, 0,0,1,1,0,0, 1,1,1,1,1,1, 1,1,1,1,1,1, 0,0,1,1,0,0, 0,0,1,1,0,0],
  square: [1,1,1,1,1,1, 1,0,0,0,0,1, 1,0,0,0,0,1, 1,0,0,0,0,1, 1,0,0,0,0,1, 1,1,1,1,1,1],
  diag: [1,1,0,0,0,0, 1,1,1,0,0,0, 0,1,1,1,0,0, 0,0,1,1,1,0, 0,0,0,1,1,1, 0,0,0,0,1,1],
};

export const AutoencoderDenoiseSim: React.FC = () => {
  const [shape, setShape] = useState<'cross' | 'square' | 'diag'>('cross');
  const [noise, setNoise] = useState(0.25);
  const [bottleneck, setBottleneck] = useState(4);

  const clean = AE_SHAPES[shape];
  const noisy = useMemo(
    () => clean.map((v, i) => Math.max(0, Math.min(1, v + Math.sin(i * 12.9898) * noise))),
    [clean, noise]
  );

  // Simulated reconstruction fidelity depending on bottleneck size
  const recon = useMemo(() => {
    const quality = bottleneck <= 1 ? 0.35 : bottleneck === 2 ? 0.65 : bottleneck <= 4 ? 0.92 : 0.98;
    return clean.map((v, i) => +(v * quality + (1 - quality) * 0.4 + Math.cos(i * 7.1) * 0.04 * (1 - quality)).toFixed(2));
  }, [clean, bottleneck]);

  const mse = recon.reduce((s, r, i) => s + Math.pow(r - clean[i], 2), 0) / clean.length;

  const renderGrid = (arr: number[], title: string) => (
    <div className="space-y-1.5 flex flex-col items-center">
      <div className="text-xs font-semibold text-stone-600">{title}</div>
      <div className="grid grid-cols-6 gap-0.5 p-1.5 rounded-lg bg-stone-100 border border-stone-200">
        {arr.map((v, i) => (
          <div
            key={i}
            className="h-5 w-5 rounded-[3px]"
            style={{ backgroundColor: `rgba(79, 70, 229, ${Math.max(0.05, Math.min(1, v))})` }}
          />
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(['cross', 'square', 'diag'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setShape(s)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                shape === s ? 'bg-indigo-600 text-white' : 'bg-stone-100 text-stone-700'
              }`}
            >
              {s === 'cross' ? 'Хрест' : s === 'square' ? 'Рамка' : 'Діагональ'}
            </button>
          ))}
        </div>
        <span className="font-mono text-xs bg-stone-100 px-3 py-1 rounded-lg">
          MSE реконструкції: <strong className="text-indigo-700">{mse.toFixed(4)}</strong>
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-stone-50 p-3 border border-stone-200/80">
          <div className="flex justify-between text-xs mb-1">
            <span>Рівень вхідного шуму</span>
            <span className="font-mono font-semibold">{Math.round(noise * 100)}%</span>
          </div>
          <input type="range" min={0} max={0.6} step={0.05} value={noise} onChange={(e) => setNoise(parseFloat(e.target.value))} className="w-full" />
        </div>
        <div className="rounded-xl bg-stone-50 p-3 border border-stone-200/80">
          <div className="flex justify-between text-xs mb-1">
            <span>Розмірність Bottleneck (d з 36)</span>
            <span className="font-mono font-semibold">d = {bottleneck}</span>
          </div>
          <input type="range" min={1} max={8} step={1} value={bottleneck} onChange={(e) => setBottleneck(parseInt(e.target.value, 10))} className="w-full" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3 items-center py-2">
        {renderGrid(noisy, 'Зашумлений вхід x̃ (36)')}
        <div className="flex flex-col items-center gap-1.5">
          <div className="text-xs font-semibold text-indigo-700">Bottleneck z (d={bottleneck})</div>
          <div className="flex gap-1">
            {Array.from({ length: bottleneck }, (_, i) => (
              <div key={i} className="h-8 w-5 rounded bg-indigo-600/85 border border-indigo-700 flex items-center justify-center text-[9px] font-mono text-white">
                z{i + 1}
              </div>
            ))}
          </div>
          <span className="text-[11px] text-stone-500">Стиснення {(36 / bottleneck).toFixed(1)}×</span>
        </div>
        {renderGrid(recon, 'Реконструкція x̂ (36)')}
      </div>
    </div>
  );
};

/* ============================================================================
   19. TRANSFORMER SELF-ATTENTION (Q, K, V) EXPLORER (Лекція 19 / Лекція 15 PDF)
   ============================================================================ */
const TOKENS = ['Кіт', 'не', 'перетнув', 'вулицю,', 'бо', 'він', 'був', 'втомлений'];
const ATTN_RAW: number[][] = [
  [3.0, 0.3, 1.2, 0.4, 0.2, 2.2, 0.5, 1.6],
  [0.4, 2.4, 2.1, 0.2, 0.3, 0.2, 0.4, 0.3],
  [2.0, 1.5, 2.8, 2.2, 0.3, 0.5, 0.3, 0.4],
  [0.5, 0.2, 2.1, 2.9, 0.3, 0.4, 0.2, 0.2],
  [0.4, 0.3, 0.8, 0.4, 2.5, 1.4, 0.8, 1.5],
  [3.4, 0.2, 0.6, 0.5, 0.7, 2.6, 1.1, 2.5], // "він" strongly attends to "Кіт" and "втомлений"
  [0.9, 0.3, 0.4, 0.2, 0.5, 2.1, 2.4, 2.2],
  [2.5, 0.3, 0.5, 0.2, 0.8, 2.6, 1.6, 3.0],
];

export const TransformerAttentionSim: React.FC = () => {
  const [selected, setSelected] = useState(5); // "він"
  const [sqrtDk, setSqrtDk] = useState(1.2);

  const weights = useMemo(() => {
    const scores = ATTN_RAW[selected].map((v) => v / sqrtDk);
    const maxS = Math.max(...scores);
    const exps = scores.map((s) => Math.exp(s - maxS));
    const sum = exps.reduce((a, b) => a + b, 0);
    return exps.map((e) => e / sum);
  }, [selected, sqrtDk]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-stone-600">
          Натисніть на слово-запит (Query <strong>Q</strong>), щоб побачити розподіл уваги Softmax(QKᵀ / √dₖ):
        </span>
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono">√dₖ = {sqrtDk.toFixed(1)}</span>
          <input type="range" min={0.4} max={3.0} step={0.1} value={sqrtDk} onChange={(e) => setSqrtDk(parseFloat(e.target.value))} className="w-24" />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {TOKENS.map((tok, i) => (
          <button
            key={i}
            onClick={() => setSelected(i)}
            className={`rounded-xl px-3.5 py-2 text-sm font-medium border transition cursor-pointer ${
              selected === i
                ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
                : 'bg-white text-stone-800 border-stone-200 hover:border-indigo-300'
            }`}
          >
            {tok}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {TOKENS.map((tok, i) => {
          const w = weights[i];
          return (
            <div
              key={i}
              className="rounded-xl border border-indigo-200/80 p-2.5 transition"
              style={{ backgroundColor: `rgba(79, 70, 229, ${0.06 + w * 0.55})` }}
            >
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-stone-900">{tok}</span>
                <span className="font-mono font-bold text-indigo-950">{(w * 100).toFixed(1)}%</span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-white/70 overflow-hidden">
                <div className="h-full bg-indigo-700" style={{ width: `${w * 100}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
   20. ADVERSARIAL PERTURBATION (FGSM) & ROBUSTNESS LAB (Лекція 20 / Лекція 16 PDF)
   ============================================================================ */
export const AdversarialFgsmSim: React.FC = () => {
  const [eps, setEps] = useState(0.0);
  const [defended, setDefended] = useState(false);

  const probs = useMemo(() => {
    const sensitivity = defended ? 4.5 : 22;
    const logitPanda = 2.4 - sensitivity * eps;
    const logitGibbon = -1.2 + sensitivity * eps * 1.15;
    const logitCat = -1.6 + sensitivity * eps * 0.1;
    const exps = [Math.exp(logitPanda), Math.exp(logitGibbon), Math.exp(logitCat)];
    const s = exps.reduce((a, b) => a + b, 0);
    return [
      { label: 'Панда (справжній клас)', p: exps[0] / s, color: 'bg-emerald-500' },
      { label: 'Гібон (ціль атаки)', p: exps[1] / s, color: 'bg-rose-500' },
      { label: 'Кіт', p: exps[2] / s, color: 'bg-amber-400' },
    ];
  }, [eps, defended]);

  const top = probs[0].p >= probs[1].p ? probs[0] : probs[1];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[220px] rounded-xl bg-stone-50 p-3 border border-stone-200/80">
          <div className="flex justify-between text-xs mb-1">
            <span>Сила змагального шуму ε (x_adv = x + ε·sign(∇ₓJ))</span>
            <span className="font-mono font-bold text-rose-700">ε = {eps.toFixed(3)}</span>
          </div>
          <input type="range" min={0} max={0.25} step={0.005} value={eps} onChange={(e) => setEps(parseFloat(e.target.value))} className="w-full" />
        </div>
        <button
          onClick={() => setDefended((d) => !d)}
          className={`rounded-xl px-4 py-3 text-xs font-semibold border transition cursor-pointer ${
            defended
              ? 'bg-emerald-600 text-white border-emerald-700'
              : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
          }`}
        >
          Adversarial Training: {defended ? 'УВІМКНЕНО ✓' : 'ВИМКНЕНО'}
        </button>
      </div>

      <div className="space-y-2.5 rounded-xl border border-stone-200 bg-white p-4">
        <div className="flex justify-between items-center text-xs mb-1">
          <span className="font-semibold text-stone-700">Впевненість класифікатора (Softmax):</span>
          <span className={`font-semibold ${top.label.startsWith('Панда') ? 'text-emerald-700' : 'text-rose-700'}`}>
            Прогноз: {top.label.split(' ')[0]} ({(top.p * 100).toFixed(1)}%)
          </span>
        </div>
        {probs.map((item) => (
          <div key={item.label} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-stone-700">{item.label}</span>
              <span className="font-mono font-semibold">{(item.p * 100).toFixed(1)}%</span>
            </div>
            <div className="h-3 rounded-full bg-stone-100 overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-200 ${item.color}`} style={{ width: `${item.p * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-stone-600">
        Навіть при ε ≈ 0.12 (шум, майже непомітний для людського ока) незахищена мережа з високою впевненістю помилково класифікує обʼєкт! Увімкніть <strong>Adversarial Training</strong>, щоб побачити підвищення стійкості.
      </p>
    </div>
  );
};
