import type { PostTypeId } from '@/config/brandConfig';

export interface PostLayoutItem {
  id: string;
  x: number;
  hasLed: boolean;
  isMainGatePost?: boolean;
  isBeaconPost?: boolean;
  isAddressPost?: boolean;
}

export interface SpanLayoutItem {
  id: string;
  centerX: number;
  width: number;
  hasPlinth: boolean;
}

export interface FacadeLayout {
  postWidth: number;
  postDepth: number;
  plinthHeight: number;
  posts: PostLayoutItem[];
  spans: SpanLayoutItem[];
  wicket: {
    enabled: boolean;
    hingeX: number;
    width: number;
  };
  gate: {
    enabled: boolean;
    openingLeftX: number;
    openingRightX: number;
    openingWidth: number;
    leafZ: number;
    railLength: number;
  };
}

/**
 * Computes exact ~10m facade coordinates centered at x = 0:
 * Left span (2.5m) + Wicket (1.0m) + Sliding Gate (4.0m) + Right span (2.5m)
 * When gate or wicket is disabled, the opening seamlessly converts into fence spans.
 */
export function computeFacadeLayout(
  postType: PostTypeId,
  hasWicket: boolean,
  hasSlidingGate: boolean,
  hasConcretePlinth: boolean,
): FacadeLayout {
  const postWidth = postType === 'besser' ? 0.38 : postType === 'metal80' ? 0.08 : 0.06;
  const postDepth = postWidth;
  const plinthHeight = hasConcretePlinth ? 0.22 : 0.0;

  // Nominal pillar centers along 10m facade [-5.0 .. +5.0]
  const xLeftOuter = -5.0;
  const xLeftInner = -2.5;
  const xGateLeft = -1.5;
  const xGateRight = 2.5;
  const xRightOuter = 5.0;

  const posts: PostLayoutItem[] = [
    { id: 'p-left-outer', x: xLeftOuter, hasLed: true },
    { id: 'p-left-inner', x: xLeftInner, hasLed: true },
    { id: 'p-gate-left', x: xGateLeft, hasLed: true, isAddressPost: true },
  ];

  if (!hasSlidingGate) {
    // Split 4m span into two 2m bays with a center post
    posts.push({ id: 'p-gate-mid', x: 0.5, hasLed: true });
  }

  posts.push({
    id: 'p-gate-right',
    x: xGateRight,
    hasLed: true,
    isMainGatePost: true,
    isBeaconPost: hasSlidingGate,
  });

  posts.push({ id: 'p-right-outer', x: xRightOuter, hasLed: true });

  const spans: SpanLayoutItem[] = [];
  const makeSpan = (id: string, x1: number, x2: number) => {
    const clearWidth = x2 - x1 - postWidth;
    spans.push({
      id,
      centerX: (x1 + x2) / 2,
      width: Math.max(0.4, clearWidth),
      hasPlinth: hasConcretePlinth,
    });
  };

  makeSpan('span-left', xLeftOuter, xLeftInner);

  if (!hasWicket) {
    makeSpan('span-wicket-filled', xLeftInner, xGateLeft);
  }

  if (!hasSlidingGate) {
    makeSpan('span-gate-filled-1', xGateLeft, 0.5);
    makeSpan('span-gate-filled-2', 0.5, xGateRight);
  }

  makeSpan('span-right', xGateRight, xRightOuter);

  return {
    postWidth,
    postDepth,
    plinthHeight,
    posts,
    spans,
    wicket: {
      enabled: hasWicket,
      hingeX: xLeftInner + postWidth / 2 + 0.015,
      width: xGateLeft - xLeftInner - postWidth - 0.03,
    },
    gate: {
      enabled: hasSlidingGate,
      openingLeftX: xGateLeft + postWidth / 2,
      openingRightX: xGateRight - postWidth / 2,
      openingWidth: xGateRight - xGateLeft - postWidth,
      // Positioned cleanly behind the 0.38m besser posts inside the yard (z < -0.19)
      leafZ: -0.34,
      railLength: 5.55,
    },
  };
}
