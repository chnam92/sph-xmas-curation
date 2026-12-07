import type { PinArt, SmallIcon } from '../types';

// 마커 일러스트: src/assets/pins/{type}.png 와 용량이 1/3 수준인 AVIF 사본.
// 빌드 때 파일 이름에 해시가 붙어 오래 캐시된다.
const urls = import.meta.glob<string>('../assets/pins/*.{png,avif}', { eager: true, query: '?url', import: 'default' });
const pinUrl = (type: PinArt, ext: 'png' | 'avif') => urls[`../assets/pins/${type}.${ext}`];

/** 큰 핀 일러스트. AVIF 를 지원하지 않는 브라우저에서는 PNG 로 표시된다 */
export function MarkerIcon({ type }: { type: PinArt }) {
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
