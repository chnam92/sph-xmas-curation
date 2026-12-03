import { useEffect, useMemo, useRef, useState } from 'react';
import { AdvancedMarker, Map as GoogleMap, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { MarkerClusterer, SuperClusterAlgorithm } from '@googlemaps/markerclusterer';
import { COLOR_SCHEME, MAP_BOUNDS, MAP_ID, SPOT_ZOOM } from '../config';
import { cancelFly, flyTo } from '../lib/flyTo';
import { homeCamera, initialHomeCamera } from '../lib/homeView';
import { detailShiftX, isMobile, isModalOpen } from '../lib/viewport';
import type { AmbientPlace, CuratedPlace } from '../types';
import { AMBIENT_SVG, MarkerIcon } from './MarkerIcons';
import { SantaSleigh } from './SantaSleigh';

export interface FlyRequest {
  /** null 이면 전체 보기로 복귀 */
  id: string | null;
  nonce: number;
  offset: { x: number; y: number };
}

interface Props {
  curated: CuratedPlace[];
  ambient: AmbientPlace[];
  activeId: string | null;
  hoverId: string | null;
  fly: FlyRequest | null;
  onSelect: (id: string) => void;
}

export function XmasMap({ curated, ambient, activeId, hoverId, fly, onSelect }: Props) {
  // 첫 화면은 대한민국 전체가 한눈에 들어오게 맞춘다
  const home = useMemo(initialHomeCamera, []);
  return (
    <GoogleMap
      mapId={MAP_ID}
      colorScheme={COLOR_SCHEME}
      defaultCenter={home.center}
      defaultZoom={home.zoom}
      minZoom={Math.max(4, Math.floor(home.zoom) - 1)}
      // 대한민국 전체를 화면에 꼭 맞추려면 7.24 같은 소수 줌이 필요하다 (래스터 지도에서는 무시된다)
      isFractionalZoomEnabled
      restriction={MAP_RESTRICTION}
      gestureHandling="greedy"
      disableDefaultUI
      clickableIcons={false}
      className="map"
    >
      <Camera curated={curated} fly={fly} />
      <SantaSleigh homeZoom={home.zoom} />
      <AmbientLayer places={ambient} dismissKey={fly?.nonce ?? 0} />
      <CuratedLayer places={curated} activeId={activeId} hoverId={hoverId} onSelect={onSelect} />
    </GoogleMap>
  );
}

// 범위 밖으로는 끌거나 축소할 수 없다. 화면이 범위보다 넓으면 범위 전체가 보이는 데서 축소가 멈춘다.
const MAP_RESTRICTION = { latLngBounds: MAP_BOUNDS, strictBounds: false };

const NO_SHIFT = { x: 0, y: 0 };
const PIN_MIN_GAP = 58; // 마커끼리 이만큼(px)은 떨어져 보이게
const PIN_MAX_SHIFT = 84; // 실제 위치에서 이 이상은 밀지 않는다

/**
 * 낮은 줌에서 서로 겹치는 메인 마커를 화면상으로만 살짝 벌린다.
 * 줌에 따른 픽셀 좌표로 서로 밀어내고, 실제 위치와의 차이(px)를 돌려준다. 확대하면 0 이 된다.
 */
function spreadOffsets(places: CuratedPlace[], zoom: number) {
  const scale = 256 * Math.pow(2, zoom);
  type Pt = { x: number; y: number };
  const base: Pt[] = places.map((p) => {
    const s = Math.sin((p.lat * Math.PI) / 180);
    return { x: ((p.lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale };
  });
  const pos = base.map((b) => ({ ...b }));
  for (let pass = 0; pass < 24; pass++) {
    let moved = false;
    for (const [i, a] of pos.entries()) {
      for (const b of pos.slice(i + 1)) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= PIN_MIN_GAP) continue;
        const push = (PIN_MIN_GAP - d) / 2;
        // 완전히 같은 자리면 번호에 따라 방향을 정한다
        const ux = d > 0.01 ? dx / d : Math.cos(i * 2.4);
        const uy = d > 0.01 ? dy / d : Math.sin(i * 2.4);
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return pos.map((p, i) => {
    const origin = base[i] ?? p;
    let x = p.x - origin.x;
    let y = p.y - origin.y;
    const m = Math.hypot(x, y);
    if (m > PIN_MAX_SHIFT) {
      x *= PIN_MAX_SHIFT / m;
      y *= PIN_MAX_SHIFT / m;
    }
    return { x: Math.round(x), y: Math.round(y) };
  });
}

function CuratedLayer({
  places,
  activeId,
  hoverId,
  onSelect,
}: {
  places: CuratedPlace[];
  activeId: string | null;
  hoverId: string | null;
  onSelect: (id: string) => void;
}) {
  const map = useMap();
  // 이동 애니메이션 중 매 프레임 다시 그리지 않도록 줌을 0.25 단위로 끊어 쓴다
  const [zoom, setZoom] = useState(() => initialHomeCamera().zoom);

  useEffect(() => {
    if (!map) return;
    const read = () => {
      const z = map.getZoom();
      if (z != null) setZoom(Math.round(z * 4) / 4);
    };
    read();
    const l = map.addListener('zoom_changed', read);
    return () => l.remove();
  }, [map]);

  const shifts = useMemo(() => spreadOffsets(places, zoom), [places, zoom]);

  return (
    <>
      {places.map((p, i) => (
        <CuratedMarker
          key={p.id}
          place={p}
          index={i}
          shift={shifts[i] ?? NO_SHIFT}
          active={p.id === activeId}
          hinted={p.id === hoverId}
          onSelect={onSelect}
        />
      ))}
    </>
  );
}

function Camera({ curated, fly }: { curated: CuratedPlace[]; fly: FlyRequest | null }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    // 사용자가 직접 지도를 잡거나 휠·터치로 조작하면 진행 중인 이동을 멈춘다
    const l = map.addListener('dragstart', cancelFly);
    const div = map.getDiv();
    const opts = { capture: true, passive: true };
    div.addEventListener('wheel', cancelFly, opts);
    div.addEventListener('touchstart', cancelFly, opts);
    return () => {
      l.remove();
      div.removeEventListener('wheel', cancelFly, opts);
      div.removeEventListener('touchstart', cancelFly, opts);
    };
  }, [map]);

  useEffect(() => {
    if (!map || !fly) return;
    if (fly.id === null) {
      const div = map.getDiv();
      const home = homeCamera(div.offsetWidth, div.offsetHeight, fly.offset);
      flyTo(map, home.center, home.zoom);
      return;
    }
    const p = curated.find((c) => c.id === fly.id);
    if (p) flyTo(map, { lat: p.lat, lng: p.lng }, SPOT_ZOOM, fly.offset);
  }, [map, fly, curated]);

  return null;
}

function CuratedMarker({
  place,
  index,
  shift,
  active,
  hinted,
  onSelect,
}: {
  place: CuratedPlace;
  index: number;
  /** 겹침을 피하려고 화면상으로 비켜 놓는 거리(px) */
  shift: { x: number; y: number };
  active: boolean;
  hinted: boolean;
  onSelect: (id: string) => void;
}) {
  const [hover, setHover] = useState(false);
  const cls = ['pin', `pin--${place.markerIconType}`, active && 'is-active', (hover || hinted) && 'is-hover']
    .filter(Boolean)
    .join(' ');

  return (
    <AdvancedMarker
      position={{ lat: place.lat, lng: place.lng }}
      zIndex={active ? 400 : hover || hinted ? 300 : 100 + index}
      onClick={() => onSelect(place.id)}
      // 마커 자체가 버튼 역할이므로 이름은 마커에 준다 (title 을 쓰면 브라우저 기본 툴팁이 우리 말풍선과 겹친다)
      ref={(m) => m?.setAttribute('aria-label', `${place.name} 상세 보기`)}
    >
      <div
        className={cls}
        style={{ '--i': index, translate: `${shift.x}px ${shift.y}px` } as React.CSSProperties}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        <span className="pin__tip">
          <small>{place.category}</small>
          {place.name}
        </span>
        <span className="pin__body">
          <span className="pin__halo" />
          <span className="pin__spark pin__spark--a" />
          <span className="pin__spark pin__spark--b" />
          <span className="pin__spark pin__spark--c" />
          <span className="pin__art">
            <MarkerIcon type={place.markerIconType} />
          </span>
        </span>
      </div>
    </AdvancedMarker>
  );
}

const AMBIENT_KINDS = ['snow', 'bulb', 'star'] as const;
const BULB_COLORS = ['#ffc857', '#ff6b70', '#7fd6a4'];

function buildAmbientEl(place: AmbientPlace, i: number) {
  const kind = AMBIENT_KINDS[i % AMBIENT_KINDS.length] ?? 'snow';
  const el = document.createElement('div');
  el.className = `dot dot--${kind}`;
  if (kind === 'bulb') el.style.setProperty('--c', BULB_COLORS[i % BULB_COLORS.length] ?? '#ffc857');
  el.style.setProperty('--d', `${(i * 0.37) % 3}s`);

  const icon = document.createElement('span');
  icon.className = 'dot__icon';
  icon.innerHTML = AMBIENT_SVG[kind];

  const tip = document.createElement('span');
  tip.className = 'dot__tip';
  const name = document.createElement('b');
  name.textContent = place.name;
  tip.append(name);
  if (place.shortTag) {
    const tag = document.createElement('span');
    tag.textContent = place.shortTag;
    tip.append(tag);
  }
  el.append(tip, icon);
  return el;
}

const placeIdCache = new Map<string, string | null>();

/** JSON 에 placeId 가 있으면 그대로 쓰고, 없으면 이름+좌표로 한 번만 조회한다 (ID 만 요청) */
async function resolvePlaceId(p: AmbientPlace) {
  if (p.placeId) return p.placeId;
  if (placeIdCache.has(p.id)) return placeIdCache.get(p.id) ?? null;
  const { Place } = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary;
  const { places } = await Place.searchByText({
    textQuery: p.name,
    fields: ['id'],
    locationBias: { lat: p.lat, lng: p.lng },
    maxResultCount: 1,
    language: 'ko',
    region: 'kr',
  });
  const id = places[0]?.id ?? null;
  placeIdCache.set(p.id, id);
  return id;
}

const KIT_CONTENT = [
  'gmp-place-media',
  'gmp-place-rating',
  'gmp-place-type',
  'gmp-place-price',
  'gmp-place-accessible-entrance-icon',
  'gmp-place-open-now-status',
];

/** 서브 마커 위에 뜨는 장소 카드. 본문은 Places UI Kit(Place Details Compact) 이 채운다 */
function buildPlaceCard(p: AmbientPlace, onClose: () => void) {
  const root = document.createElement('div');
  root.className = 'pcard';

  const head = document.createElement('div');
  head.className = 'pcard__head';
  const tag = document.createElement('span');
  tag.className = 'pcard__tag';
  tag.textContent = p.shortTag ?? '크리스마스 스팟';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'pcard__close';
  close.setAttribute('aria-label', '장소 카드 닫기');
  close.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  close.addEventListener('click', (e) => {
    e.stopPropagation();
    onClose();
  });
  head.append(tag, close);

  const body = document.createElement('div');
  body.className = 'pcard__body';
  const status = document.createElement('p');
  status.className = 'pcard__status';
  const statusName = document.createElement('b');
  statusName.textContent = p.name;
  const statusText = document.createElement('span');
  statusText.textContent = '장소 정보를 불러오는 중…';
  status.append(statusName, statusText);
  body.append(status);

  const dir = document.createElement('a');
  dir.className = 'pcard__dir';
  dir.href =
    `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}` +
    (p.placeId ? `&destination_place_id=${encodeURIComponent(p.placeId)}` : '');
  dir.target = '_blank';
  dir.rel = 'noreferrer';
  dir.textContent = '길찾기';

  root.append(head, body, dir);

  const fail = (msg: string) => {
    body.querySelector('gmp-place-details-compact')?.remove();
    statusText.hidden = false;
    statusText.textContent = msg;
  };

  const show = (placeId: string) => {
    const kit = document.createElement('gmp-place-details-compact');
    kit.setAttribute('orientation', 'horizontal');
    kit.setAttribute('truncation-preferred', '');
    const req = document.createElement('gmp-place-details-place-request');
    req.setAttribute('place', placeId);
    kit.append(req);
    for (const name of KIT_CONTENT) {
      const el = document.createElement(name);
      if (name === 'gmp-place-media') el.setAttribute('lightbox-preferred', '');
      kit.append(el);
    }
    const attribution = document.createElement('gmp-place-attribution');
    attribution.setAttribute('light-scheme-color', 'gray');
    attribution.setAttribute('dark-scheme-color', 'white');
    kit.append(attribution);
    // 응답이 없을 때 "불러오는 중" 이 계속 남지 않게 한다
    const slow = window.setTimeout(() => {
      if (!statusText.hidden) statusText.textContent = '불러오는 데 시간이 걸리고 있어요.';
    }, 8000);
    // 장소명은 우리 서체로 계속 보여 주고, 로딩 문구만 숨긴다
    kit.addEventListener('gmp-load', () => {
      window.clearTimeout(slow);
      statusText.hidden = true;
    });
    kit.addEventListener('gmp-error', () => {
      window.clearTimeout(slow);
      fail('장소 정보를 불러오지 못했어요.');
    });
    body.append(kit);
  };

  return { root, show, fail };
}

function AmbientLayer({ places, dismissKey }: { places: AmbientPlace[]; dismissKey: number }) {
  const map = useMap();
  const markerLib = useMapsLibrary('marker');
  const closeRef = useRef<() => void>(() => {});

  // 메인 큐레이션으로 이동하면 열려 있던 장소 카드는 닫는다
  useEffect(() => closeRef.current(), [dismissKey]);

  useEffect(() => {
    if (!map || !markerLib) return;
    let openEl: HTMLElement | null = null;
    let openKey: string | null = null;
    let token = 0;
    const popup = new markerLib.AdvancedMarkerElement({ zIndex: 500, gmpClickable: true });

    const close = () => {
      token++;
      popup.map = null;
      openEl?.classList.remove('is-open');
      openEl = null;
      openKey = null;
    };
    closeRef.current = close;

    const showCard = (key: string, p: AmbientPlace, el: HTMLElement | null) => {
      close();
      openKey = key;
      openEl = el;
      el?.classList.add('is-open');
      const card = buildPlaceCard(p, close);
      const pos = { lat: p.lat, lng: p.lng };
      popup.content = card.root;
      popup.position = pos;
      popup.map = map;
      // 카드가 위로 펼쳐지므로 장소를 화면 중심보다 아래에 두고, 상세 패널이 열려 있으면 그만큼 왼쪽으로 비킨다
      const detailOpen = !isMobile() && document.querySelector('.detail.is-open') !== null;
      flyTo(map, pos, map.getZoom() ?? 13, { x: detailOpen ? detailShiftX() : 0, y: -100 });
      return { card, mine: ++token };
    };

    /** 서브 마커: 이름으로 장소 ID 를 찾아 카드에 채운다 */
    const open = async (p: AmbientPlace, el: HTMLElement) => {
      if (openKey === p.id) return close();
      const { card, mine } = showCard(p.id, p, el);
      try {
        // Places 라이브러리(장소 카드 요소 포함)는 첫 화면에 필요 없어서, 카드를 처음 열 때 받는다
        const [id] = await Promise.all([resolvePlaceId(p), google.maps.importLibrary('places')]);
        if (mine !== token) return;
        if (id) card.show(id);
        else card.fail('Google 지도에서 이 장소를 찾지 못했어요.');
      } catch {
        if (mine === token) card.fail('장소 정보를 불러오지 못했어요.');
      }
    };

    const markers = places.map((p, i) => {
      const el = buildAmbientEl(p, i);
      const m = new markerLib.AdvancedMarkerElement({
        position: { lat: p.lat, lng: p.lng },
        content: el,
        gmpClickable: true,
        zIndex: 10,
      });
      // 마커 자체가 버튼 역할이므로 이름은 마커에 준다
      m.setAttribute('aria-label', p.shortTag ? `${p.name}, ${p.shortTag}` : p.name);
      el.addEventListener('mouseenter', () => (m.zIndex = 50));
      el.addEventListener('mouseleave', () => (m.zIndex = 10));
      m.addEventListener('gmp-click', () => void open(p, el));
      return m;
    });

    const clusterer = new MarkerClusterer({
      map,
      markers,
      algorithm: new SuperClusterAlgorithm({ radius: 64, maxZoom: 12 }),
      renderer: {
        render: ({ count, position }) => {
          const el = document.createElement('div');
          el.className = 'cluster';
          el.setAttribute('aria-label', `장소 ${count}곳, 눌러서 펼치기`);
          el.innerHTML = `<span class="cluster__flake">${AMBIENT_SVG.snow}</span><b>${count}</b>`;
          return new markerLib.AdvancedMarkerElement({ position, content: el, zIndex: 20 });
        },
      },
    });

    const mapClick = map.addListener('click', close);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !isModalOpen() && close();
    window.addEventListener('keydown', onKey);

    return () => {
      close();
      closeRef.current = () => {};
      mapClick.remove();
      window.removeEventListener('keydown', onKey);
      clusterer.clearMarkers();
      clusterer.setMap(null);
    };
  }, [map, markerLib, places]);

  return null;
}
