import {
  brandConfig,
  COLOR_OPTIONS,
  FENCE_TYPES,
  POST_TYPES,
  type BrandConfig,
  type ColorId,
  type FenceTypeId,
  type PostTypeId,
  type RanchGapMode,
  type ShtaketnikMode,
} from './brandConfig';

export interface PricingInput {
  fenceType: FenceTypeId;
  shtaketnikMode: ShtaketnikMode;
  ranchGap: RanchGapMode;
  postType: PostTypeId;
  colorId: ColorId;
  totalLengthM: number;
  heightM: number;
  hasSlidingGate: boolean;
  hasAutomation: boolean;
  hasWicket: boolean;
  hasLedCaps: boolean;
  hasConcretePlinth: boolean;
}

export interface PricingLineItem {
  id: string;
  label: string;
  detail: string;
  min: number;
  max: number;
  formatted: string;
}

export interface PricingEstimate {
  minTotal: number;
  maxTotal: number;
  formattedRange: string;
  breakdown: PricingLineItem[];
  meta: {
    linearMeters: number;
    fenceSpanMeters: number;
    baysCount: number;
    postsCount: number;
    heightFactor: number;
  };
}

function roundTo50(value: number): number {
  return Math.round(value / 50) * 50;
}

function roundTo10(value: number): number {
  return Math.round(value / 10) * 10;
}

export function formatBYN(amount: number): string {
  return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function formatFork(min: number, max: number, currency = brandConfig.currency): string {
  return `${formatBYN(min)} – ${formatBYN(max)} ${currency}`;
}

export function calculateEstimate(
  input: PricingInput,
  config: BrandConfig = brandConfig,
): PricingEstimate {
  const { pricing, currency } = config;

  const fenceMeta = FENCE_TYPES.find((f) => f.id === input.fenceType) ?? FENCE_TYPES[0];
  const postMeta = POST_TYPES.find((p) => p.id === input.postType) ?? POST_TYPES[0];
  const colorMeta = COLOR_OPTIONS.find((c) => c.id === input.colorId) ?? COLOR_OPTIONS[0];

  const heightFactor = Math.pow(input.heightM / pricing.referenceHeightM, 0.88);
  const gateWidth = input.hasSlidingGate ? 4.0 : 0;
  const wicketWidth = input.hasWicket ? 1.0 : 0;
  const fenceSpanMeters = Math.max(4, input.totalLengthM - gateWidth - wicketWidth);
  const baysCount = Math.max(2, Math.ceil(fenceSpanMeters / pricing.bayWidthM));
  const postsCount = baysCount + 1 + (input.hasSlidingGate ? 1 : 0) + (input.hasWicket ? 1 : 0);

  let typeMultiplier = 1.0;
  if (input.fenceType === 'shtaketnik' && input.shtaketnikMode === 'chess') {
    typeMultiplier = pricing.shtaketnikChessMultiplier;
  } else if (input.fenceType === 'ranch') {
    typeMultiplier =
      input.ranchGap === 'tight' ? 1.12 : input.ranchGap === 'wide' ? 0.92 : 1.0;
  }

  const infillBase =
    fenceSpanMeters *
    fenceMeta.basePricePerMeter *
    heightFactor *
    colorMeta.priceMultiplier *
    typeMultiplier;

  const postsBase = postsCount * postMeta.pricePerPost * (0.85 + 0.15 * heightFactor);

  const gateBase = input.hasSlidingGate
    ? (pricing.slidingGateBase + fenceMeta.basePricePerMeter * 2.2) *
      heightFactor *
      (0.75 + 0.25 * colorMeta.priceMultiplier)
    : 0;

  const automationBase = input.hasSlidingGate && input.hasAutomation ? pricing.automationPrice : 0;

  const wicketBase = input.hasWicket
    ? (pricing.wicketBase + fenceMeta.basePricePerMeter * 0.7) *
      heightFactor *
      (0.75 + 0.25 * colorMeta.priceMultiplier)
    : 0;

  const plinthBase = input.hasConcretePlinth
    ? (fenceSpanMeters + (input.hasWicket ? 0.4 : 0)) * pricing.concretePlinthPerMeter
    : 0;

  const ledPosts = Math.min(postsCount, Math.max(4, Math.round(postsCount * 0.65)));
  const ledBase = input.hasLedCaps ? ledPosts * pricing.ledCapPerPost : 0;

  const installationBase =
    input.totalLengthM * pricing.installationPerMeter +
    (input.postType === 'besser' ? postsCount * 65 : 0) +
    (input.hasSlidingGate ? pricing.installationGateFee : 0) +
    (input.hasWicket ? pricing.installationWicketFee : 0) +
    (input.hasConcretePlinth ? fenceSpanMeters * 28 : 0);

  const makeLine = (id: string, label: string, detail: string, raw: number): PricingLineItem => {
    const min = roundTo10(raw * pricing.forkLowFactor);
    const max = roundTo10(raw * pricing.forkHighFactor);
    return {
      id,
      label,
      detail,
      min,
      max,
      formatted: `${formatBYN(min)} – ${formatBYN(max)} ${currency}`,
    };
  };

  const breakdown: PricingLineItem[] = [
    makeLine(
      'infill',
      `Наполнение: ${fenceMeta.name}`,
      `${fenceSpanMeters.toFixed(1)} м.п. × ${input.heightM.toFixed(1)} м (${colorMeta.code})`,
      infillBase,
    ),
    makeLine(
      'posts',
      `Столбы: ${postMeta.shortName}`,
      `${postsCount} шт. с заглушками/колпаками`,
      postsBase,
    ),
  ];

  if (input.hasSlidingGate) {
    breakdown.push(
      makeLine(
        'gate',
        'Откатные ворота (4 м)',
        input.hasAutomation
          ? 'Консоль, рейка, привод + сигнальная лампа'
          : 'Консоль с направляющей балкой (под автоматику)',
        gateBase + automationBase,
      ),
    );
  }

  if (input.hasWicket) {
    breakdown.push(
      makeLine('wicket', 'Калитка (1 м)', 'Рама, врезной замок, нажимная ручка', wicketBase),
    );
  }

  const extrasRaw = plinthBase + ledBase;
  if (extrasRaw > 0) {
    const parts: string[] = [];
    if (input.hasConcretePlinth) parts.push('бетонный цоколь');
    if (input.hasLedCaps) parts.push(`LED-подсветка (${ledPosts} столбов)`);
    breakdown.push(makeLine('extras', 'Доп. опции', parts.join(' + '), extrasRaw));
  }

  breakdown.push(
    makeLine(
      'install',
      'Базовый монтаж под ключ',
      'Бетонирование, сборка секций, регулировка',
      installationBase,
    ),
  );

  const rawTotal =
    infillBase + postsBase + gateBase + automationBase + wicketBase + plinthBase + ledBase + installationBase;

  const minTotal = roundTo50(rawTotal * pricing.forkLowFactor);
  const maxTotal = roundTo50(rawTotal * pricing.forkHighFactor);

  return {
    minTotal,
    maxTotal,
    formattedRange: formatFork(minTotal, maxTotal, currency),
    breakdown,
    meta: {
      linearMeters: input.totalLengthM,
      fenceSpanMeters,
      baysCount,
      postsCount,
      heightFactor,
    },
  };
}

export interface LeadSubmissionPayload {
  name: string;
  phone: string;
  messenger: 'Telegram' | 'Viber' | 'Звонок';
  comment?: string;
}

export function buildTelegramPreviewText(
  input: PricingInput,
  estimate: PricingEstimate,
  lead: LeadSubmissionPayload,
  config: BrandConfig = brandConfig,
): string {
  const fenceMeta = FENCE_TYPES.find((f) => f.id === input.fenceType) ?? FENCE_TYPES[0];
  const postMeta = POST_TYPES.find((p) => p.id === input.postType) ?? POST_TYPES[0];
  const colorMeta = COLOR_OPTIONS.find((c) => c.id === input.colorId) ?? COLOR_OPTIONS[0];

  const extras: string[] = [];
  if (input.hasSlidingGate) {
    extras.push(input.hasAutomation ? 'Откатные ворота + автоматика' : 'Откатные ворота (ручные)');
  }
  if (input.hasWicket) extras.push('Калитка 1 м');
  if (input.hasConcretePlinth) extras.push('Бетонный цоколь');
  if (input.hasLedCaps) extras.push('LED-подсветка колпаков');

  const infillDetail =
    input.fenceType === 'shtaketnik'
      ? `${fenceMeta.name} (${input.shtaketnikMode === 'chess' ? 'шахматка' : 'односторонний'})`
      : input.fenceType === 'ranch'
        ? `${fenceMeta.name} (зазор: ${input.ranchGap === 'tight' ? 'малый' : input.ranchGap === 'wide' ? 'широкий' : 'средний'})`
        : fenceMeta.name;

  return [
    `📐 Новая заявка из 3D-конфигуратора — ${config.companyName}`,
    `📍 Регион: ${config.city}`,
    '',
    `👤 Клиент: ${lead.name || 'Не указано'}`,
    `📞 Телефон: ${lead.phone}`,
    `💬 Способ связи: ${lead.messenger}`,
    '',
    '🧱 Конфигурация:',
    `• Тип: ${infillDetail}`,
    `• Столбы: ${postMeta.name}`,
    `• Цвет: ${colorMeta.name} (${colorMeta.code})`,
    `• Размеры: ${input.totalLengthM} м.п. × ${input.heightM.toFixed(1)} м`,
    `• Опции: ${extras.length > 0 ? extras.join(', ') : 'Только заборная секция'}`,
    '',
    `💰 Предварительная вилка: ${estimate.formattedRange}`,
  ].join('\n');
}
