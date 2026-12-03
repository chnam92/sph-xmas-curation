import type { MarkerIconType } from '../types';

// 마커 일러스트: src/assets/pins/{type}.png 와 용량이 1/3 수준인 AVIF 사본.
// 빌드 때 파일 이름에 해시가 붙어 오래 캐시된다.
const urls = import.meta.glob<string>('../assets/pins/*.{png,avif}', { eager: true, query: '?url', import: 'default' });
const pinUrl = (type: MarkerIconType, ext: 'png' | 'avif') => urls[`../assets/pins/${type}.${ext}`];

/** 메인 마커 일러스트. AVIF 를 지원하지 않는 브라우저에서는 PNG 로 표시된다 */
export function MarkerIcon({ type }: { type: MarkerIconType }) {
  return (
    <picture>
      <source srcSet={pinUrl(type, 'avif')} type="image/avif" />
      <img src={pinUrl(type, 'png')} alt="" width={200} height={244} draggable={false} />
    </picture>
  );
}

/** 서브 마커용 SVG 문자열 (AdvancedMarkerElement 에 직접 넣는 DOM 용) */
export const AMBIENT_SVG = {
  snow: `<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M12 5.5l-2.2-2M12 5.5l2.2-2M12 18.5l-2.2 2M12 18.5l2.2 2M6.4 8.8l-2.9.6M6.4 8.8l-1-2.8M17.6 15.2l2.9-.6M17.6 15.2l1 2.8M6.4 15.2l-2.9-.6M6.4 15.2l-1 2.8M17.6 8.8l2.9.6M17.6 8.8l1-2.8"/></g></svg>`,
  bulb: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="5" rx="1.2" fill="#5b6f88"/><path d="M12 7c4.2 0 6.2 3.6 6.2 7 0 4.2-3 8-6.2 8s-6.2-3.8-6.2-8c0-3.4 2-7 6.2-7z" fill="currentColor"/><ellipse cx="9.6" cy="12" rx="1.6" ry="2.6" fill="#fff" opacity=".45"/></svg>`,
  star: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l2.4 7.1 7.1 2.4-7.1 2.4-2.4 7.1-2.4-7.1-7.1-2.4 7.1-2.4z" fill="currentColor"/></svg>`,
} as const;
