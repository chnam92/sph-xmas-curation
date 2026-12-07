import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { API_KEY, CUSTOM_MAP_ID, EMBED, PLACE_COUNT, featuredPlaces, panelPlaces, smallPlaces } from './config';
import type { Category, MapPlace } from './types';
import { XmasMap, type FlyRequest } from './components/XmasMap';
import { GiftBox } from './components/GiftBox';
import { FilterBar } from './components/FilterBar';
import { detailShiftX, isMobile, measure } from './lib/viewport';
import { CATEGORIES, kindLabel } from './lib/pinRules';
import { DetailPanel } from './components/DetailPanel';
import { Snowfall } from './components/Snowfall';
import { CtaModal, Intro } from './components/Overlays';
import { useBgm } from './lib/useBgm';

const initialPlaceId = () => {
  const id = new URLSearchParams(window.location.search).get('place');
  return id && featuredPlaces.some((p) => p.id === id) ? id : null;
};

/** 끼워 넣기 모드의 "크게 보기" 가 여는 주소: 같은 지도의 전체 화면 */
const FULL_URL = `${window.location.origin}${window.location.pathname}`;

/** 이 폭보다 좁으면 상세 패널과 열린 선물 상자가 함께 놓일 자리가 없다 */
const SIDE_BY_SIDE_MIN_WIDTH = 1100;

/** 모바일 바텀 시트의 최대 높이 비율 (CSS: max-height: 64dvh) */
const SHEET_MAX_RATIO = 0.64;
/** 마커 그림 높이의 절반쯤. 마커의 발끝이 아니라 몸통이 가운데 오게 한다 */
const PIN_HALF_HEIGHT = 35;

/** 선물 상자(하단)·상세 패널(오른쪽/하단)이 가리는 만큼 마커를 비켜 놓는 값 */
const panelOffset = (detailOpen: boolean, drawerOpen: boolean) => {
  // 열린 상자가 가리는 높이의 절반만큼 위로 (상자 아래 24px 은 화면 밖에 묻혀 있다)
  const boxLift = drawerOpen ? Math.round((measure('.giftbox__box', 'offsetHeight', 222) - 24) / 2) : 0;
  if (!isMobile()) return { x: detailOpen ? detailShiftX() : 0, y: boxLift };
  if (!detailOpen) return { x: 0, y: boxLift };
  // 모바일: 상단 바 아래 ~ 바텀 시트 위 사이의 보이는 영역 가운데에 마커가 오도록
  const h = window.innerHeight;
  const topbarBottom = measure('.topbar', 'offsetHeight', 142);
  const sheetTop = h * (1 - SHEET_MAX_RATIO);
  const visibleMid = (topbarBottom + sheetTop) / 2 + PIN_HALF_HEIGHT;
  const mapMid = measure('.stage', 'offsetHeight', h - 52) / 2;
  return { x: 0, y: Math.round(mapMid - visibleMid) };
};

export default function App() {
  const shared = useRef(initialPlaceId()).current;
  // 글 안에 끼워 넣었을 때는 인트로 없이 바로 지도를 보여 준다
  const [intro, setIntro] = useState<'show' | 'leaving' | 'gone'>(shared || EMBED ? 'gone' : 'show');
  const [activeId, setActiveId] = useState<string | null>(shared);
  const [detailOpen, setDetailOpen] = useState(!!shared);
  const [hoverId, setHoverId] = useState<string | null>(null);
  /** 종류 버튼으로 골라 보는 종류. null 이면 전체 */
  const [filter, setFilter] = useState<Category | null>(null);
  // 선물 상자: 닫힌 채로 시작한다. 사용자가 뚜껑을 눌러야 열린다
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerOpenRef = useRef(drawerOpen);
  drawerOpenRef.current = drawerOpen;
  const [fly, setFly] = useState<FlyRequest | null>(
    shared ? { id: shared, nonce: 0, offset: panelOffset(true, drawerOpen) } : null,
  );
  const [snow, setSnow] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [ctaOpen, setCtaOpen] = useState(false);
  const bgm = useBgm();
  const [toast, setToast] = useState('');
  const [authFailed, setAuthFailed] = useState(false);

  const activePlace = useMemo(() => featuredPlaces.find((p) => p.id === activeId) ?? null, [activeId]);
  // 종류 버튼을 누르면 큰 핀과 작은 핀을 함께 거른다
  const featured = useMemo(() => (filter ? featuredPlaces.filter((p) => p.category === filter) : featuredPlaces), [filter]);
  const small = useMemo(() => (filter ? smallPlaces.filter((p) => p.category === filter) : smallPlaces), [filter]);

  useEffect(() => {
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => setAuthFailed(true);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (detailOpen && activeId) url.searchParams.set('place', activeId);
    else url.searchParams.delete('place');
    window.history.replaceState(null, '', url);
  }, [detailOpen, activeId]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  const select = useCallback((id: string) => {
    // 모바일·좁은 창에서는 상세 패널과 겹치므로 상자를 닫는다
    const keepDrawer = drawerOpenRef.current && window.innerWidth >= SIDE_BY_SIDE_MIN_WIDTH;
    setDrawerOpen(keepDrawer);
    // 골라 보는 종류가 아닌 장소를 목록에서 고르면, 그 핀이 보이도록 종류 선택을 푼다
    const category = featuredPlaces.find((p) => p.id === id)?.category;
    setFilter((f) => (f && category && f !== category ? null : f));
    setActiveId(id);
    setDetailOpen(true);
    setFly((f) => ({ id, nonce: (f?.nonce ?? 0) + 1, offset: panelOffset(true, keepDrawer) }));
  }, []);

  const closeDetail = useCallback(() => setDetailOpen(false), []);

  const changeFilter = (next: Category | null) => {
    setFilter(next);
    // 열어 둔 이야기의 핀이 사라지는 종류를 고르면 패널도 닫는다
    if (next && activePlace && activePlace.category !== next) setDetailOpen(false);
  };

  const showAll = () => {
    setDetailOpen(false);
    setActiveId(null);
    setFly((f) => ({ id: null, nonce: (f?.nonce ?? 0) + 1, offset: panelOffset(false, drawerOpen) }));
  };

  const share = useCallback(async (place: MapPlace) => {
    const url = `${window.location.origin}${window.location.pathname}?place=${place.id}`;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    try {
      if (coarse && navigator.share) {
        await navigator.share({ title: place.name, text: place.title || kindLabel(place), url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setToast('링크를 복사했어요');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setToast('링크를 복사하지 못했어요. 주소창의 주소를 복사해 주세요');
    }
  }, []);

  const startTour = () => {
    // 버튼을 누른 이 순간에만 브라우저가 소리를 허락하므로 여기서 음악을 켠다
    bgm.autoStart();
    setIntro('leaving');
    window.setTimeout(() => {
      setIntro('gone');
      // 인트로가 사라지면 포커스가 갈 곳이 없으므로 선물 상자 뚜껑으로 옮긴다
      document.querySelector<HTMLElement>('.giftbox__lid')?.focus({ preventScroll: true });
    }, 700);
  };

  const notice = authFailed
    ? 'Google Maps API 키를 확인해 주세요. 키가 올바르지 않거나 이 도메인에서 허용되지 않았습니다.'
    : !API_KEY
      ? '.env 에 VITE_GOOGLE_MAPS_API_KEY 가 없어 개발용 지도로 표시 중입니다.'
      : !CUSTOM_MAP_ID
        ? 'VITE_GOOGLE_MAP_ID 가 없어 기본 지도로 표시 중입니다.'
        : '';

  const appClass = ['app', intro !== 'show' && 'is-started', detailOpen && 'has-detail', EMBED && 'is-embed']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={appClass}>
      <main className="stage">
        {/* main 자체는 랜드마크로 남기고, 인트로가 떠 있는 동안 그 안의 내용만 막는다 */}
        <div className="stage__body" inert={intro === 'show'}>
          <APIProvider apiKey={API_KEY} language="ko" region="KR" libraries={['marker']}>
            <XmasMap
              featured={featured}
              small={small}
              soloIcon={filter ? CATEGORIES[filter].small : null}
              activeId={activeId}
              hoverId={hoverId}
              fly={fly}
              onSelect={select}
            />
          </APIProvider>

          <header className="topbar">
            <div className="topbar__brand">
              <h1 className="sr-only">구글 지도로 보는 크리스마스 가볼 만한 곳</h1>
              {/* 글 안에 끼워 넣었을 때는 이름표를 빼서 지도 자리를 넓힌다 */}
              {!EMBED && (
                <p className="garland">
                  <span className="garland__text">SPH × Google Maps Platform</span>
                  <span className="garland__leaves" aria-hidden="true" />
                  <svg className="garland__bow" viewBox="0 0 40 26" aria-hidden="true">
                    <path d="M20 9 C13 -2 2 0 2 7 C2 14 13 13 20 9Z" fill="#c8323b" stroke="#8f1f27" strokeWidth="1.4" />
                    <path d="M20 9 C27 -2 38 0 38 7 C38 14 27 13 20 9Z" fill="#c8323b" stroke="#8f1f27" strokeWidth="1.4" />
                    <path d="M18 11 L13 24 L17 21 L19 25 L20 12 L21 25 L23 21 L27 24 L22 11Z" fill="#c8323b" stroke="#8f1f27" strokeWidth="1.2" strokeLinejoin="round" />
                    <circle cx="20" cy="9" r="3.6" fill="#e8434c" stroke="#8f1f27" strokeWidth="1.2" />
                  </svg>
                </p>
              )}
            </div>
            <div className="topbar__side">
              <div className="topbar__tools">
                <button type="button" className="chip" onClick={showAll}>
                  전국 보기
                </button>
                {EMBED ? (
                  <a className="chip" href={FULL_URL} target="_blank" rel="noreferrer">
                    크게 보기
                  </a>
                ) : (
                  <>
                    <button type="button" className="chip" aria-pressed={snow} onClick={() => setSnow((s) => !s)}>
                      <span className="chip__dot" aria-hidden="true" />눈 {snow ? '끄기' : '켜기'}
                    </button>
                    <button
                      type="button"
                      className="chip chip--music"
                      aria-pressed={bgm.on}
                      aria-label={`배경 음악 ${bgm.on ? '끄기' : '켜기'}`}
                      onClick={bgm.toggle}
                    >
                      <span className="chip__eq" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                      <span className="chip__label" aria-hidden="true">
                        음악 {bgm.on ? '끄기' : '켜기'}
                      </span>
                    </button>
                  </>
                )}
                <button type="button" className="chip chip--cta" onClick={() => setCtaOpen(true)}>
                  우리 브랜드 지도 만들기
                </button>
              </div>
              <FilterBar value={filter} onChange={changeFilter} />
            </div>
          </header>

          {import.meta.env.DEV && notice && <p className="notice">{notice}</p>}
          {!import.meta.env.DEV && authFailed && <p className="notice">지도를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>}

          <DetailPanel place={activePlace} open={detailOpen} onClose={closeDetail} onShare={share} />
        </div>
        {/* 인트로는 main 안에 둔다: 모달이 떠 있어도 main 랜드마크가 보조 기술에 남는다 */}
        {intro !== 'gone' && (
          <Intro count={panelPlaces.length} total={PLACE_COUNT} leaving={intro === 'leaving'} onStart={startTour} />
        )}
      </main>

      <GiftBox
        inert={intro === 'show'}
        places={panelPlaces}
        filter={filter}
        open={drawerOpen}
        activeId={activeId}
        onToggle={() => setDrawerOpen((o) => !o)}
        onSelect={select}
        onHover={setHoverId}
      />

      <Snowfall on={snow} />
      <CtaModal open={ctaOpen} onClose={() => setCtaOpen(false)} />
      <div className="toast" role="status" aria-live="polite">
        {toast && <span>{toast}</span>}
      </div>
    </div>
  );
}
