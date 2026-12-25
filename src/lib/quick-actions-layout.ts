import type { AppIconName } from '@/components/Icons';

export type QuickActionId =
  | 'rate'
  | 'watchlist'
  | 'favorite'
  | 'recommend'
  | 'details'
  | 'unlist';

export interface RadialActionButton {
  id: QuickActionId;
  label: string;
  icon: AppIconName;
  tone: 'default' | 'gold' | 'coral' | 'blue';
  cx: number;
  cy: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function getRadialActionLayout(params: {
  isInList: boolean;
  isWatchlisted: boolean;
  isFavorite: boolean;
  anchorX: number;
  anchorY: number;
  screenWidth: number;
  screenHeight: number;
}): { hubX: number; hubY: number; buttons: RadialActionButton[] } {
  const {
    isInList,
    isWatchlisted,
    isFavorite,
    anchorX,
    anchorY,
    screenWidth,
    screenHeight,
  } = params;

  const baseActions: Array<Omit<RadialActionButton, 'cx' | 'cy'>> = [
    {
      id: 'rate',
      label: isInList ? 'Edit Log' : 'Rate & Log',
      icon: 'star',
      tone: 'gold',
    },
    {
      id: 'watchlist',
      label: isWatchlisted ? 'Unwatchlist' : 'Watchlist',
      icon: isWatchlisted ? 'bookmark_added' : 'bookmark_border',
      tone: 'blue',
    },
    {
      id: 'favorite',
      label: isFavorite ? 'Unfavorite' : 'Favorite',
      icon: isFavorite ? 'favorite' : 'favorite_border',
      tone: 'gold',
    },
    {
      id: 'recommend',
      label: 'Recommend',
      icon: 'send',
      tone: 'gold',
    },
    {
      id: 'details',
      label: 'Details',
      icon: 'external',
      tone: 'default',
    },
  ];

  if (isInList) {
    baseActions.push({
      id: 'unlist',
      label: 'Unlist',
      icon: 'delete',
      tone: 'coral',
    });
  }

  const count = baseActions.length;
  const maxRadius = Math.max(88, Math.floor((screenWidth - 76) / 2));
  const radius = Math.min(maxRadius, count >= 6 ? 112 : 102);

  // Reserve outer radius + half-bubble (24px) + 10px margin on left & right so buttons never squish
  const minHubX = radius + 34;
  const maxHubX = Math.max(minHubX, screenWidth - (radius + 34));
  const hubX = clamp(anchorX, minHubX, maxHubX);

  // Fan upward by default, or downward if user long-pressed near the top edge
  const fanDownward = anchorY < 245;
  const hubY = fanDownward
    ? clamp(anchorY, 130, Math.max(130, screenHeight - radius - 64))
    : clamp(anchorY, radius + 68, Math.max(radius + 68, screenHeight - 138));

  const startDeg = fanDownward ? -6 : -186;
  const endDeg = fanDownward ? 186 : 6;

  const buttons: RadialActionButton[] = baseActions.map((action, index) => {
    const t = count === 1 ? 0.5 : index / (count - 1);
    const deg = startDeg + (endDeg - startDeg) * t;
    const rad = (deg * Math.PI) / 180;
    return {
      ...action,
      cx: hubX + Math.cos(rad) * radius,
      cy: hubY + Math.sin(rad) * radius,
    };
  });

  return { hubX, hubY, buttons };
}

export function findHoveredRadialAction(
  buttons: RadialActionButton[],
  pointerX: number | null,
  pointerY: number | null
): RadialActionButton | null {
  if (pointerX === null || pointerY === null) return null;

  let closest: RadialActionButton | null = null;
  let minDist = 42;
  for (const btn of buttons) {
    const dx = pointerX - btn.cx;
    const dy = pointerY - btn.cy;
    const dist = Math.hypot(dx, dy);
    if (dist <= minDist) {
      minDist = dist;
      closest = btn;
    }
  }
  return closest;
}
