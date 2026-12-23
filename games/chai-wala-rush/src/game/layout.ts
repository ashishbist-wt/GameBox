import { BURNER_COUNT, RACK_COUNT } from './config';
import type { LayoutMetrics, Rect } from './types';

export function pointInRect(px: number, py: number, r: Rect, pad = 0): boolean {
  return px >= r.x - pad && px <= r.x + r.w + pad && py >= r.y - pad && py <= r.y + r.h + pad;
}

export function computeLayout(w: number, h: number, windowCount: number): LayoutMetrics {
  const isCompact = w < 680 || h < 600;
  const padX = Math.max(12, Math.min(48, w * 0.035));
  const usableW = Math.min(1180, w - padX * 2);
  const startX = (w - usableW) / 2;

  // Vertical bands (top: sky + station roof, upper-mid: train + windows, lower: tapri counter)
  const counterH = Math.max(206, Math.min(286, h * 0.39));
  const counterTopY = h - counterH;
  const platformY = counterTopY - Math.max(18, h * 0.03);
  const trainH = Math.max(168, Math.min(265, (platformY - 58) * 0.72));
  const trainY = platformY - trainH;
  const skyH = Math.max(80, trainY + 26);

  // Train windows evenly spaced across usable train span
  const winAreaW = Math.min(usableW, windowCount * (isCompact ? 155 : 230));
  const winGap = isCompact ? 12 : 22;
  const winW = (winAreaW - winGap * (windowCount - 1)) / windowCount;
  const winH = Math.min(trainH * 0.58, isCompact ? 110 : 142);
  const winStartX = (w - winAreaW) / 2;
  const winY = trainY + trainH * 0.30;

  const windowRects: Rect[] = [];
  for (let i = 0; i < windowCount; i++) {
    windowRects.push({
      x: winStartX + i * (winW + winGap),
      y: winY,
      w: winW,
      h: winH,
    });
  }

  // Counter top row: [3 Burners] [2 Warming Rack Slots] [Kulhad / Biscuit / Dump]
  const rowTopY = counterTopY + Math.max(22, counterH * 0.11);
  const trayH = Math.max(60, Math.min(78, counterH * 0.30));
  const trayY = h - trayH - Math.max(10, counterH * 0.055);
  const stationAreaH = Math.max(86, trayY - rowTopY - Math.max(12, counterH * 0.06));

  const sectionGap = isCompact ? 8 : 18;
  const sideStackW = isCompact ? Math.max(58, Math.min(72, usableW * 0.18)) : 94;
  const rackW = isCompact ? Math.max(88, Math.min(132, usableW * 0.28)) : 206;
  const burnerAreaW = usableW - rackW - sideStackW - sectionGap * 2;

  // Burners
  const burnerGap = isCompact ? 8 : 16;
  const bW = (burnerAreaW - burnerGap * (BURNER_COUNT - 1)) / BURNER_COUNT;
  const burnerRects: Rect[] = [];
  for (let i = 0; i < BURNER_COUNT; i++) {
    burnerRects.push({
      x: startX + i * (bW + burnerGap),
      y: rowTopY,
      w: bW,
      h: stationAreaH,
    });
  }

  // Warming rack slots
  const rackStartX = startX + burnerAreaW + sectionGap;
  const rGap = isCompact ? 8 : 12;
  const rW = (rackW - rGap * (RACK_COUNT - 1)) / RACK_COUNT;
  const rackRects: Rect[] = [];
  for (let i = 0; i < RACK_COUNT; i++) {
    rackRects.push({
      x: rackStartX + i * (rW + rGap),
      y: rowTopY,
      w: rW,
      h: stationAreaH,
    });
  }

  // Utility stack on right: Kulhad, Biscuit, Dump
  const utilX = rackStartX + rackW + sectionGap;
  const utilGap = 6;
  const utilH = (stationAreaH - utilGap * 2) / 3;
  const kulhadRect: Rect = { x: utilX, y: rowTopY, w: sideStackW, h: utilH };
  const biscuitRect: Rect = { x: utilX, y: rowTopY + utilH + utilGap, w: sideStackW, h: utilH };
  const dumpRect: Rect = { x: utilX, y: rowTopY + (utilH + utilGap) * 2, w: sideStackW, h: utilH };

  // Bottom ingredient tray: Base + 4 spices
  const keys: Array<'base' | 'adrak' | 'elaichi' | 'masala' | 'cheeni'> = [
    'base',
    'adrak',
    'elaichi',
    'masala',
    'cheeni',
  ];
  const tGap = isCompact ? 7 : 12;
  const baseExtra = isCompact ? 1.18 : 1.3;
  const totalWeight = baseExtra + 4;
  const availTrayW = usableW - tGap * (keys.length - 1);
  let cursorX = startX;
  const trayRects = {} as Record<'base' | 'adrak' | 'elaichi' | 'masala' | 'cheeni', Rect>;
  keys.forEach((k) => {
    const weight = k === 'base' ? baseExtra : 1;
    const tw = (availTrayW * weight) / totalWeight;
    trayRects[k] = { x: cursorX, y: trayY, w: tw, h: trayH };
    cursorX += tw + tGap;
  });

  return {
    w,
    h,
    isCompact,
    skyH,
    platformY,
    trainY,
    trainH,
    windowRects,
    counterTopY,
    counterH,
    burnerRects,
    rackRects,
    kulhadRect,
    biscuitRect,
    dumpRect,
    trayRects,
    heldIndicator: { x: rackStartX + rackW * 0.5, y: counterTopY - 8 },
  };
}
