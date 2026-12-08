import { useEffect, useRef, useState } from 'react';

/** 구글 장소 카드에 넣을 내용: 사진, 별점, 업종, 가격대, 영업 여부 */
const CONTENT = [
  'gmp-place-media',
  'gmp-place-rating',
  'gmp-place-type',
  'gmp-place-price',
  'gmp-place-accessible-entrance-icon',
  'gmp-place-open-now-status',
];

/**
 * 큰 핀의 이야기 패널에 넣는 구글 장소 정보 (Places UI Kit, 사진이 위에 오는 세로 배치).
 * 작은 핀의 장소 카드와 같은 정보를 보여 준다. 불러오지 못하면 아무것도 그리지 않는다.
 */
export function GoogleInfo({ placeId }: { placeId: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let alive = true;
    setState('loading');
    // Places 라이브러리(장소 카드 요소 포함)는 패널을 처음 열 때 받는다
    google.maps.importLibrary('places').then(
      () => {
        if (!alive) return;
        const kit = document.createElement('gmp-place-details-compact');
        kit.setAttribute('orientation', 'vertical');
        kit.setAttribute('truncation-preferred', '');
        const req = document.createElement('gmp-place-details-place-request');
        req.setAttribute('place', placeId);
        kit.append(req);
        for (const name of CONTENT) {
          const item = document.createElement(name);
          if (name === 'gmp-place-media') item.setAttribute('lightbox-preferred', '');
          kit.append(item);
        }
        const attribution = document.createElement('gmp-place-attribution');
        attribution.setAttribute('light-scheme-color', 'gray');
        attribution.setAttribute('dark-scheme-color', 'white');
        kit.append(attribution);
        kit.addEventListener('gmp-load', () => alive && setState('ready'));
        kit.addEventListener('gmp-error', () => alive && setState('failed'));
        el.replaceChildren(kit);
      },
      () => alive && setState('failed'),
    );
    return () => {
      alive = false;
      el.replaceChildren();
    };
  }, [placeId]);

  return <div ref={host} className={`detail__google is-${state}`} hidden={state === 'failed'} />;
}
