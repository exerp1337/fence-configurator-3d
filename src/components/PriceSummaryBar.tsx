import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, FileText } from 'lucide-react';
import { brandConfig } from '@/config/brandConfig';
import { calculateEstimate } from '@/config/pricing';
import { useConfiguratorStore } from '@/store/useConfiguratorStore';

export function PriceSummaryBar() {
  const [expanded, setExpanded] = useState(false);

  const fenceType = useConfiguratorStore((s) => s.fenceType);
  const shtaketnikMode = useConfiguratorStore((s) => s.shtaketnikMode);
  const ranchGap = useConfiguratorStore((s) => s.ranchGap);
  const postType = useConfiguratorStore((s) => s.postType);
  const colorId = useConfiguratorStore((s) => s.colorId);
  const totalLengthM = useConfiguratorStore((s) => s.totalLengthM);
  const heightM = useConfiguratorStore((s) => s.heightM);
  const hasSlidingGate = useConfiguratorStore((s) => s.hasSlidingGate);
  const hasAutomation = useConfiguratorStore((s) => s.hasAutomation);
  const hasWicket = useConfiguratorStore((s) => s.hasWicket);
  const hasLedCaps = useConfiguratorStore((s) => s.hasLedCaps);
  const hasConcretePlinth = useConfiguratorStore((s) => s.hasConcretePlinth);
  const openLeadModal = useConfiguratorStore((s) => s.openLeadModal);

  const estimate = useMemo(
    () =>
      calculateEstimate(
        {
          fenceType,
          shtaketnikMode,
          ranchGap,
          postType,
          colorId,
          totalLengthM,
          heightM,
          hasSlidingGate,
          hasAutomation,
          hasWicket,
          hasLedCaps,
          hasConcretePlinth,
        },
        brandConfig,
      ),
    [
      fenceType,
      shtaketnikMode,
      ranchGap,
      postType,
      colorId,
      totalLengthM,
      heightM,
      hasSlidingGate,
      hasAutomation,
      hasWicket,
      hasLedCaps,
      hasConcretePlinth,
    ],
  );

  return (
    <div className="relative z-20 shrink-0 border-t border-slate-200 bg-white/95 backdrop-blur-md">
      {/* Expandable itemized breakdown */}
      {expanded && (
        <div className="max-h-60 overflow-y-auto border-b border-slate-200 bg-slate-50/95 px-4 py-3 text-xs">
          <div className="mb-2 flex items-center justify-between font-semibold text-slate-800">
            <span>Детальная расшифровка ({totalLengthM} м.п. · {estimate.meta.postsCount} столбов)</span>
          </div>
          <div className="space-y-1.5">
            {estimate.breakdown.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-medium text-slate-800">{item.label}</div>
                  <div className="text-[11px] text-slate-500">{item.detail}</div>
                </div>
                <div className="shrink-0 font-semibold tabular-nums text-slate-900">{item.formatted}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="px-3.5 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] sm:px-4 sm:py-3">
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900"
            >
              <span>Смета с монтажом</span>
              {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </button>
            <div className="whitespace-nowrap text-[15px] font-bold tracking-tight tabular-nums text-slate-950 sm:text-[17px]">
              {estimate.formattedRange}
            </div>
          </div>

          <button
            type="button"
            onClick={openLeadModal}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--brand-accent)] px-3.5 py-2.5 text-xs font-semibold text-[var(--brand-accent-ink)] shadow-sm transition hover:bg-[var(--brand-accent-hover)] active:scale-[0.99] sm:px-4 sm:py-2.5 sm:text-[13px]"
          >
            <FileText className="h-4 w-4 shrink-0" />
            <span>Точная смета</span>
          </button>
        </div>
      </div>
    </div>
  );
}
