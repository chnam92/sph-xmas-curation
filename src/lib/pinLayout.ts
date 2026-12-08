import { PINS } from '../config';
import type { MapPlace } from '../types';
import { bigArt } from './pinRules';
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
  /** 줄에 선 핀이면 그 줄 전체의 가운데. 다른 핀은 이 점에서 멀어지는 쪽으로 비킨다 */
  gx?: number;
  gy?: number;
  /** 줄 번호. 같은 줄의 핀은 같은 번호다 */
  row?: number;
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

  const { mode, rowGap } = PINS.stack;
  // 서로 겹칠 만큼 가까운 핀끼리 한 무리로 묶는다 (권역과 상관없이, 건너 건너 닿는 핀도 같은 무리)
  const link = PINS.spread.gap * scale;
  const groupOf = pts.map((_, i) => i);
  const find = (i: number): number => (groupOf[i] === i ? i : (groupOf[i] = find(groupOf[i]!)));
  if (mode !== 'off' && zoom < PINS.stack.openZoom) {
    for (const [i, a] of pts.entries()) {
      for (const [j, b] of pts.entries()) {
        if (j <= i) continue;
        if (Math.hypot(b.x - a.x, (b.y - a.y) * (PIN_W / PIN_H)) < link) groupOf[find(i)] = find(j);
      }
    }
  }
  const groups = new Map<number, typeof pts>();
  for (const [i, pt] of pts.entries()) {
    const g = groups.get(find(i));
    if (g) g.push(pt);
    else groups.set(find(i), [pt]);
  }

  const bodies: Body[] = [];
  let rowSeq = 0;
  for (const group of groups.values()) {
    const first = group[0];
    if (!first || group.length < 2) {
      for (const g of group) bodies.push({ place: g.place, order: g.order, ox: g.x, oy: g.y, bx: g.x, by: g.y, x: g.x, y: g.y });
      continue;
    }
    const cx = group.reduce((s, g) => s + g.x, 0) / group.length;
    const cy = group.reduce((s, g) => s + g.y, 0) / group.length;
    if (mode === 'fold') {
      bodies.push({ place: first.place, order: first.order, ox: first.x, oy: first.y, bx: cx, by: cy, x: cx, y: cy, stack: group.map((g) => g.place) });
      continue;
    }
    // row: 같은 그림이 붙어 서지 않게 섞어서 세운다.
    // 그림별로 나눈 다음 하나씩 돌아가며 뽑아 한 줄에 rowMax 개씩 채우고, 줄마다 한 칸씩 밀어 위아래도 엇갈리게 한다
    const rowId = ++rowSeq;
    const perRow = Math.max(1, PINS.stack.rowMax);
    const byArt = new Map<string, typeof group>();
    for (const g of [...group].sort((a, b) => a.y - b.y || a.x - b.x)) {
      const list = byArt.get(bigArt(g.place));
      if (list) list.push(g);
      else byArt.set(bigArt(g.place), [g]);
    }
    const queues = [...byArt.values()].sort((a, b) => b.length - a.length);
    const mixed: typeof group = [];
    while (mixed.length < group.length) {
      for (const q of queues) {
        const next = q.shift();
        if (next) mixed.push(next);
      }
    }
    const rows: (typeof group)[] = [];
    for (let i = 0; i < mixed.length; i += perRow) {
      const row = mixed.slice(i, i + perRow);
      const turn = rows.length % row.length;
      rows.push([...row.slice(turn), ...row.slice(0, turn)]);
    }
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
        bodies.push({ place: g.place, order: g.order, ox: g.x, oy: g.y, bx: x, by: y, x, y, fixed: true, gx: cx, gy: cy, row: rowId, lift: r * 60 + Math.round(10 - Math.abs(i - mid) * 2) });
      }
    }
  }
  bodies.sort((a, b) => a.order - b.order);

  // 핀 그림은 세로로 길어서(64×78), 위아래로 놓인 핀은 좌우로 놓인 핀보다 더 떨어져야 겹치지 않는다.
  // 세로 거리를 그 비율만큼 줄여서 재면, 같은 간격 기준으로 위아래는 더 넓게 벌어진다
  const gap = PINS.spread.gap * scale;
  const squash = PIN_W / PIN_H;
  for (let pass = 0; pass < 120; pass++) {
    let moved = false;
    for (const [i, a] of bodies.entries()) {
      for (const b of bodies.slice(i + 1)) {
        if (a.fixed && b.fixed) {
          // 같은 줄의 핀끼리는 정해 둔 간격 그대로 둔다
          if (a.row === b.row) continue;
          // 서로 다른 줄이 겹치면 줄을 통째로 서로 반대쪽으로 민다 (줄 모양은 그대로)
          const ddx = b.x - a.x;
          const ddy = (b.y - a.y) * squash;
          const dd = Math.hypot(ddx, ddy);
          if (dd >= gap - 0.5) continue;
          let vx = (b.gx ?? b.x) - (a.gx ?? a.x);
          let vy = ((b.gy ?? b.y) - (a.gy ?? a.y)) * squash;
          let vd = Math.hypot(vx, vy);
          if (vd < 0.01) {
            // 두 줄의 가운데가 같으면 위아래로 가른다
            vx = 0;
            vy = 1;
            vd = 1;
          }
          const half = Math.max(gap - dd, 4) / 2;
          const sx = (vx / vd) * half;
          const sy = ((vy / vd) * half) / squash;
          for (const m of bodies) {
            const dir = m.row === a.row ? -1 : m.row === b.row ? 1 : 0;
            if (!dir || !m.fixed) continue;
            m.x += sx * dir;
            m.y += sy * dir;
            if (m.gx !== undefined) m.gx += sx * dir;
            if (m.gy !== undefined) m.gy += sy * dir;
          }
          moved = true;
          continue;
        }
        const dx = b.x - a.x;
        const dy = (b.y - a.y) * squash;
        const d = Math.hypot(dx, dy);
        if (d >= gap - 0.5) continue;
        // 완전히 같은 자리면 번호에 따라 방향을 정한다
        let ux = d > 0.01 ? dx / d : Math.cos(i * 2.4);
        let uy = d > 0.01 ? dy / d : Math.sin(i * 2.4);
        // 줄에 선 핀과 부딪히면 줄 한가운데에서 멀어지는 쪽으로 민다.
        // 핀 하나하나를 피하다가 줄 안쪽으로 밀려 들어가는 일을 막는다
        const row = a.fixed ? a : b.fixed ? b : null;
        if (row && row.gx !== undefined && row.gy !== undefined) {
          const other = a.fixed ? b : a;
          const ox = other.x - row.gx;
          const oy = (other.y - row.gy) * squash;
          const od = Math.hypot(ox, oy);
          if (od > 0.01) {
            const sign = a.fixed ? 1 : -1;
            ux = (ox / od) * sign;
            uy = (oy / od) * sign;
          }
        }
        // 한쪽이 줄에 서 있으면 다른 쪽이 전부 비킨다
        // 줄에서 멀어지는 방향은 그 핀을 똑바로 등지는 방향이 아닐 수 있어서, 한 번에 조금이라도 확실히 움직이게 한다
        const full = Math.max(gap - d, 4);
        const pushA = a.fixed ? 0 : b.fixed ? full : (gap - d) / 2;
        const pushB = b.fixed ? 0 : a.fixed ? full : (gap - d) / 2;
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

/**
 * 전국 화면에 큰 핀으로 보일 곳을 고른다. 기본은 tier 가 'big' 이 아닌 곳.
 * PINS.balanceKinds 가 켜져 있으면 단계(top10, big)와 상관없이 큰 핀 전체에서 같은 수만큼 다시 고른다:
 * 한 번에 하나씩, 지금까지 가장 적게 뽑힌 종류에서, 그 가운데 가장 적게 뽑힌 권역의 곳을 뽑는다.
 * 종류는 핀 그림(산타, 순록, 트리, 마켓)으로 센다. 그래서 네 그림이 고르게 섞이고 권역도 고르게 퍼진다. 같은 조건이면 top10 을 먼저, 그다음은 파일 순서.
 */
export function farViewPins(featured: MapPlace[]): MapPlace[] {
  const base = featured.filter((p) => p.tier !== 'big');
  if (!PINS.balanceKinds || base.length === featured.length) return base;
  const picked = new Set<MapPlace>();
  const byKind = new Map<string, number>();
  const byRegion = new Map<string, number>();
  const count = (m: Map<string, number>, k: string) => m.get(k) ?? 0;
  while (picked.size < base.length) {
    const left = featured.filter((p) => !picked.has(p));
    const fewestKind = Math.min(...left.map((p) => count(byKind, bigArt(p))));
    const pool = left.filter((p) => count(byKind, bigArt(p)) === fewestKind);
    const fewestRegion = Math.min(...pool.map((p) => count(byRegion, p.region)));
    const next = pool.filter((p) => count(byRegion, p.region) === fewestRegion).sort((x, y) => Number(x.tier === 'big') - Number(y.tier === 'big'))[0];
    if (!next) break;
    picked.add(next);
    byKind.set(bigArt(next), count(byKind, bigArt(next)) + 1);
    byRegion.set(next.region, count(byRegion, next.region) + 1);
  }
  return featured.filter((p) => picked.has(p));
}
