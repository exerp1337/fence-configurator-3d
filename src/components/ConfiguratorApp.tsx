import { Phone } from 'lucide-react';
import { brandConfig } from '@/config/brandConfig';
import { useConfiguratorStore } from '@/store/useConfiguratorStore';
import { FenceScene } from '@/scene/FenceScene';
import { ViewportControls } from '@/components/ViewportControls';
import {
  ColorSection,
  DimensionsSection,
  ExtrasSection,
  MOBILE_TABS,
  PostsSection,
  TypeSection,
} from '@/components/ConfiguratorControls';
import { PriceSummaryBar } from '@/components/PriceSummaryBar';
import { LeadModal } from '@/components/LeadModal';

export function ConfiguratorApp() {
  const activeMobileTab = useConfiguratorStore((s) => s.activeMobileTab);
  const setActiveMobileTab = useConfiguratorStore((s) => s.setActiveMobileTab);

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#F3F4F6] text-slate-900">
      {/* Compact Architectural Header */}
      <header className="z-20 flex h-12 shrink-0 items-center justify-between border-b border-white/10 bg-[#14171D] px-3.5 text-white sm:h-14 sm:px-6">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Geometric architectural brand monogram */}
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-accent)] text-[var(--brand-accent-ink)]">
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M4 20V6l8-3 8 3v14M9 20v-9h6v9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-bold tracking-tight text-white sm:text-base">
                {brandConfig.companyName}
              </span>
              <span className="hidden rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 sm:inline-block">
                {brandConfig.city}
              </span>
            </div>
            <p className="hidden truncate text-[11px] text-slate-400 sm:block">
              {brandConfig.tagline}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={brandConfig.telegramUrl}
            target="_blank"
            rel="noreferrer"
            className="hidden rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/30 hover:bg-white/10 sm:inline-flex"
          >
            Telegram
          </a>
          <a
            href={brandConfig.phoneHref}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-accent)] px-2.5 py-1.5 text-xs font-bold text-[var(--brand-accent-ink)] transition hover:bg-[var(--brand-accent-hover)] sm:px-3"
          >
            <Phone className="h-3.5 w-3.5" />
            <span className="tabular-nums">{brandConfig.phoneDisplay}</span>
          </a>
        </div>
      </header>

      {/* Main Split Area: Desktop 65/35 | Mobile 52% 3D top + tabbed bottom */}
      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* 3D Viewport */}
        <section
          aria-label="3D-просмотр забора"
          className="relative h-[50%] min-h-[250px] w-full shrink-0 bg-[#DDE4EC] touch-none lg:h-full lg:w-[65%]"
          style={{ touchAction: 'none' }}
        >
          <FenceScene />
          <ViewportControls />
        </section>

        {/* Right / Bottom Configurator Panel */}
        <aside className="flex min-h-0 flex-1 flex-col border-t border-slate-200 bg-[#F7F8FA] lg:w-[35%] lg:border-t-0 lg:border-l">
          {/* Mobile Tabs */}
          <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 no-scrollbar lg:hidden">
            {MOBILE_TABS.map((tab) => {
              const active = activeMobileTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveMobileTab(tab.id)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#14171D] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Mobile Active Tab Content */}
          <div className="min-h-0 flex-1 overflow-y-auto p-3.5 lg:hidden">
            {activeMobileTab === 'type' && <TypeSection />}
            {activeMobileTab === 'posts' && <PostsSection />}
            {activeMobileTab === 'color' && <ColorSection />}
            {activeMobileTab === 'size' && <DimensionsSection />}
            {activeMobileTab === 'extras' && <ExtrasSection />}
          </div>

          {/* Desktop Scrollable Full Configurator */}
          <div className="arch-scroll hidden min-h-0 flex-1 overflow-y-auto p-5 lg:block">
            <div className="space-y-6">
              <section>
                <h2 className="mb-2.5 text-xs font-bold tracking-wide text-slate-500">
                  1. Тип наполнения
                </h2>
                <TypeSection />
              </section>

              <section className="border-t border-slate-200/80 pt-5">
                <h2 className="mb-2.5 text-xs font-bold tracking-wide text-slate-500">
                  2. Опорные столбы
                </h2>
                <PostsSection />
              </section>

              <section className="border-t border-slate-200/80 pt-5">
                <h2 className="mb-2.5 text-xs font-bold tracking-wide text-slate-500">
                  3. Цвет и фактура (RAL / Printech)
                </h2>
                <ColorSection />
              </section>

              <section className="border-t border-slate-200/80 pt-5">
                <h2 className="mb-2.5 text-xs font-bold tracking-wide text-slate-500">
                  4. Габариты участка
                </h2>
                <DimensionsSection />
              </section>

              <section className="border-t border-slate-200/80 pt-5">
                <h2 className="mb-2.5 text-xs font-bold tracking-wide text-slate-500">
                  5. Входная группа и опции
                </h2>
                <ExtrasSection />
              </section>
            </div>
          </div>

          <PriceSummaryBar />
        </aside>
      </main>

      <LeadModal />
    </div>
  );
}
