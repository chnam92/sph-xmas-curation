import { useEffect, useMemo, useRef, useState } from 'react';
import { AdvancedMarker, Map as GoogleMap, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { MarkerClusterer, MarkerClustererEvents } from '@googlemaps/markerclusterer';
import { COLOR_SCHEME, EMBED, MAP_BOUNDS, MAP_ID, PINS, SPOT_ZOOM, featuredPlaces } from '../config';
import { AvoidPinsAlgorithm, bubbleSize } from '../lib/avoidPins';
import { cancelFly, flyTo } from '../lib/flyTo';
import { homeCamera, initialHomeCamera } from '../lib/homeView';
import { layoutBigPins, stackOpenZoom, type PinSlot } from '../lib/pinLayout';
import { CATEGORIES, CATEGORY_ORDER, bigArt, kindLabel, periodText, smallIcon, statusBadge, statusText } from '../lib/pinRules';
import { stepZoom, toPx } from '../lib/projection';
import { detailShiftX, isMobile, isModalOpen, measure } from '../lib/viewport';
import type { MapPlace, SmallIcon } from '../types';
import { CLUSTER_ART, MarkerIcon, SMALL_SVG } from './MarkerIcons';
import { SantaSleigh } from './SantaSleigh';

export interface FlyRequest {
  /** null 이면 전국 보기로 복귀 */
  id: string | null;
  nonce: number;
  offset: { x: number; y: number };
}

interface Props {
  /** 지금 보여 줄 큰 핀과 작은 핀 (종류 버튼으로 거른 뒤) */
  featured: MapPlace[];
  small: MapPlace[];
  /** 한 종류만 보는 중이면 그 종류의 작은 핀 아이콘. 묶음 동그라미에 같이 그린다 */
  soloIcon: SmallIcon | null;
  activeId: string | null;
  hoverId: string | null;
  fly: FlyRequest | null;
  onSelect: (id: string) => void;
}

export function XmasMap({ featured, small, soloIcon, activeId, hoverId, fly, onSelect }: Props) {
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
      // 글 안에 끼워 넣었을 때는 페이지 스크롤이 지도에 잡히지 않게 한다 (Ctrl+휠, 두 손가락으로 확대)
      gestureHandling={EMBED ? 'cooperative' : 'greedy'}
      disableDefaultUI
      clickableIcons={false}
      className="map"
    >
      <Camera fly={fly} />
      <SantaSleigh homeZoom={home.zoom} />
      <PinLayers featured={featured} small={small} soloIcon={soloIcon} activeId={activeId} hoverId={hoverId} dismissKey={fly?.nonce ?? 0} onSelect={onSelect} />
    </GoogleMap>
  );
}

// 범위 밖으로는 끌거나 축소할 수 없다. 화면이 범위보다 넓으면 범위 전체가 보이는 데서 축소가 멈춘다.
const MAP_RESTRICTION = { latLngBounds: MAP_BOUNDS, strictBounds: false };

/** 지금 줌을 0.25 단위로 끊은 값. 이동 애니메이션 중 매 프레임 다시 그리지 않게 한다 */
function useStepZoom() {
  const map = useMap();
  const [zoom, setZoom] = useState(() => stepZoom(initialHomeCamera().zoom));

  useEffect(() => {
    if (!map) return;
    const read = () => {
      const z = map.getZoom();
      if (z != null) setZoom(stepZoom(z));
    };
    read();
    const l = map.addListener('zoom_changed', read);
    return () => l.remove();
  }, [map]);

  return zoom;
}

/** 데스크톱에서 오른쪽 상세 패널이 열려 있으면 그만큼 왼쪽으로 비켜 놓을 거리 */
const detailOffsetX = () => (!isMobile() && document.querySelector('.detail.is-open') !== null ? detailShiftX() : 0);

function Camera({ fly }: { fly: FlyRequest | null }) {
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
    // 종류 버튼으로 가려 둔 장소도 찾을 수 있게 전체 큰 핀에서 찾는다
    const p = featuredPlaces.find((c) => c.id === fly.id);
    if (p) flyTo(map, { lat: p.lat, lng: p.lng }, SPOT_ZOOM, fly.offset);
  }, [map, fly]);

  return null;
}

/**
 * 큰 핀과 작은 핀을 줌에 맞춰 나눈다.
 * 전국 화면에서는 tier 가 'big' 인 큰 핀을 작은 핀으로 내려 묶음에 넣고, 조금 확대하면 큰 핀으로 올린다.
 */
function PinLayers({
  featured,
  small,
  soloIcon,
  activeId,
  hoverId,
  dismissKey,
  onSelect,
}: Pick<Props, 'featured' | 'small' | 'soloIcon' | 'activeId' | 'hoverId' | 'onSelect'> & { dismissKey: number }) {
  const zoom = useStepZoom();
  const far = zoom < PINS.secondTierZoom;
  const big = useMemo(() => (far ? featured.filter((p) => p.tier !== 'big') : featured), [far, featured]);
  const dots = useMemo(() => (far ? [...small, ...featured.filter((p) => p.tier === 'big')] : small), [far, featured, small]);
  return (
    <>
      <SmallLayer places={dots} pins={big} soloIcon={soloIcon} dismissKey={dismissKey} />
      <FeaturedLayer places={big} activeId={activeId} hoverId={hoverId} onSelect={onSelect} />
    </>
  );
}

// ───────── 큰 핀 ─────────

function FeaturedLayer({
  places,
  activeId,
  hoverId,
  onSelect,
}: {
  places: MapPlace[];
  activeId: string | null;
  hoverId: string | null;
  onSelect: (id: string) => void;
}) {
  const map = useMap();
  const zoom = useStepZoom();
  const slots = useMemo(() => layoutBigPins(places, zoom), [places, zoom]);

  /** 접힌 묶음을 누르면 그 권역으로 다가가 핀을 펼친다 */
  const openStack = (stack: MapPlace[]) => {
    if (!map) return;
    const lat = stack.reduce((s, p) => s + p.lat, 0) / stack.length;
    const lng = stack.reduce((s, p) => s + p.lng, 0) / stack.length;
    flyTo(map, { lat, lng }, stackOpenZoom(stack, map.getZoom() ?? zoom), { x: detailOffsetX(), y: 0 });
  };

  return (
    <>
      {slots.map((slot, i) => {
        const ids = slot.stack?.map((p) => p.id) ?? [slot.place.id];
        return (
          <BigPin
            key={slot.place.id}
            slot={slot}
            index={i}
            active={activeId !== null && ids.includes(activeId)}
            hinted={hoverId !== null && ids.includes(hoverId)}
            onSelect={onSelect}
            onOpenStack={openStack}
          />
        );
      })}
    </>
  );
}

function BigPin({
  slot,
  index,
  active,
  hinted,
  onSelect,
  onOpenStack,
}: {
  slot: PinSlot;
  index: number;
  active: boolean;
  hinted: boolean;
  onSelect: (id: string) => void;
  onOpenStack: (stack: MapPlace[]) => void;
}) {
  const [hover, setHover] = useState(false);
  const { place, stack } = slot;
  const art = bigArt(place);
  // 접혀 있는 동안에는 숫자만 보여 주고, 기간 딱지는 펼친 뒤에 보여 준다
  const flag = stack ? '' : statusBadge(place);
  const status = statusText(place);
  const cls = [
    'pin',
    `pin--${art}`,
    stack && 'is-stack',
    !stack && place.status === 'ended' && 'is-ended',
    active && 'is-active',
    (hover || hinted) && 'is-hover',
  ]
    .filter(Boolean)
    .join(' ');
  const label = stack ? `${place.region} 추천 ${stack.length}곳, 눌러서 펼치기` : `${place.name} 상세 보기`;

  return (
    <AdvancedMarker
      position={{ lat: place.lat, lng: place.lng }}
      // 아래쪽(남쪽) 핀이 위쪽 핀을 덮게 한다
      zIndex={active ? 400 : hover || hinted ? 300 : 100 + Math.round((39 - place.lat) * 20) + (slot.lift ?? 0)}
      onClick={() => (stack ? onOpenStack(stack) : onSelect(place.id))}
      // 마커 자체가 버튼 역할이므로 이름은 마커에 준다 (title 을 쓰면 브라우저 기본 툴팁이 우리 말풍선과 겹친다)
      ref={(m) => m?.setAttribute('aria-label', label)}
    >
      <div
        className={cls}
        style={{ '--i': index, '--s': slot.scale, translate: `${slot.dx}px ${slot.dy}px` } as React.CSSProperties}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        <span className="pin__tip">
          {stack ? (
            <>
              <small>{place.region}</small>
              추천 {stack.length}곳 펼치기
            </>
          ) : (
            <>
              <small>
                {kindLabel(place)}
                {status && ` · ${status}`}
              </small>
              {place.name}
            </>
          )}
        </span>
        <span className="pin__body">
          <span className="pin__halo" />
          <span className="pin__spark pin__spark--a" />
          <span className="pin__spark pin__spark--b" />
          <span className="pin__spark pin__spark--c" />
          <span className="pin__art">
            <MarkerIcon type={art} />
          </span>
        </span>
        {stack && (
          <span className="pin__count" aria-hidden="true">
            {stack.length}
          </span>
        )}
        {flag && (
          <span className="pin__flag" aria-hidden="true">
            {flag}
          </span>
        )}
      </div>
    </AdvancedMarker>
  );
}

// ───────── 작은 핀 ─────────

type SmallMarker = google.maps.marker.AdvancedMarkerElement;

/** 말풍선과 카드에 쓰는 한 줄: "카페 · 브런치 카페", 기간이 걸린 곳은 "크리스마스 마켓 · 12월 24일부터 열려요" */
const smallCaption = (p: MapPlace) => [kindLabel(p), statusText(p) || p.note].filter(Boolean).join(' · ');

function buildSmallEl(place: MapPlace, i: number) {
  const icon = smallIcon(place);
  const el = document.createElement('div');
  el.className = `dot dot--${icon}${place.status !== 'open' ? ` is-${place.status}` : ''}`;
  el.style.setProperty('--d', `${(i * 0.37) % 3}s`);

  const glyph = document.createElement('span');
  glyph.className = 'dot__icon';
  glyph.innerHTML = SMALL_SVG[icon];

  const tip = document.createElement('span');
  tip.className = 'dot__tip';
  const name = document.createElement('b');
  name.textContent = place.name;
  const caption = document.createElement('span');
  caption.textContent = smallCaption(place);
  tip.append(name, caption);

  el.append(tip, glyph);
  return el;
}

const placeIdCache = new Map<string, string | null>();

/** JSON 에 placeId 가 있으면 그대로 쓰고, 없으면 이름으로 좌표 둘레만 한 번 찾는다 (ID 만 요청) */
async function resolvePlaceId(p: MapPlace) {
  if (p.placeId) return p.placeId;
  if (placeIdCache.has(p.id)) return placeIdCache.get(p.id) ?? null;
  const { Place } = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary;
  // 이름이 비슷한 다른 동네의 가게가 잡히지 않게, 좌표에서 200m 남짓 안에서만 찾는다
  const d = 0.002;
  const { places } = await Place.searchByText({
    textQuery: p.name,
    fields: ['id'],
    locationRestriction: { south: p.lat - d, north: p.lat + d, west: p.lng - d * 1.25, east: p.lng + d * 1.25 },
    maxResultCount: 1,
    language: 'ko',
    region: 'kr',
  });
  const id = places[0]?.id ?? null;
  placeIdCache.set(p.id, id);
  return id;
}

/** 구글 장소 카드에 넣을 내용. 이름(gmp-place-name)은 사진 옆, 별점 위에 놓인다 */
const KIT_CONTENT = [
  'gmp-place-name',
  'gmp-place-media',
  'gmp-place-rating',
  'gmp-place-type',
  'gmp-place-price',
  'gmp-place-accessible-entrance-icon',
  'gmp-place-open-now-status',
];

/**
 * 작은 핀 위에 뜨는 장소 카드. 본문은 Places UI Kit(Place Details Compact) 이 채우고, 그 아래에 우리 메모를 붙인다.
 * onSettled: 내용이 다 채워져 카드 높이가 정해졌을 때 부른다
 */
function buildPlaceCard(p: MapPlace, onClose: () => void, onSettled: () => void) {
  const root = document.createElement('div');
  root.className = `pcard${p.nameOnCard === 'both' ? ' pcard--both' : ''}`;

  const head = document.createElement('div');
  head.className = 'pcard__head';
  const tag = document.createElement('span');
  tag.className = 'pcard__tag';
  const tagIcon = document.createElement('i');
  tagIcon.className = `dot--${smallIcon(p)}`;
  tagIcon.innerHTML = SMALL_SVG[smallIcon(p)];
  tag.append(tagIcon, kindLabel(p));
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
  const statusLine = document.createElement('span');
  statusLine.textContent = '장소 정보를 불러오는 중…';
  status.append(statusName, statusLine);
  body.append(status);

  // 기간과 메모: 구글 장소 정보에는 없는, 우리가 확인한 내용
  const memo = [statusText(p) || periodText(p), p.note].filter(Boolean).join(' · ');
  const note = document.createElement('p');
  note.className = 'pcard__note';
  note.textContent = memo;
  note.hidden = !memo;

  const dir = document.createElement('a');
  dir.className = 'pcard__dir';
  dir.href =
    `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}` +
    (p.placeId ? `&destination_place_id=${encodeURIComponent(p.placeId)}` : '');
  dir.target = '_blank';
  dir.rel = 'noreferrer';
  dir.textContent = '길찾기';

  root.append(head, body, note, dir);

  const fail = (msg: string) => {
    body.querySelector('gmp-place-details-compact')?.remove();
    statusLine.hidden = false;
    // 구글 정보가 없어도 주소는 보여 준다
    statusLine.textContent = p.address ? `${p.address} (${msg})` : msg;
    onSettled();
  };

  const show = (placeId: string) => {
    const kit = document.createElement('gmp-place-details-compact');
    kit.setAttribute('orientation', 'horizontal');
    kit.setAttribute('truncation-preferred', '');
    const req = document.createElement('gmp-place-details-place-request');
    req.setAttribute('place', placeId);
    kit.append(req);
    for (const name of KIT_CONTENT) {
      // 구글 장소 이름이 엉뚱하게 나오는 곳은 이름 자리를 비워 두고 우리 이름만 보여 준다
      if (name === 'gmp-place-name' && p.nameOnCard === 'ours') continue;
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
      if (!statusLine.hidden) statusLine.textContent = '불러오는 데 시간이 걸리고 있어요.';
    }, 8000);
    // 불러오는 동안에는 우리 이름을 보여 주다가, 다 불러오면 구글 카드의 이름(사진 옆)에 자리를 넘긴다.
    // 핀 이름이 구글 장소 이름과 다른 곳(nameOnCard)은 우리 이름을 제목으로 계속 둔다
    kit.addEventListener('gmp-load', () => {
      window.clearTimeout(slow);
      statusLine.hidden = true;
      if (!p.nameOnCard) status.hidden = true;
      // 사진과 글이 자리를 잡은 다음에 높이를 잰다
      requestAnimationFrame(onSettled);
    });
    kit.addEventListener('gmp-error', () => {
      window.clearTimeout(slow);
      fail('장소 정보를 불러오지 못했어요');
    });
    body.append(kit);
  };

  return { root, show, fail };
}

/** 카드(메모가 있으면 약 320px)와 그 아래 꼬리·핀까지의 높이 어림값. 카드가 상단 바 밑으로 들어가지 않게 지도를 내릴 때 쓴다 */
const CARD_STACK = 390;
/** 카드가 상단 바 버튼을 덮을 수밖에 없을 만큼 화면이 낮을 때 body 에 붙이는 표시. 그동안 상단 바를 숨긴다 */
const CRAMPED = 'card-over-bar';

/** 장소 카드가 위로 펼쳐질 자리를 두고 핀을 화면 가운데보다 얼마나 아래에 둘지(px) */
function cardDrop(map: google.maps.Map) {
  const h = map.getDiv().offsetHeight;
  const need = measure('.topbar', 'offsetHeight', 100) + CARD_STACK;
  // 화면이 낮으면(블로그에 끼워 넣었을 때) 핀을 더 아래로 내린다. 다만 지도 아래 끝 밖으로는 내리지 않는다
  return Math.max(100, Math.min(need, h - 28) - h / 2);
}

/** 묶음을 누르면 그 안의 장소가 흩어져 보일 만큼 다가간다 */
function zoomToCluster(map: google.maps.Map, bounds: google.maps.LatLngBounds) {
  const zoom = map.getZoom() ?? 10;
  const ne = bounds.getNorthEast();
  const sw = bounds.getSouthWest();
  const a = toPx(ne.lat(), ne.lng(), zoom);
  const b = toPx(sw.lat(), sw.lng(), zoom);
  const span = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const div = map.getDiv();
  const room = Math.min(div.offsetWidth, div.offsetHeight) * 0.5;
  // 같은 자리에 겹친 곳은 묶음이 풀리는 줌까지만 간다
  const limit = PINS.cluster.maxZoom + 1.5;
  const target = span < 1 ? limit : zoom + Math.log2(room / span);
  flyTo(map, bounds.getCenter().toJSON(), Math.min(limit, Math.max(zoom + 1, target)), { x: detailOffsetX(), y: 0 });
}

function SmallLayer({
  places,
  pins,
  soloIcon,
  dismissKey,
}: {
  places: MapPlace[];
  /** 지금 보이는 큰 핀. 작은 핀과 묶음이 이 핀들에 가려지지 않게 비킨다 */
  pins: MapPlace[];
  soloIcon: SmallIcon | null;
  dismissKey: number;
}) {
  const map = useMap();
  const markerLib = useMapsLibrary('marker');
  const closeRef = useRef<() => void>(() => {});
  const pinsRef = useRef(pins);
  const refreshRef = useRef<() => void>(() => {});

  // 큰 핀으로 이동하면 열려 있던 장소 카드는 닫는다
  useEffect(() => closeRef.current(), [dismissKey]);

  // 큰 핀 구성이 바뀌면 비켜 놓은 자리를 다시 계산한다
  useEffect(() => {
    pinsRef.current = pins;
    refreshRef.current();
  }, [pins]);

  useEffect(() => {
    if (!map || !markerLib) return;
    let openEl: HTMLElement | null = null;
    let openMarker: SmallMarker | null = null;
    let cardRoot: HTMLElement | null = null;
    let token = 0;
    const popup = new markerLib.AdvancedMarkerElement({ zIndex: 500, gmpClickable: true });

    const algorithm = new AvoidPinsAlgorithm({ radius: PINS.cluster.radius, maxZoom: PINS.cluster.maxZoom }, (zoom) =>
      layoutBigPins(pinsRef.current, zoom),
    );

    const close = () => {
      token++;
      document.body.classList.remove(CRAMPED);
      popup.map = null;
      openEl?.classList.remove('is-open');
      openEl = null;
      openMarker = null;
      cardRoot = null;
    };
    closeRef.current = close;

    /** 큰 핀 발밑으로 옮겨진 핀이면 카드도 같은 만큼 옮긴다 */
    const followShift = () => {
      if (!cardRoot || !openMarker) return;
      const shift = algorithm.shifts.get(openMarker);
      cardRoot.style.translate = shift ? `${shift.x}px ${shift.y}px` : '';
    };

    /**
     * 카드 내용이 채워진 뒤 실제 높이로 한 번 더 맞춘다.
     * 카드 윗부분이 상단 바에 가려지면 지도를 그만큼 내리고, 내릴 자리가 모자라면(낮은 화면) 상단 바를 잠시 숨긴다.
     */
    const settle = () => {
      if (!cardRoot || !openEl) return;
      const bar = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
      const need = bar + 8 - cardRoot.getBoundingClientRect().top;
      if (need <= 0) return;
      const room = map.getDiv().getBoundingClientRect().bottom - 16 - openEl.getBoundingClientRect().bottom;
      const move = Math.max(0, Math.min(need, room));
      if (move > 2) map.panBy(0, -move);
      document.body.classList.toggle(CRAMPED, need - move > 6);
    };

    /** 작은 핀: 카드를 띄우고, 장소 ID 로 구글 장소 정보를 채운다 */
    const open = async (p: MapPlace, marker: SmallMarker, el: HTMLElement) => {
      if (openMarker === marker) return close();
      close();
      openMarker = marker;
      openEl = el;
      el.classList.add('is-open');
      const card = buildPlaceCard(p, close, settle);
      cardRoot = card.root;
      followShift();
      const pos = { lat: p.lat, lng: p.lng };
      popup.content = card.root;
      popup.position = pos;
      popup.map = map;
      // 카드가 위로 펼쳐지므로 장소를 화면 중심보다 아래에 두고, 상세 패널이 열려 있으면 그만큼 왼쪽으로 비킨다
      flyTo(map, pos, map.getZoom() ?? 13, { x: detailOffsetX(), y: -cardDrop(map) });
      const mine = ++token;
      try {
        // Places 라이브러리(장소 카드 요소 포함)는 첫 화면에 필요 없어서, 카드를 처음 열 때 받는다
        const [id] = await Promise.all([resolvePlaceId(p), google.maps.importLibrary('places')]);
        if (mine !== token) return;
        if (id) card.show(id);
        else card.fail('Google 지도에 등록되지 않은 곳이에요');
      } catch {
        if (mine === token) card.fail('장소 정보를 불러오지 못했어요');
      }
    };

    const placeOf = new Map<SmallMarker, MapPlace>();
    const markers = places.map((p, i) => {
      const el = buildSmallEl(p, i);
      const m = new markerLib.AdvancedMarkerElement({
        position: { lat: p.lat, lng: p.lng },
        content: el,
        gmpClickable: true,
        zIndex: 10,
      });
      placeOf.set(m, p);
      // 마커 자체가 버튼 역할이므로 이름은 마커에 준다
      m.setAttribute('aria-label', `${p.name}, ${smallCaption(p)}`);
      // 말풍선이 큰 핀에 가려지지 않게, 올려 둔 동안에는 큰 핀보다 위에 그린다
      el.addEventListener('mouseenter', () => (m.zIndex = 450));
      el.addEventListener('mouseleave', () => (m.zIndex = 10));
      m.addEventListener('gmp-click', () => void open(p, m, el));
      return m;
    });

    const clusterer = new MarkerClusterer({
      map,
      markers,
      algorithm,
      onClusterClick: (_event, cluster, clusterMap) => {
        if (cluster.bounds) zoomToCluster(clusterMap, cluster.bounds);
      },
      renderer: {
        render: (cluster) => {
          const count = cluster.count;
          // 종류별 개수: "식당 3 · 카페 5 · 볼거리 2"
          const parts = CATEGORY_ORDER.map((c) => {
            const n = cluster.markers.filter((m) => placeOf.get(m as SmallMarker)?.category === c).length;
            return n ? `${CATEGORIES[c].label} ${n}` : '';
          })
            .filter(Boolean)
            .join(' · ');
          const style = PINS.cluster.style;
          const el = document.createElement('div');
          el.className = `cluster cluster--${style}${soloIcon ? ' cluster--solo' : ''}`;
          el.style.setProperty('--size', `${bubbleSize(count)}px`);
          // 여러 종류가 섞이므로 숫자만 둔다. 한 종류만 보는 중이면 그 아이콘을 같이 그린다
          el.innerHTML =
            (style === 'plain' ? '' : CLUSTER_ART[style]) +
            (soloIcon ? `<i class="dot--${soloIcon}">${SMALL_SVG[soloIcon]}</i>` : '') +
            `<b>${count}</b>`;
          const tip = document.createElement('span');
          tip.className = 'cluster__tip';
          tip.textContent = parts;
          el.append(tip);
          const m = new markerLib.AdvancedMarkerElement({ position: cluster.position, content: el, zIndex: 20 });
          m.setAttribute('aria-label', `장소 ${count}곳 (${parts}), 눌러서 펼치기`);
          el.addEventListener('mouseenter', () => (m.zIndex = 450));
          el.addEventListener('mouseleave', () => (m.zIndex = 20));
          return m;
        },
      },
    });
    const onClustered = google.maps.event.addListener(clusterer, MarkerClustererEvents.CLUSTERING_END, followShift);
    refreshRef.current = () => {
      algorithm.invalidate();
      clusterer.render();
    };

    const mapClick = map.addListener('click', close);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !isModalOpen() && close();
    window.addEventListener('keydown', onKey);

    return () => {
      close();
      closeRef.current = () => {};
      refreshRef.current = () => {};
      onClustered.remove();
      mapClick.remove();
      window.removeEventListener('keydown', onKey);
      clusterer.clearMarkers();
      clusterer.setMap(null);
    };
  }, [map, markerLib, places, soloIcon]);

  return null;
}
