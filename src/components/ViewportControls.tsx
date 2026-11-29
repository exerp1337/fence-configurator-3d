import { DoorOpen, Eye, Home, Moon, MoveHorizontal, Sun, Trees } from 'lucide-react';
import { useConfiguratorStore, type CameraPreset } from '@/store/useConfiguratorStore';

const CAMERA_LABELS: { id: CameraPreset; label: string; icon: typeof Home }[] = [
  { id: 'street', label: 'С улицы', icon: Home },
  { id: 'angle', label: 'На просвет', icon: Eye },
  { id: 'yard', label: 'Со двора', icon: Trees },
];

export function ViewportControls() {
  const timeOfDay = useConfiguratorStore((s) => s.timeOfDay);
  const setTimeOfDay = useConfiguratorStore((s) => s.setTimeOfDay);
  const cameraPreset = useConfiguratorStore((s) => s.cameraPreset);
  const setCameraPreset = useConfiguratorStore((s) => s.setCameraPreset);
  const hasSlidingGate = useConfiguratorStore((s) => s.hasSlidingGate);
  const hasWicket = useConfiguratorStore((s) => s.hasWicket);
  const gateOpen = useConfiguratorStore((s) => s.gateOpen);
  const wicketOpen = useConfiguratorStore((s) => s.wicketOpen);
  const toggleGateOpen = useConfiguratorStore((s) => s.toggleGateOpen);
  const toggleWicketOpen = useConfiguratorStore((s) => s.toggleWicketOpen);
  const totalLengthM = useConfiguratorStore((s) => s.totalLengthM);
  const heightM = useConfiguratorStore((s) => s.heightM);

  const isEvening = timeOfDay === 'evening';
  const pillBase = isEvening
    ? 'bg-slate-900/75 text-slate-100 border-white/15 backdrop-blur-md'
    : 'bg-white/85 text-slate-800 border-slate-900/10 backdrop-blur-md shadow-sm';

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top row: spec badge + Day/Evening & Gate/Wicket actions */}
      <div className="flex items-start justify-between gap-2">
        <div
          className={`pointer-events-auto hidden sm:inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${pillBase}`}
        >
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--brand-accent)]" />
          <span>Фасад 10 м</span>
          <span className="opacity-35">|</span>
          <span>Участок {totalLengthM} м × {heightM.toFixed(1)} м</span>
        </div>

        <div className="pointer-events-auto ml-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          {/* Day / Evening switch */}
          <div className={`inline-flex items-center rounded-full border p-0.5 ${pillBase}`}>
            <button
              type="button"
              onClick={() => setTimeOfDay('day')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                !isEvening
                  ? 'bg-[#14171D] text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>День</span>
            </button>
            <button
              type="button"
              onClick={() => setTimeOfDay('evening')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition ${
                isEvening
                  ? 'bg-[var(--brand-accent)] font-semibold text-[var(--brand-accent-ink)] shadow-xs'
                  : 'font-medium text-slate-600 hover:text-slate-900'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Вечер</span>
            </button>
          </div>

          {hasSlidingGate && (
            <button
              type="button"
              onClick={toggleGateOpen}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs transition ${
                gateOpen
                  ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] font-semibold text-[var(--brand-accent-ink)] shadow-sm'
                  : `${pillBase} font-medium hover:border-slate-400`
              }`}
            >
              <MoveHorizontal className="h-3.5 w-3.5" />
              <span>{gateOpen ? 'Закрыть ворота' : 'Открыть ворота'}</span>
            </button>
          )}

          {hasWicket && (
            <button
              type="button"
              onClick={toggleWicketOpen}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs transition ${
                wicketOpen
                  ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] font-semibold text-[var(--brand-accent-ink)] shadow-sm'
                  : `${pillBase} font-medium hover:border-slate-400`
              }`}
            >
              <DoorOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{wicketOpen ? 'Закрыть калитку' : 'Калитка'}</span>
              <span className="sm:hidden">Калитка</span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom row: Camera presets */}
      <div className="flex items-end justify-center">
        <div className={`pointer-events-auto inline-flex items-center gap-1 rounded-full border p-1 ${pillBase}`}>
          {CAMERA_LABELS.map((cam) => {
            const Icon = cam.icon;
            const active = cameraPreset === cam.id;
            return (
              <button
                key={cam.id}
                type="button"
                onClick={() => setCameraPreset(cam.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? isEvening
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'bg-[#14171D] text-white shadow-xs'
                    : isEvening
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{cam.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
