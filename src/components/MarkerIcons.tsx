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

/**
 * 작은 핀 아이콘 (AdvancedMarkerElement 에 직접 넣는 DOM 용 SVG 문자열).
 * 28px 동그라미 안에서도 읽히게 굵게 그렸다. 색은 CSS(.dot--bulb 등)에서 종류마다 하나로 정한다.
 */
export const SMALL_SVG: Record<SmallIcon, string> = {
  bulb: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="1.2" width="6" height="4.6" rx="1.2" fill="#dfe8dc"/><path d="M12 5.2c4.9 0 7.4 4 7.4 8 0 5-3.5 9.4-7.4 9.4S4.6 18.2 4.6 13.2c0-4 2.5-8 7.4-8z" fill="currentColor"/><ellipse cx="9.2" cy="11.6" rx="1.7" ry="3" fill="#fff" opacity=".5"/></svg>`,
  snow: `<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="currentColor" stroke-width="2.3" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M12 6l-2.4-2.2M12 6l2.4-2.2M12 18l-2.4 2.2M12 18l2.4 2.2"/></g></svg>`,
  star: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.6l3.2 6.6 7.2 1-5.2 5 1.3 7.2-6.5-3.5-6.5 3.5 1.3-7.2-5.2-5 7.2-1z" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/></svg>`,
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
