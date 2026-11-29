import { create } from 'zustand';
import type {
  ColorId,
  FenceTypeId,
  HouseStyleId,
  PostTypeId,
  RanchGapMode,
  ShtaketnikMode,
} from '@/config/brandConfig';

export type TimeOfDay = 'day' | 'evening';
export type CameraPreset = 'street' | 'angle' | 'yard';
export type MobileTab = 'type' | 'posts' | 'color' | 'size' | 'extras';

interface ConfiguratorState {
  fenceType: FenceTypeId;
  shtaketnikMode: ShtaketnikMode;
  ranchGap: RanchGapMode;
  postType: PostTypeId;
  colorId: ColorId;
  houseStyle: HouseStyleId;
  totalLengthM: number;
  heightM: number;
  hasSlidingGate: boolean;
  hasAutomation: boolean;
  hasWicket: boolean;
  hasLedCaps: boolean;
  hasConcretePlinth: boolean;

  timeOfDay: TimeOfDay;
  cameraPreset: CameraPreset;
  cameraTriggerId: number;
  gateOpen: boolean;
  wicketOpen: boolean;

  activeMobileTab: MobileTab;
  isLeadModalOpen: boolean;
  capturedScreenshot: string | null;
  captureScreenshotFn: (() => string | null) | null;

  setFenceType: (fenceType: FenceTypeId) => void;
  setShtaketnikMode: (mode: ShtaketnikMode) => void;
  setRanchGap: (gap: RanchGapMode) => void;
  setPostType: (postType: PostTypeId) => void;
  setColorId: (colorId: ColorId) => void;
  setHouseStyle: (houseStyle: HouseStyleId) => void;
  setTotalLengthM: (length: number) => void;
  setHeightM: (height: number) => void;
  toggleSlidingGate: () => void;
  toggleAutomation: () => void;
  toggleWicket: () => void;
  toggleLedCaps: () => void;
  toggleConcretePlinth: () => void;

  setTimeOfDay: (mode: TimeOfDay) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  toggleGateOpen: () => void;
  toggleWicketOpen: () => void;

  setActiveMobileTab: (tab: MobileTab) => void;
  registerCaptureFn: (fn: (() => string | null) | null) => void;
  openLeadModal: () => void;
  closeLeadModal: () => void;
}

export const useConfiguratorStore = create<ConfiguratorState>((set, get) => ({
  fenceType: 'jalousie',
  shtaketnikMode: 'single',
  ranchGap: 'medium',
  postType: 'besser',
  colorId: 'ral7024',
  houseStyle: 'modernLight',
  totalLengthM: 32,
  heightM: 1.8,
  hasSlidingGate: true,
  hasAutomation: true,
  hasWicket: true,
  hasLedCaps: true,
  hasConcretePlinth: true,

  timeOfDay: 'day',
  cameraPreset: 'street',
  cameraTriggerId: 0,
  gateOpen: false,
  wicketOpen: false,

  activeMobileTab: 'type',
  isLeadModalOpen: false,
  capturedScreenshot: null,
  captureScreenshotFn: null,

  setFenceType: (fenceType) => set({ fenceType }),
  setShtaketnikMode: (shtaketnikMode) => set({ shtaketnikMode }),
  setRanchGap: (ranchGap) => set({ ranchGap }),
  setPostType: (postType) => set({ postType }),
  setColorId: (colorId) => set({ colorId }),
  setHouseStyle: (houseStyle) => set({ houseStyle }),
  setTotalLengthM: (totalLengthM) => set({ totalLengthM }),
  setHeightM: (heightM) => set({ heightM }),

  toggleSlidingGate: () =>
    set((s) => ({
      hasSlidingGate: !s.hasSlidingGate,
      hasAutomation: !s.hasSlidingGate ? s.hasAutomation : false,
      gateOpen: !s.hasSlidingGate ? s.gateOpen : false,
    })),

  toggleAutomation: () =>
    set((s) => ({
      hasAutomation: s.hasSlidingGate ? !s.hasAutomation : false,
    })),

  toggleWicket: () =>
    set((s) => ({
      hasWicket: !s.hasWicket,
      wicketOpen: !s.hasWicket ? s.wicketOpen : false,
    })),

  toggleLedCaps: () => set((s) => ({ hasLedCaps: !s.hasLedCaps })),
  toggleConcretePlinth: () => set((s) => ({ hasConcretePlinth: !s.hasConcretePlinth })),

  setTimeOfDay: (timeOfDay) => set({ timeOfDay }),
  setCameraPreset: (cameraPreset) =>
    set((s) => ({ cameraPreset, cameraTriggerId: s.cameraTriggerId + 1 })),
  toggleGateOpen: () =>
    set((s) => (s.hasSlidingGate ? { gateOpen: !s.gateOpen } : s)),
  toggleWicketOpen: () =>
    set((s) => (s.hasWicket ? { wicketOpen: !s.wicketOpen } : s)),

  setActiveMobileTab: (activeMobileTab) => set({ activeMobileTab }),
  registerCaptureFn: (captureScreenshotFn) => set({ captureScreenshotFn }),
  openLeadModal: () => {
    const fn = get().captureScreenshotFn;
    const shot = fn ? fn() : null;
    set({ capturedScreenshot: shot, isLeadModalOpen: true });
  },
  closeLeadModal: () => set({ isLeadModalOpen: false }),
}));
