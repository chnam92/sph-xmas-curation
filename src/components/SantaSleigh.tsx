import { useEffect } from 'react';
import { useMap } from '@vis.gl/react-google-maps';
import { SLEIGH_ROUTE } from '../config';

/** 전체 보기 줌보다 이만큼 넘게 확대하면 썰매가 사라진다 */
const HIDE_AFTER_ZOOM = 1.1;

interface SleighSpec {
  route: [number, number][];
  /** 한 바퀴 도는 시간(ms) */
  loopMs: number;
  /** 뒤따르는 반짝이 개수, 썰매 중심에서 첫 반짝이까지와 반짝이 사이 거리(px) */
  trail: number;
  trailStart: number;
  trailGap: number;
}

const SLEIGHS: SleighSpec[] = [
  { route: SLEIGH_ROUTE, loopMs: 38000, trail: 9, trailStart: 44, trailGap: 20 },
];

/** 루돌프(맨 앞, 빨간 코)와 순록 한 마리가 끄는 산타 썰매. 오른쪽을 보고 난다 */
const deer = (x: number, y: number, rudolph: boolean, delay: number) => `
<g transform="translate(${x} ${y})"><g class="sl-deer" style="animation-delay:${delay}s">
  <g class="sl-leg sl-leg--b"><path d="M-10,5 L-19,13 M-14,4 L-23,10" /></g>
  <g class="sl-leg sl-leg--f"><path d="M8,5 L17,14 M4,6 L11,17" /></g>
  <circle cx="-17" cy="-3" r="2.8" fill="#FFF7E6" stroke-width="1.6" />
  <ellipse cx="0" cy="0" rx="17" ry="8.5" fill="#A8703A" />
  <path d="M9,-4 L16,-15 L23,-11 L16,2 Z" fill="#A8703A" stroke-linejoin="round" />
  <path d="M17,-20 L13,-31 M14.5,-27 L9,-30 M16,-24.5 L19,-31 M22,-21 L24.5,-32 M23.5,-27 L29,-30" fill="none" stroke="#5E3B1E" stroke-width="2.2" />
  <ellipse cx="14" cy="-19" rx="3.4" ry="2" fill="#A8703A" stroke-width="1.6" transform="rotate(-30 14 -19)" />
  <ellipse cx="22" cy="-16" rx="7.5" ry="5.6" fill="#A8703A" />
  <ellipse cx="26.5" cy="-14.5" rx="3.6" ry="2.8" fill="#F3DDBF" stroke="none" />
  <circle cx="21.5" cy="-18" r="1.2" fill="#1F2A24" stroke="none" />
  ${rudolph ? '<circle class="sl-glow" cx="30" cy="-15" r="7" fill="#ff5a5a" stroke="none" />' : ''}
  <circle cx="30" cy="-15" r="${rudolph ? 3.2 : 2.4}" fill="${rudolph ? '#E8333C' : '#5E3B1E'}" stroke-width="1.4" />
  <path d="M9,-6 L15,2" stroke="#D0453A" stroke-width="4" />
  <circle cx="12.5" cy="3" r="2.3" fill="#E3B04B" stroke-width="1.4" />
</g></g>`;

const sleighSvg = (id: string) => `
<svg viewBox="0 0 214 92" aria-hidden="true">
  <defs>
    <filter id="${id}" x="-8%" y="-15%" width="116%" height="130%">
      <feMorphology in="SourceAlpha" operator="dilate" radius="3" result="d" />
      <feFlood flood-color="#FFF7E6" />
      <feComposite in2="d" operator="in" result="o" />
      <feMerge><feMergeNode in="o" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
  </defs>
  <g filter="url(#${id})" stroke="#1F5A3C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M76,46 Q102,58 129,45 Q152,52 178,38" fill="none" stroke="#7A4A26" stroke-width="1.8" />
    ${deer(118, 50, false, 0.18)}
    ${deer(166, 42, true, 0)}
    <g class="sl-body">
      <path d="M15,40 C9,24 22,16 32,22 C42,18 50,32 44,46 Z" fill="#B5793F" />
      <rect x="17" y="17" width="13" height="11" rx="2" fill="#2E7D4F" />
      <path d="M23.5,17 V28" stroke="#E3B04B" stroke-width="2.4" />
      <rect x="30" y="12" width="11" height="12" rx="2" fill="#E3B04B" />
      <path d="M44,58 L46,36 Q53,28 61,32 L67,58 Z" fill="#D0453A" />
      <circle cx="56" cy="24" r="7" fill="#EBA08F" />
      <path d="M48.5,25 Q50,39 57,39 Q64,39 64.5,25 Q57,30 48.5,25 Z" fill="#FFFFFF" />
      <path d="M48,21 Q51,8 63,9 Q70,11 73,20 L64,20 Z" fill="#D0453A" />
      <circle cx="73.5" cy="21" r="3.2" fill="#FFFFFF" stroke-width="1.8" />
      <rect x="47" y="18.5" width="18" height="5" rx="2.5" fill="#FFFFFF" stroke-width="1.8" />
      <path d="M60,40 L73,45" stroke="#D0453A" stroke-width="6" />
      <circle cx="75" cy="45.5" r="3.6" fill="#2E7D4F" stroke-width="1.8" />
      <path d="M8,42 C4,30 14,28 17,36 L19,50 L75,50 Q82,50 84,43 L89,43 Q90,64 74,66 L23,66 Q11,66 9,55 Z" fill="#D0453A" />
      <path d="M21,58 H78" stroke="#E3B04B" stroke-width="3" />
      <path d="M28,66 V76 M66,66 V76" stroke-width="3" />
      <path d="M8,76 H80 Q93,76 95,64" fill="none" stroke="#E3B04B" stroke-width="4.2" />
    </g>
  </g>
</svg>`;

type Pt = { x: number; y: number };
const toX = (lng: number) => (lng + 180) / 360;
const toY = (lat: number) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
const fromPt = (p: Pt) => ({
  lat: (Math.atan(Math.sinh(Math.PI * (1 - 2 * p.y))) * 180) / Math.PI,
  lng: p.x * 360 - 180,
});

/** 경유지를 부드러운 닫힌 곡선(Catmull-Rom)으로 잇고, 같은 속도로 돌 수 있게 길이 기준으로 표본을 만든다 */
function buildLoop(route: [number, number][]) {
  const pts = route.map(([lat, lng]) => ({ x: toX(lng), y: toY(lat) }));
  const n = pts.length;
  const at = (i: number) => pts[((i % n) + n) % n] as Pt;
  const samples: Pt[] = [];
  const STEPS = 48;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < STEPS; k++) {
      const t = k / STEPS;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      samples.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  const cum = [0];
  for (let i = 1; i <= samples.length; i++) {
    const a = samples[i - 1] as Pt;
    const b = samples[i % samples.length] as Pt;
    cum.push((cum[i - 1] ?? 0) + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = cum[cum.length - 1] ?? 1;
  /** u: 0~1 (한 바퀴 중 위치) */
  /** total: 한 바퀴 길이 (메르카토르 0~1 좌표 기준) */
  return { total, pointAt: (u: number) => {
    const d = (((u % 1) + 1) % 1) * total;
    let lo = 0;
    let hi = samples.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((cum[mid + 1] ?? total) < d) lo = mid + 1;
      else hi = mid;
    }
    const a = samples[lo] as Pt;
    const b = samples[(lo + 1) % samples.length] as Pt;
    const seg = (cum[lo + 1] ?? total) - (cum[lo] ?? 0) || 1;
    const t = (d - (cum[lo] ?? 0)) / seg;
    return fromPt({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  } };
}

/** 썰매 한 대: DOM 을 만들고, 매 프레임 지도 위 위치·방향·반짝이를 갱신한다 */
function createSleigh(spec: SleighSpec, index: number, root: HTMLElement) {
  const { pointAt, total } = buildLoop(spec.route);
  const sparks = Array.from({ length: spec.trail }, (_, i) => {
    const s = document.createElement('span');
    s.className = 'sleigh-spark';
    s.style.setProperty('--d', `${(i * 0.13) % 0.9}s`);
    root.append(s);
    return s;
  });
  const sleigh = document.createElement('div');
  sleigh.className = 'sleigh';
  const flip = document.createElement('div');
  flip.className = 'sleigh__flip';
  flip.innerHTML = sleighSvg(`sl-halo-${index}`);
  sleigh.append(flip);
  root.append(sleigh);

  let hx = 1;
  let hy = 0;
  /** 1: 오른쪽을 본다, -1: 왼쪽을 본다 */
  let facing = 1;

  return (elapsed: number, proj: google.maps.MapCanvasProjection, zoom: number) => {
    const px = (u: number) => proj.fromLatLngToDivPixel(pointAt(u));
    // 반짝이 간격을 px 로 정해 두고, 지금 줌에서 한 바퀴의 몇 분의 1 인지로 바꾼다
    const perPx = 1 / (total * 256 * Math.pow(2, zoom));
    const u = elapsed / spec.loopMs;
    const p = px(u);
    const q = px(u + 6 * perPx);
    if (!p || !q) return;
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    // 방향은 조금씩 따라가게 해서 기울기가 부드럽게 바뀐다
    hx += ((q.x - p.x) / len - hx) * 0.06;
    hy += ((q.y - p.y) / len - hy) * 0.06;
    // 썰매 폭은 늘 그대로 둔다. 남북으로 곧게 날 때(동해 구간)는 보던 쪽을 유지하고,
    // 반대쪽으로 확실히 꺾었을 때만 한 번에 돌아선다
    if (hx * facing < -0.25) {
      facing = -facing;
      flip.style.transform = `scaleX(${facing})`;
      flip.classList.remove('is-turning');
      void flip.offsetWidth; // 돌아설 때마다 통 튀는 효과를 다시 재생
      flip.classList.add('is-turning');
    }
    const tilt = Math.max(-30, Math.min(30, (Math.atan2(hy, Math.max(1e-4, hx * facing)) * 180) / Math.PI));
    sleigh.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(${(tilt * facing).toFixed(1)}deg)`;
    sparks.forEach((s, i) => {
      const t = px(u - (spec.trailStart + i * spec.trailGap) * perPx);
      if (!t) return;
      const k = 1 - i / spec.trail;
      s.style.transform = `translate(${t.x}px, ${t.y + 10}px) scale(${(0.45 + k * 0.6).toFixed(2)})`;
      s.style.opacity = (k * 0.95).toFixed(2);
    });
  };
}

/**
 * 전체 보기에서만 한반도 둘레를 날아다니는 산타 썰매. 확대하면 사라진다.
 * 지도 좌표를 따라가므로 지도를 끌면 함께 움직인다. 누를 수 없는 장식이다.
 */
export function SantaSleigh({ homeZoom }: { homeZoom: number }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const root = document.createElement('div');
    root.className = 'sleigh-layer';
    root.setAttribute('aria-hidden', 'true');
    const updates = SLEIGHS.map((spec, i) => createSleigh(spec, i, root));

    class Layer extends google.maps.OverlayView {
      onAdd() {
        this.getPanes()?.floatPane.append(root);
      }
      draw() {}
      onRemove() {
        root.remove();
      }
    }
    const layer = new Layer();
    layer.setMap(map);

    let visible = true;
    const onZoom = () => {
      visible = (map.getZoom() ?? homeZoom) <= homeZoom + HIDE_AFTER_ZOOM;
      root.classList.toggle('is-hidden', !visible);
    };
    onZoom();
    const zl = map.addListener('zoom_changed', onZoom);

    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const proj = layer.getProjection();
      if (!proj || !visible) return;
      const zoom = map.getZoom() ?? homeZoom;
      for (const update of updates) update(now - t0, proj, zoom);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      zl.remove();
      layer.setMap(null);
    };
  }, [map, homeZoom]);

  return null;
}
