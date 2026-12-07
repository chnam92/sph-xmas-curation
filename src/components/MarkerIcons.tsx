import type { BigArt, ClusterStyle, SmallIcon } from '../types';

// 마커 일러스트: src/assets/pins/{type}.png 와 용량이 1/3 수준인 AVIF 사본.
// 빌드 때 파일 이름에 해시가 붙어 오래 캐시된다. 큰 핀으로 쓰는 네 가지만 싣는다 (눈사람, 선물 상자 그림은 쓰지 않는다).
const urls = import.meta.glob<string>('../assets/pins/{santa,reindeer,tree,market}.{png,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
});
const pinUrl = (type: BigArt, ext: 'png' | 'avif') => urls[`../assets/pins/${type}.${ext}`];

/** 큰 핀 일러스트. AVIF 를 지원하지 않는 브라우저에서는 PNG 로 표시된다 */
export function MarkerIcon({ type }: { type: BigArt }) {
  return (
    <picture>
      <source srcSet={pinUrl(type, 'avif')} type="image/avif" />
      <img src={pinUrl(type, 'png')} alt="" width={200} height={244} draggable={false} />
    </picture>
  );
}

const round = (n: number) => +n.toFixed(2);

/** 눈꽃: 여섯 팔이 모두 같은 모양이 되게 각도를 돌려 가며 그린다 */
function snowSvg() {
  const d: string[] = [];
  for (let k = 0; k < 6; k++) {
    const a = ((k * 60 - 90) * Math.PI) / 180;
    const at = (r: number) => [round(12 + r * Math.cos(a)), round(12 + r * Math.sin(a))];
    const base = at(5.5);
    // 팔 중간에서 바깥쪽으로 벌어지는 잔가지 한 쌍
    const twig = (turn: number) => [round(base[0]! + 3.2 * Math.cos(a + turn)), round(base[1]! + 3.2 * Math.sin(a + turn))];
    d.push(`M12 12L${at(9.6)}`, `M${twig(0.92)}L${base}L${twig(-0.92)}`);
  }
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d.join('')}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>`;
}

/** 네 갈래 반짝이 */
const glint = (cx: number, cy: number, r: number) =>
  `M${cx} ${round(cy - r)}Q${cx} ${cy} ${round(cx + r)} ${cy}Q${cx} ${cy} ${cx} ${round(cy + r)}Q${cx} ${cy} ${round(cx - r)} ${cy}Q${cx} ${cy} ${cx} ${round(cy - r)}Z`;

/** 별: 통통한 오각 별, 한가운데를 가르는 섬광(ic-flare), 옆에 뜨는 반짝이 두 개(ic-glint) */
function starSvg() {
  const cx = 11.4;
  const cy = 13;
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = ((i * 36 - 90) * Math.PI) / 180;
    const r = i % 2 ? 4 : 8.4;
    return `${round(cx + r * Math.cos(a))} ${round(cy + r * Math.sin(a))}`;
  });
  // 섬광은 지도 위 작은 핀에서만 움직임으로 보인다. 범례처럼 멈춰 있는 곳에서는 숨겨 둔다
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="ic-star" d="M${points.join('L')}Z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path class="ic-flare" d="${glint(cx, cy, 11.5)}" fill="#fff" opacity="0"/><path class="ic-glint ic-glint--a" d="${glint(19.4, 5.2, 4.3)}" fill="#fff"/><path class="ic-glint ic-glint--b" d="${glint(4.3, 19.6, 2.8)}" fill="#fff"/></svg>`;
}

/** 전구: 살짝 기울인 트리 전구. 가운데(ic-core)가 밝아졌다 어두워진다 */
const bulbSvg = () =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(-18 12 12)"><rect x="9.2" y="1.4" width="5.6" height="4.6" rx="1.2" fill="#f3dc9a"/><path d="M9.2 3.6h5.6" stroke="#c9a54a" stroke-width=".9"/><path d="M12 5.4c4.7 0 6.9 4 6.9 7.6 0 4.8-3.6 9.6-6.9 9.6s-6.9-4.8-6.9-9.6c0-3.6 2.2-7.6 6.9-7.6z" fill="currentColor"/><ellipse class="ic-core" cx="12.4" cy="14.4" rx="3.5" ry="4.6" fill="#ffe2cf" opacity=".5"/><ellipse cx="8.9" cy="11" rx="1.4" ry="2.7" fill="#fff" opacity=".7" transform="rotate(14 8.9 11)"/></g></svg>`;

/**
 * 작은 핀 아이콘 (AdvancedMarkerElement 에 직접 넣는 DOM 용 SVG 문자열).
 * 색은 CSS(.dot--bulb 등)에서 종류마다 하나로 정하고, 움직임(반짝임, 불빛, 회전)도 CSS 에서 준다.
 */
export const SMALL_SVG: Record<SmallIcon, string> = {
  bulb: bulbSvg(),
  snow: snowSvg(),
  star: starSvg(),
};

/** 작은 핀 아이콘 (React 용: 종류 버튼, 범례) */
export function SmallIconBadge({ icon }: { icon: SmallIcon }) {
  return <span className={`kind-dot dot--${icon}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: SMALL_SVG[icon] }} />;
}

/** 리스의 잎: 원을 따라 타원을 번갈아 기울여 놓는다 */
const wreathLeaves = (count: number, radius: number, rx: number, ry: number, tilt: number, colors: string[]) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i * 360) / count;
    const x = (24 + radius * Math.cos((angle * Math.PI) / 180)).toFixed(1);
    const y = (24 + radius * Math.sin((angle * Math.PI) / 180)).toFixed(1);
    const turn = (angle + 90 + (i % 2 ? tilt : -tilt)).toFixed(0);
    return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${colors[i % colors.length]}" transform="rotate(${turn} ${x} ${y})"/>`;
  }).join('');

/**
 * 작은 핀 묶음의 바탕 그림 (숫자는 그 위에 HTML 로 얹는다). 모양은 src/config.ts 의 PINS.cluster.style 로 고른다.
 * 리스는 상단 이름표의 갈란드와 같은 잎, 열매, 리본을 쓴다.
 */
export const CLUSTER_ART: Record<Exclude<ClusterStyle, 'plain'>, string> = {
  wreath: `<svg class="cluster__art" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="17.5" fill="#17402e"/>${wreathLeaves(14, 17.5, 6.4, 3.3, 28, ['#1e5b3f', '#2f7d58'])}${wreathLeaves(12, 16.2, 5, 2.4, -32, ['#3c8f5c', '#2a6e4c'])}<circle cx="24" cy="24" r="12.2" fill="#fffdf8"/><g fill="#e8434c" stroke="#8f1f27" stroke-width=".5"><circle cx="9.5" cy="15" r="2.3"/><circle cx="39.5" cy="19" r="2.3"/><circle cx="12" cy="36.5" r="2.1"/><circle cx="36.5" cy="34.5" r="2.1"/></g><g transform="translate(24 6.2) scale(.42) translate(-20 -9)"><path d="M20 9C13-2 2 0 2 7c0 7 11 6 18 2z" fill="#c8323b" stroke="#8f1f27" stroke-width="1.6"/><path d="M20 9c7-11 18-9 18-2 0 7-11 6-18 2z" fill="#c8323b" stroke="#8f1f27" stroke-width="1.6"/><circle cx="20" cy="9" r="3.8" fill="#e8434c" stroke="#8f1f27" stroke-width="1.4"/></g></svg>`,
  ball: `<svg class="cluster__art" viewBox="0 0 48 54" aria-hidden="true"><path d="M24 9V5.5a3.2 3.2 0 1 1 3.2 3.2" fill="none" stroke="#c98f1d" stroke-width="1.6" stroke-linecap="round"/><rect x="19" y="8" width="10" height="6.5" rx="1.8" fill="#ffc857" stroke="#c98f1d" stroke-width="1"/><circle cx="24" cy="33" r="19.5" fill="#1e5b3f" stroke="#fffdf8" stroke-width="1.5"/><path d="M8.6 30.5A15.6 15.6 0 0 1 20.2 18" fill="none" stroke="#5fae85" stroke-width="3" stroke-linecap="round" opacity=".8"/></svg>`,
};
