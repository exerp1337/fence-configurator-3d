import { useMemo, useState, type FormEvent } from 'react';
import { Check, Copy, Send, X } from 'lucide-react';
import { brandConfig, COLOR_OPTIONS, FENCE_TYPES, POST_TYPES } from '@/config/brandConfig';
import {
  buildTelegramPreviewText,
  calculateEstimate,
  type LeadSubmissionPayload,
} from '@/config/pricing';
import { useConfiguratorStore } from '@/store/useConfiguratorStore';

function formatBelarusPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('375')) local = local.slice(3);
  else if (local.startsWith('80')) local = local.slice(2);
  local = local.slice(0, 9);

  let res = '+375';
  if (local.length > 0) res += ` (${local.slice(0, 2)}`;
  if (local.length >= 2) res += `) ${local.slice(2, 5)}`;
  if (local.length >= 5) res += `-${local.slice(5, 7)}`;
  if (local.length >= 7) res += `-${local.slice(7, 9)}`;
  return res;
}

export function LeadModal() {
  const isOpen = useConfiguratorStore((s) => s.isLeadModalOpen);
  const closeLeadModal = useConfiguratorStore((s) => s.closeLeadModal);
  const capturedScreenshot = useConfiguratorStore((s) => s.capturedScreenshot);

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

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+375 ');
  const [messenger, setMessenger] = useState<LeadSubmissionPayload['messenger']>('Telegram');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedState, setSubmittedState] = useState<'idle' | 'sent' | 'demo'>('idle');
  const [copied, setCopied] = useState(false);

  const configSnapshot = useMemo(
    () => ({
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
    }),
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

  const estimate = useMemo(
    () => calculateEstimate(configSnapshot, brandConfig),
    [configSnapshot],
  );

  if (!isOpen) return null;

  const fenceLabel = FENCE_TYPES.find((f) => f.id === fenceType)?.name ?? '';
  const postLabel = POST_TYPES.find((p) => p.id === postType)?.shortName ?? '';
  const colorLabel = COLOR_OPTIONS.find((c) => c.id === colorId)?.name ?? '';

  const previewText = buildTelegramPreviewText(
    configSnapshot,
    estimate,
    { name: name.trim(), phone: phone.trim(), messenger },
    brandConfig,
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 12) {
      setErrorMsg('Введите корректный номер телефона в формате +375 (XX) XXX-XX-XX');
      return;
    }
    setErrorMsg('');

    if (!brandConfig.leadEndpointUrl) {
      setSubmittedState('demo');
      return;
    }

    setSubmitting(true);
    try {
      const resp = await fetch(brandConfig.leadEndpointUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand: brandConfig.companyName,
          city: brandConfig.city,
          lead: { name: name.trim(), phone: phone.trim(), messenger },
          config: configSnapshot,
          estimate,
          telegramText: previewText,
          screenshotBase64: capturedScreenshot,
        }),
      });
      if (!resp.ok) throw new Error('Ошибка отправки');
      setSubmittedState('sent');
    } catch {
      setErrorMsg('Не удалось отправить заявку. Позвоните нам или напишите в Telegram.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setSubmittedState('idle');
    setErrorMsg('');
    closeLeadModal();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(previewText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-5 py-3.5 backdrop-blur-xs">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {submittedState === 'demo'
                ? 'Предпросмотр заявки для Telegram'
                : submittedState === 'sent'
                  ? 'Заявка отправлена'
                  : 'Расчет точной сметы'}
            </h2>
            <p className="text-xs text-slate-500">
              {brandConfig.companyName} · {brandConfig.regionLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Закрыть"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 p-4 sm:p-5">
          {/* 3D Canvas Screenshot Preview */}
          {capturedScreenshot && (
            <div className="max-h-44 sm:max-h-48 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <img
                src={capturedScreenshot}
                alt="Скриншот 3D-проекта забора"
                className="h-40 sm:h-44 w-full object-cover"
              />
            </div>
          )}

          {/* Summary pill */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div className="text-slate-600">
              <span className="font-semibold text-slate-900">{fenceLabel}</span> · {postLabel} ·{' '}
              {colorLabel} · {totalLengthM} м × {heightM.toFixed(1)} м
            </div>
            <div className="font-bold tabular-nums text-slate-950">{estimate.formattedRange}</div>
          </div>

          {submittedState === 'demo' ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                Демо-режим: <code className="font-mono">leadEndpointUrl</code> не задан. Так будет выглядеть
                сообщение и 3D-снимок в Telegram-чате менеджера:
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-900 p-3.5 text-xs leading-relaxed text-slate-100 whitespace-pre-wrap font-mono">
                {previewText}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  <span>{copied ? 'Скопировано' : 'Скопировать текст'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubmittedState('idle')}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Изменить данные
                </button>
              </div>
            </div>
          ) : submittedState === 'sent' ? (
            <div className="space-y-3 py-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <Check className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Заявка и 3D-макет получены</h3>
              <p className="text-xs text-slate-600">
                Инженер {brandConfig.companyName} свяжется с вами через {messenger} и подготовит
                точную смету с учетом выезда на участок.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white"
              >
                Вернуться в 3D-конфигуратор
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Ваше имя</label>
                <input
                  type="text"
                  required
                  placeholder="Например, Алексей"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[var(--brand-accent)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Телефон (Беларусь)
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+375 (29) 205-22-22"
                  value={phone}
                  onChange={(e) => setPhone(formatBelarusPhone(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm tabular-nums text-slate-900 outline-none focus:border-[var(--brand-accent)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Куда отправить смету и визуализацию
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Telegram', 'Viber', 'Звонок'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMessenger(m)}
                      className={`rounded-xl border py-2 text-xs font-semibold transition ${
                        messenger === m
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {errorMsg && <p className="text-xs font-medium text-red-600">{errorMsg}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-accent)] px-5 py-3 text-sm font-bold text-[var(--brand-accent-ink)] shadow-sm transition hover:bg-[var(--brand-accent-hover)] disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                <span>{submitting ? 'Отправка...' : 'Отправить макет и получить смету'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
