import { Check } from 'lucide-react';
import {
  COLOR_OPTIONS,
  FENCE_TYPES,
  HOUSE_STYLES,
  POST_TYPES,
  type FenceTypeId,
} from '@/config/brandConfig';
import { useConfiguratorStore, type MobileTab } from '@/store/useConfiguratorStore';

function FencePatternGlyph({ id }: { id: FenceTypeId }) {
  if (id === 'jalousie') {
    return (
      <svg viewBox="0 0 28 24" className="h-5 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M4 5l20 2M4 10l20 2M4 15l20 2M4 20l20 2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'ranch') {
    return (
      <svg viewBox="0 0 28 24" className="h-5 w-6 shrink-0" fill="currentColor">
        <rect x="3" y="3" width="22" height="4" rx="0.8" />
        <rect x="3" y="10" width="22" height="4" rx="0.8" />
        <rect x="3" y="17" width="22" height="4" rx="0.8" />
      </svg>
    );
  }
  if (id === 'dpk') {
    return (
      <svg viewBox="0 0 28 24" className="h-5 w-6 shrink-0" fill="currentColor">
        <rect x="3" y="3" width="22" height="5" rx="0.6" />
        <rect x="3" y="9.5" width="22" height="5" rx="0.6" />
        <rect x="3" y="16" width="22" height="5" rx="0.6" />
      </svg>
    );
  }
  if (id === 'shtaketnik') {
    return (
      <svg viewBox="0 0 28 24" className="h-5 w-6 shrink-0" fill="currentColor">
        <rect x="3" y="4" width="3.5" height="17" rx="1.5" />
        <rect x="9" y="4" width="3.5" height="17" rx="1.5" />
        <rect x="15" y="4" width="3.5" height="17" rx="1.5" />
        <rect x="21" y="4" width="3.5" height="17" rx="1.5" />
      </svg>
    );
  }
  if (id === 'profnastil') {
    return (
      <svg viewBox="0 0 28 24" className="h-5 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M3 20V5h22v15M8 5v15M14 5v15M20 5v15" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 24" className="h-5 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4">
      <path d="M4 4v16M10 4v16M18 4v16M24 4v16M3 8h22M3 16h22" />
    </svg>
  );
}

export function TypeSection() {
  const fenceType = useConfiguratorStore((s) => s.fenceType);
  const setFenceType = useConfiguratorStore((s) => s.setFenceType);
  const shtaketnikMode = useConfiguratorStore((s) => s.shtaketnikMode);
  const setShtaketnikMode = useConfiguratorStore((s) => s.setShtaketnikMode);
  const ranchGap = useConfiguratorStore((s) => s.ranchGap);
  const setRanchGap = useConfiguratorStore((s) => s.setRanchGap);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2">
        {FENCE_TYPES.map((item) => {
          const active = fenceType === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFenceType(item.id)}
              className={`group flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                active
                  ? 'border-[var(--brand-accent)] bg-[var(--brand-accent-soft)]/55 shadow-xs'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                    active
                      ? 'border-[var(--brand-accent)]/40 bg-white text-[#A86908]'
                      : 'border-slate-100 bg-slate-50 text-slate-600'
                  }`}
                >
                  <FencePatternGlyph id={item.id} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{item.name}</span>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {item.privacyLabel}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-xs leading-snug text-slate-500">{item.shortDesc}</p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <span className="text-xs font-semibold text-slate-700">от {item.basePricePerMeter} BYN</span>
                <span className="block text-[10px] text-slate-400">за м.п.</span>
              </div>
            </button>
          );
        })}
      </div>

      {fenceType === 'shtaketnik' && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
          <div className="mb-2 text-xs font-semibold text-slate-700">Схема зашивки штакетника</div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'single' as const, label: 'Односторонний', sub: 'Классический шаг' },
              { id: 'chess' as const, label: 'Шахматка', sub: 'В 2 ряда, 95% приватности' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setShtaketnikMode(opt.id)}
                className={`rounded-lg border px-3 py-2 text-left transition ${
                  shtaketnikMode === opt.id
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-semibold">{opt.label}</div>
                <div className={`text-[10px] ${shtaketnikMode === opt.id ? 'text-slate-300' : 'text-slate-500'}`}>
                  {opt.sub}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {fenceType === 'ranch' && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
          <div className="mb-2 text-xs font-semibold text-slate-700">Зазор между планками</div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'tight' as const, label: 'Плотный' },
              { id: 'medium' as const, label: 'Средний' },
              { id: 'wide' as const, label: 'Широкий' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRanchGap(opt.id)}
                className={`rounded-lg border px-2.5 py-2 text-center text-xs font-medium transition ${
                  ranchGap === opt.id
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function PostsSection() {
  const postType = useConfiguratorStore((s) => s.postType);
  const setPostType = useConfiguratorStore((s) => s.setPostType);

  return (
    <div className="grid grid-cols-1 gap-2">
      {POST_TYPES.map((post) => {
        const active = postType === post.id;
        return (
          <button
            key={post.id}
            type="button"
            onClick={() => setPostType(post.id)}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
              active
                ? 'border-[var(--brand-accent)] bg-[var(--brand-accent-soft)]/55'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div>
              <div className="text-sm font-semibold text-slate-900">{post.name}</div>
              <div className="text-xs text-slate-500">{post.desc}</div>
            </div>
            <div className="shrink-0 text-right">
              <span className="text-xs font-semibold text-slate-800">{post.pricePerPost} BYN</span>
              <span className="block text-[10px] text-slate-400">за столб</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function ColorSection() {
  const colorId = useConfiguratorStore((s) => s.colorId);
  const setColorId = useConfiguratorStore((s) => s.setColorId);
  const houseStyle = useConfiguratorStore((s) => s.houseStyle);
  const setHouseStyle = useConfiguratorStore((s) => s.setHouseStyle);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
        {COLOR_OPTIONS.map((c) => {
          const active = colorId === c.id;
          const swatchStyle = c.isWoodTexture
            ? {
                backgroundImage:
                  'repeating-linear-gradient(25deg, #8B572A 0px, #A86F3B 6px, #7A4920 12px, #B47B46 18px)',
              }
            : { backgroundColor: c.hex };

          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setColorId(c.id)}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                active
                  ? 'border-[var(--brand-accent)] bg-[var(--brand-accent-soft)]/55'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <span
                className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/15 shadow-inner"
                style={swatchStyle}
              >
                {active && <Check className="h-4 w-4 text-white drop-shadow" />}
              </span>
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-900">{c.name}</div>
                <div className="text-[10px] font-medium text-slate-500">{c.code}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <div className="mb-2 text-xs font-semibold text-slate-700">Примерить к фасаду дома</div>
        <div className="grid grid-cols-2 gap-2">
          {HOUSE_STYLES.map((style) => {
            const active = houseStyle === style.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => setHouseStyle(style.id)}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition ${
                  active
                    ? 'border-[var(--brand-accent)] bg-[var(--brand-accent-soft)]/55'
                    : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
                }`}
              >
                <span className="flex h-6 w-6 shrink-0 flex-col overflow-hidden rounded-md border border-black/15 shadow-xs">
                  <span className="h-2 w-full" style={{ backgroundColor: style.roofHex }} />
                  <span className="flex-1 w-full" style={{ backgroundColor: style.wallHex }} />
                </span>
                <span className="truncate text-[11px] font-semibold text-slate-800">{style.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function DimensionsSection() {
  const totalLengthM = useConfiguratorStore((s) => s.totalLengthM);
  const setTotalLengthM = useConfiguratorStore((s) => s.setTotalLengthM);
  const heightM = useConfiguratorStore((s) => s.heightM);
  const setHeightM = useConfiguratorStore((s) => s.setHeightM);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="mb-2 flex items-baseline justify-between">
          <label htmlFor="length-range" className="text-xs font-semibold text-slate-700">
            Длина забора по участку
          </label>
          <span className="text-base font-bold tabular-nums text-slate-900">{totalLengthM} м</span>
        </div>
        <input
          id="length-range"
          type="range"
          min={15}
          max={120}
          step={1}
          value={totalLengthM}
          onChange={(e) => setTotalLengthM(Number(e.target.value))}
          className="arch-range"
        />
        <div className="mt-1.5 flex justify-between text-[10px] text-slate-400">
          <span>15 м</span>
          <span>50 м</span>
          <span>120 м</span>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          В 3D показан фасадный узел 10 м, а смета точно пересчитывается на всю длину.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="mb-2 flex items-baseline justify-between">
          <label htmlFor="height-range" className="text-xs font-semibold text-slate-700">
            Высота секций
          </label>
          <span className="text-base font-bold tabular-nums text-slate-900">{heightM.toFixed(1)} м</span>
        </div>
        <input
          id="height-range"
          type="range"
          min={1.5}
          max={2.2}
          step={0.1}
          value={heightM}
          onChange={(e) => setHeightM(Number(e.target.value))}
          className="arch-range"
        />
        <div className="mt-1.5 flex justify-between text-[10px] text-slate-400">
          <span>1.5 м</span>
          <span>1.8 м</span>
          <span>2.2 м</span>
        </div>
      </div>
    </div>
  );
}

export function ExtrasSection() {
  const hasSlidingGate = useConfiguratorStore((s) => s.hasSlidingGate);
  const hasAutomation = useConfiguratorStore((s) => s.hasAutomation);
  const hasWicket = useConfiguratorStore((s) => s.hasWicket);
  const hasLedCaps = useConfiguratorStore((s) => s.hasLedCaps);
  const hasConcretePlinth = useConfiguratorStore((s) => s.hasConcretePlinth);

  const toggleSlidingGate = useConfiguratorStore((s) => s.toggleSlidingGate);
  const toggleAutomation = useConfiguratorStore((s) => s.toggleAutomation);
  const toggleWicket = useConfiguratorStore((s) => s.toggleWicket);
  const toggleLedCaps = useConfiguratorStore((s) => s.toggleLedCaps);
  const toggleConcretePlinth = useConfiguratorStore((s) => s.toggleConcretePlinth);

  const rows = [
    {
      id: 'gate',
      label: 'Откатные ворота (4 м)',
      desc: 'Консольная система с направляющей балкой',
      checked: hasSlidingGate,
      disabled: false,
      onToggle: toggleSlidingGate,
    },
    {
      id: 'auto',
      label: 'Автоматика ворот + лампа',
      desc: 'Привод, зубчатая рейка, 2 пульта, сигнальная лампа',
      checked: hasAutomation,
      disabled: !hasSlidingGate,
      onToggle: toggleAutomation,
    },
    {
      id: 'wicket',
      label: 'Калитка (1 м)',
      desc: 'Врезной замок, нажимная ручка, петли',
      checked: hasWicket,
      disabled: false,
      onToggle: toggleWicket,
    },
    {
      id: 'led',
      label: 'LED-подсветка под колпаками',
      desc: 'Теплый свет 2700K (оцените в режиме «Вечер»)',
      checked: hasLedCaps,
      disabled: false,
      onToggle: toggleLedCaps,
    },
    {
      id: 'plinth',
      label: 'Бетонный цоколь',
      desc: 'Армированная лента с отливом по всему периметру',
      checked: hasConcretePlinth,
      disabled: false,
      onToggle: toggleConcretePlinth,
    },
  ];

  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <button
          key={row.id}
          type="button"
          disabled={row.disabled}
          onClick={row.onToggle}
          className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
            row.disabled
              ? 'cursor-not-allowed border-slate-100 bg-slate-50 opacity-50'
              : row.checked
                ? 'border-[var(--brand-accent)] bg-[var(--brand-accent-soft)]/45'
                : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900">{row.label}</div>
            <div className="text-xs text-slate-500">{row.desc}</div>
          </div>
          <span
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              row.checked ? 'bg-[var(--brand-accent)]' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                row.checked ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </span>
        </button>
      ))}
    </div>
  );
}

export const MOBILE_TABS: { id: MobileTab; label: string }[] = [
  { id: 'type', label: 'Тип' },
  { id: 'posts', label: 'Столбы' },
  { id: 'color', label: 'Цвет' },
  { id: 'size', label: 'Размеры' },
  { id: 'extras', label: 'Допы' },
];
