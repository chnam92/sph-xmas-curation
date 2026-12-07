import { PINS } from '../config';
import type { MapPlace, Region } from '../types';
import { toPx } from './projection';

/** 큰 핀 그림의 원래 크기(px). CSS 의 .pin 과 같다 */
export const PIN_W = 64;
export const PIN_H = 78;

/** 화면에 놓일 큰 핀 하나. 접힌 묶음(mode 'fold')이면 대표 핀 하나만 나온다 */
export interface PinSlot {
  place: MapPlace;
  /** 그려지는 자리: 핀 발끝의 세계 픽셀 좌표 (이 줌 기준) */
  x: number;
  y: number;
  /** 실제 위치에서 화면상으로 비켜 놓은 거리(px) */
  dx: number;
  dy: number;
  /** 줌에 따른 크기 배율 */
  scale: number;
  /** 같은 권역의 큰 핀을 접은 묶음이면 그 장소들 (대표 포함) */
  stack?: MapPlace[];
  /** 나란히 세운 줄에서 겹칠 때 위에 그릴 순서 (클수록 위) */
  lift?: number;
}

/** 전국 화면에서는 작게, 확대할수록 원래 크기로 */
export function pinScale(zoom: number) {
  const { min, fromZoom, toZoom } = PINS.bigScale;
  const t = Math.max(0, Math.min(1, (zoom - fromZoom) / (toZoom - fromZoom)));
  return min + (1 - min) * t;
}

interface Body {
  place: MapPlace;
  order: number;
  /** 실제 위치 */
  ox: number;
  oy: number;
  /** 밀어내기 전의 기준 자리 (접힌 묶음은 묶음의 가운데) */
  bx: number;
  by: number;
  x: number;
  y: number;
  stack?: MapPlace[];
  /** 나란히 세운 줄의 핀: 줄 모양이 흐트러지지 않게 제자리를 지키고, 다른 핀이 비켜 간다 */
  fixed?: boolean;
  lift?: number;
}

/**
 * 큰 핀의 화면 배치.
 * 1) 같은 권역의 핀이 너무 붙어 있으면 그 자리에 나란히 세우거나(row) 대표 핀 하나로 접고(fold)
 * 2) 그래도 겹치는 핀은 화면상으로만 서로 밀어낸다. 확대하면 모두 제자리로 돌아간다.
 */
export function layoutBigPins(places: MapPlace[], zoom: number): PinSlot[] {
  const scale = pinScale(zoom);
  const pts = places.map((place, order) => ({ place, order, ...toPx(place.lat, place.lng, zoom) }));

  const groups = new Map<Region, typeof pts>();
  for (const pt of pts) {
    const g = groups.get(pt.place.region);
    if (g) g.push(pt);
    else groups.set(pt.place.region, [pt]);
  }

  const bodies: Body[] = [];
  const { mode, rowGap } = PINS.stack;
  for (const group of groups.values()) {
    const first = group[0];
    const crowded = first && group.length > 1 && mode !== 'off' && zoom < PINS.stack.openZoom && extent(group) < PIN_W * scale * PINS.stack.extentFactor;
    if (!first || !crowded) {
      for (const g of group) bodies.push({ place: g.place, order: g.order, ox: g.x, oy: g.y, bx: g.x, by: g.y, x: g.x, y: g.y });
      continue;
    }
    const cx = group.reduce((s, g) => s + g.x, 0) / group.length;
    const cy = group.reduce((s, g) => s + g.y, 0) / group.length;
    if (mode === 'fold') {
      bodies.push({ place: first.place, order: first.order, ox: first.x, oy: first.y, bx: cx, by: cy, x: cx, y: cy, stack: group.map((g) => g.place) });
      continue;
    }
    // row: 북쪽에 있는 곳부터 윗줄에, 줄 안에서는 서쪽부터 왼쪽에 세운다. 한 줄에 rowMax 개까지
    const perRow = Math.max(1, PINS.stack.rowMax);
    const byNorth = [...group].sort((a, b) => a.y - b.y);
    const rows: (typeof group)[] = [];
    for (let i = 0; i < byNorth.length; i += perRow) rows.push(byNorth.slice(i, i + perRow).sort((a, b) => a.x - b.x));
    const stepX = PIN_W * scale * rowGap;
    const stepY = PIN_H * scale * 0.82;
    for (const [r, row] of rows.entries()) {
      const mid = (row.length - 1) / 2;
      const rowY = cy + (r - (rows.length - 1) / 2) * stepY;
      for (const [i, g] of row.entries()) {
        const x = cx + (i - mid) * stepX;
        // 가운데 핀은 살짝 올려서 줄이 완만한 아치가 되게 한다
        const y = rowY - (1 - Math.abs(i - mid) / Math.max(mid, 1)) * PIN_H * scale * 0.1;
        // 아랫줄이 윗줄 앞에 그려진다
        bodies.push({ place: g.place, order: g.order, ox: g.x, oy: g.y, bx: x, by: y, x, y, fixed: true, lift: r * 60 + Math.round(10 - Math.abs(i - mid) * 2) });
      }
    }
  }
  bodies.sort((a, b) => a.order - b.order);

  // 핀 그림은 세로로 길어서(64×78), 위아래로 놓인 핀은 좌우로 놓인 핀보다 더 떨어져야 겹치지 않는다.
  // 세로 거리를 그 비율만큼 줄여서 재면, 같은 간격 기준으로 위아래는 더 넓게 벌어진다
  const gap = PINS.spread.gap * scale;
  const squash = PIN_W / PIN_H;
  for (let pass = 0; pass < 32; pass++) {
    let moved = false;
    for (const [i, a] of bodies.entries()) {
      for (const b of bodies.slice(i + 1)) {
        // 나란히 세운 줄의 핀끼리는 정해 둔 간격 그대로 둔다
        if (a.fixed && b.fixed) continue;
        const dx = b.x - a.x;
        const dy = (b.y - a.y) * squash;
        const d = Math.hypot(dx, dy);
        if (d >= gap - 0.5) continue;
        // 완전히 같은 자리면 번호에 따라 방향을 정한다
        const ux = d > 0.01 ? dx / d : Math.cos(i * 2.4);
        const uy = d > 0.01 ? dy / d : Math.sin(i * 2.4);
        // 한쪽이 줄에 서 있으면 다른 쪽이 전부 비킨다
        const pushA = a.fixed ? 0 : b.fixed ? gap - d : (gap - d) / 2;
        const pushB = b.fixed ? 0 : a.fixed ? gap - d : (gap - d) / 2;
        a.x -= ux * pushA;
        a.y -= (uy * pushA) / squash;
        b.x += ux * pushB;
        b.y += (uy * pushB) / squash;
        moved = true;
      }
    }
    if (!moved) break;
  }

  return bodies.map((b) => {
    // 기준 자리에서 너무 멀리 밀리지 않게 한다
    let sx = b.x - b.bx;
    let sy = b.y - b.by;
    const m = Math.hypot(sx, sy);
    if (m > PINS.spread.maxShift) {
      sx *= PINS.spread.maxShift / m;
      sy *= PINS.spread.maxShift / m;
    }
    const x = b.bx + sx;
    const y = b.by + sy;
    return { place: b.place, x, y, dx: Math.round(x - b.ox), dy: Math.round(y - b.oy), scale, stack: b.stack, lift: b.lift };
  });
}

/** 여러 점이 화면에서 차지하는 폭: 가장 먼 두 점의 거리(px) */
function extent(pts: { x: number; y: number }[]) {
  let max = 0;
  for (const [i, a] of pts.entries()) {
    for (const b of pts.slice(i + 1)) max = Math.max(max, Math.hypot(b.x - a.x, b.y - a.y));
  }
  return max;
}

/** 접힌 묶음을 눌렀을 때 핀들이 펼쳐져 보이는 줌 */
export function stackOpenZoom(stack: MapPlace[], zoom: number) {
  const now = extent(stack.map((p) => toPx(p.lat, p.lng, zoom)));
  if (now < 0.5) return PINS.stack.openZoom;
  // 핀 너비의 2.6배쯤 벌어져 보이게
  return Math.min(PINS.stack.openZoom, Math.max(zoom + 1, zoom + Math.log2((PIN_W * 2.6) / now)));
}
