export type FenceTypeId = 'jalousie' | 'ranch' | 'dpk' | 'shtaketnik' | 'profnastil' | 'mesh3d';
export type ShtaketnikMode = 'single' | 'chess';
export type RanchGapMode = 'tight' | 'medium' | 'wide';
export type PostTypeId = 'metal60' | 'metal80' | 'besser';
export type ColorId = 'ral7024' | 'ral8017' | 'ral9005' | 'ral6005' | 'goldenOak';
export type HouseStyleId = 'modernLight' | 'warmSand' | 'brickTerracotta' | 'graphiteDark';

export interface HouseStyleOption {
  id: HouseStyleId;
  name: string;
  wallHex: string;
  wallEveningHex: string;
  roofHex: string;
  roofEveningHex: string;
  timberHex: string;
}

export const HOUSE_STYLES: HouseStyleOption[] = [
  {
    id: 'modernLight',
    name: 'Светлый модерн',
    wallHex: '#DBD7D0',
    wallEveningHex: '#5C6575',
    roofHex: '#2C3138',
    roofEveningHex: '#181C24',
    timberHex: '#B68A5C',
  },
  {
    id: 'warmSand',
    name: 'Тёплый беж',
    wallHex: '#D8C7AE',
    wallEveningHex: '#635C54',
    roofHex: '#4A3429',
    roofEveningHex: '#241B17',
    timberHex: '#8E5B32',
  },
  {
    id: 'brickTerracotta',
    name: 'Терракота / клинкер',
    wallHex: '#A8644B',
    wallEveningHex: '#4E3834',
    roofHex: '#332926',
    roofEveningHex: '#1C1717',
    timberHex: '#6B4930',
  },
  {
    id: 'graphiteDark',
    name: 'Графит / барнхаус',
    wallHex: '#4D535C',
    wallEveningHex: '#2A303B',
    roofHex: '#1F2329',
    roofEveningHex: '#12151B',
    timberHex: '#A67747',
  },
];

export interface ColorOption {
  id: ColorId;
  code: string;
  name: string;
  hex: string;
  secondaryHex: string;
  isWoodTexture?: boolean;
  priceMultiplier: number;
}

export interface FenceTypeOption {
  id: FenceTypeId;
  name: string;
  shortDesc: string;
  privacyLabel: string;
  /** Base material price per linear meter at 1.8 m height in BYN */
  basePricePerMeter: number;
}

export interface PostTypeOption {
  id: PostTypeId;
  name: string;
  shortName: string;
  desc: string;
  pricePerPost: number;
}

export interface BrandConfig {
  companyName: string;
  domain: string;
  tagline: string;
  city: string;
  regionLabel: string;
  phoneDisplay: string;
  phoneHref: string;
  telegramHandle: string;
  telegramUrl: string;
  addressPlaqueText: string;
  currency: 'BYN';
  /** Empty string enables built-in Telegram message preview demo mode */
  leadEndpointUrl: string;
  theme: {
    accent: string;
    accentHover: string;
    accentSoft: string;
    accentInk: string;
  };
  pricing: {
    bayWidthM: number;
    referenceHeightM: number;
    shtaketnikChessMultiplier: number;
    slidingGateBase: number;
    automationPrice: number;
    wicketBase: number;
    ledCapPerPost: number;
    concretePlinthPerMeter: number;
    installationPerMeter: number;
    installationGateFee: number;
    installationWicketFee: number;
    /** Fork percentage around estimated cost */
    forkLowFactor: number;
    forkHighFactor: number;
  };
}

export const FENCE_TYPES: FenceTypeOption[] = [
  {
    id: 'jalousie',
    name: 'Жалюзи',
    shortDesc: 'Z-ламели под углом — приватность и вентиляция',
    privacyLabel: '95% приватности',
    basePricePerMeter: 265,
  },
  {
    id: 'ranch',
    name: 'Ранчо',
    shortDesc: 'Широкие горизонтальные планки с просветом',
    privacyLabel: 'Регулируемый просвет',
    basePricePerMeter: 245,
  },
  {
    id: 'dpk',
    name: 'ДПК (композит)',
    shortDesc: 'Террасная доска с фактурой дерева — не гниёт и не выцветает',
    privacyLabel: '100% приватности',
    basePricePerMeter: 295,
  },
  {
    id: 'shtaketnik',
    name: 'Евроштакетник',
    shortDesc: 'Вертикальные планки: классика или шахматка',
    privacyLabel: '65–95% приватности',
    basePricePerMeter: 165,
  },
  {
    id: 'profnastil',
    name: 'Профнастил',
    shortDesc: 'Глухой трапециевидный лист С20 с П-планкой',
    privacyLabel: '100% приватности',
    basePricePerMeter: 125,
  },
  {
    id: 'mesh3d',
    name: '3D-сетка',
    shortDesc: 'Сварные секции с V-ребрами жесткости',
    privacyLabel: 'Полный обзор',
    basePricePerMeter: 95,
  },
];

export const POST_TYPES: PostTypeOption[] = [
  {
    id: 'besser',
    name: 'Колотый бессер-блок',
    shortName: 'Бессер',
    desc: 'Монолитные колонны 380×380 с бетонным колпаком',
    pricePerPost: 340,
  },
  {
    id: 'metal80',
    name: 'Металл 80×80 мм',
    shortName: 'Металл 80',
    desc: 'Усиленный профиль 3 мм с заглушкой в цвет RAL',
    pricePerPost: 135,
  },
  {
    id: 'metal60',
    name: 'Металл 60×60 мм',
    shortName: 'Металл 60',
    desc: 'Оптимальный профиль 2 мм с полимерным покрытием',
    pricePerPost: 95,
  },
];

export const COLOR_OPTIONS: ColorOption[] = [
  {
    id: 'ral7024',
    code: 'RAL 7024',
    name: 'Графит серый',
    hex: '#383E46',
    secondaryHex: '#2C3138',
    priceMultiplier: 1.0,
  },
  {
    id: 'ral8017',
    code: 'RAL 8017',
    name: 'Шоколад',
    hex: '#442F29',
    secondaryHex: '#35241F',
    priceMultiplier: 1.0,
  },
  {
    id: 'ral9005',
    code: 'RAL 9005',
    name: 'Черный матовый',
    hex: '#1C1E21',
    secondaryHex: '#121316',
    priceMultiplier: 1.02,
  },
  {
    id: 'ral6005',
    code: 'RAL 6005',
    name: 'Зеленый мох',
    hex: '#1F3A2E',
    secondaryHex: '#172C22',
    priceMultiplier: 1.0,
  },
  {
    id: 'goldenOak',
    code: 'PRINTECH',
    name: 'Золотой дуб',
    hex: '#9B6536',
    secondaryHex: '#6F421E',
    isWoodTexture: true,
    priceMultiplier: 1.18,
  },
];

export const brandConfig: BrandConfig = {
  companyName: 'ПериметрБай',
  domain: 'perimeter.by',
  tagline: 'Архитектурные ограждения и входные группы',
  city: 'Брест',
  regionLabel: 'Брест и Брестская область',
  phoneDisplay: '+375 (29) 205-22-22',
  phoneHref: 'tel:+375292052222',
  telegramHandle: '@perimeter_by',
  telegramUrl: 'https://t.me/perimeter_by',
  addressPlaqueText: '14',
  currency: 'BYN',
  leadEndpointUrl: '',
  theme: {
    accent: '#F5A623',
    accentHover: '#E09210',
    accentSoft: '#FEF6E7',
    accentInk: '#14171D',
  },
  pricing: {
    bayWidthM: 2.5,
    referenceHeightM: 1.8,
    shtaketnikChessMultiplier: 1.38,
    slidingGateBase: 2450,
    automationPrice: 1280,
    wicketBase: 780,
    ledCapPerPost: 85,
    concretePlinthPerMeter: 115,
    installationPerMeter: 75,
    installationGateFee: 520,
    installationWicketFee: 210,
    forkLowFactor: 0.96,
    forkHighFactor: 1.07,
  },
};
