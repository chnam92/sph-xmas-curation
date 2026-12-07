import data from './data/places.json';
import { REGIONS, statusOf, todayInSeoul } from './lib/pinRules';
import type { ClusterStyle, MapPlace, Place } from './types';

export const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';
export const CUSTOM_MAP_ID = import.meta.env.VITE_GOOGLE_MAP_ID ?? '';
// Advanced Markers 는 Map ID 가 필수라서, 미설정 시 Google 데모 ID 로 대체한다. UI 가 밝은 테마라 지도도 기본은 밝게.
export const MAP_ID = CUSTOM_MAP_ID || 'DEMO_MAP_ID';
export const COLOR_SCHEME: 'LIGHT' | 'DARK' =
  CUSTOM_MAP_ID && import.meta.env.VITE_MAP_COLOR_SCHEME === 'DARK' ? 'DARK' : 'LIGHT';
/** 도입 문의: SPH 홈페이지의 문의 페이지로 보낸다 */
export const CONTACT_URL = 'https://sphinfo.com/contact';

const query = new URLSearchParams(window.location.search);

/**
 * 블로그 글 안에 끼워 넣는 모드 (주소 끝에 ?embed=1).
 * 인트로와 이름표, 눈·음악 버튼을 빼고, 글을 읽다가 스크롤이 지도에 잡히지 않게 한다.
 */
export const EMBED = query.has('embed') && query.get('embed') !== '0';

/** 선물 상자 뚜껑의 이름. {n} 자리에 큰 핀 개수가 들어간다 */
export const PANEL_LABEL = 'SPH 추천';

/**
 * 핀이 보이는 방식을 정하는 값. 화면을 보면서 여기 숫자만 고치면 된다.
 */
export const PINS = {
  /** 큰 핀 크기: fromZoom 이하에서는 min 배, toZoom 이상에서는 원래 크기 */
  bigScale: { min: 0.62, fromZoom: 6.5, toZoom: 9.5 },
  /**
   * 큰 핀끼리 겹칠 만큼 가까울 때 (권역과 상관없이):
   * - mode 'row': 그 자리에 나란히 세워 모두 보여 준다. rowGap 은 핀 사이 간격(핀 너비의 배수, 1 보다 작으면 조금씩 겹친다),
   *   rowMax 는 한 줄에 세우는 수(넘으면 줄을 나눈다)
   * - mode 'fold': 대표 핀 하나와 숫자로 접는다. 누르면 그곳으로 다가가 펼친다
   * - mode 'off': 따로 손대지 않고 서로 밀어내기만 한다
   * openZoom 이상에서는 항상 제자리에 둔다.
   */
  stack: { mode: 'row' as 'row' | 'fold' | 'off', extentFactor: 1.5, openZoom: 11.5, rowGap: 0.86, rowMax: 3 },
  /** tier 가 'big' 인 큰 핀은 이 줌부터 큰 핀으로 보인다. 그 전(전국 화면)에는 작은 핀으로 묶음에 들어간다 */
  secondTierZoom: 8.5,
  /**
   * 전국 화면에서 종류 고르게 보이기: 단계(top10, big)와 상관없이 큰 핀 전체에서 top10 수만큼을
   * 산타, 순록, 트리, 마켓 그림이 고르게 섞이고 권역도 고르게 퍼지도록 다시 고른다. 선물 상자 목록은 그대로 top10 이다.
   * false 로 하면 전국 화면에 top10 만 보인다
   */
  balanceKinds: true,
  /** 큰 핀끼리 겹칠 때 화면에서만 벌리는 거리(px): 최소 간격, 실제 위치에서 최대로 미는 거리 */
  spread: { gap: 66, maxShift: 90 },
  /**
   * 작은 핀 묶음: 묶는 반경, 이 줌을 넘으면 전부 낱개로 보이는 줌, 묶음의 모양.
   * style 은 'wreath'(리스 안에 숫자), 'ball'(장식 볼 안에 숫자), 'plain'(초록 동그라미에 숫자) 중 하나
   */
  cluster: { radius: 64, maxZoom: 15, style: 'wreath' as ClusterStyle },
  /** 끝난 행사: 큰 핀은 흐리게 두고 "종료" 표시('dim'), 작은 핀은 숨김('hide'). 둘 다 'dim' | 'hide' */
  endedBig: 'dim' as 'dim' | 'hide',
  endedSmall: 'hide' as 'dim' | 'hide',
};

/** 미리 보기용: 주소에 ?today=2026-12-26 을 붙이면 그 날짜의 지도를 볼 수 있다 */
const todayParam = query.get('today');
export const TODAY = todayParam && /^\d{4}-\d{2}-\d{2}$/.test(todayParam) ? todayParam : todayInSeoul();

const all: MapPlace[] = (data.places as Place[]).map((p) => ({ ...p, status: statusOf(p, TODAY) }));
const shown = (p: MapPlace) => p.status !== 'ended' || (p.featured ? PINS.endedBig : PINS.endedSmall) === 'dim';
const regionRank = (p: Place) => {
  const i = REGIONS.indexOf(p.region);
  return i < 0 ? REGIONS.length : i;
};

/** 큰 핀: 권역 순서, 같은 권역 안에서는 파일에 적은 순서. 끝난 행사는 맨 뒤 */
export const featuredPlaces = all
  .filter((p) => p.featured && shown(p))
  .map((p, i) => ({ p, i }))
  .sort(
    (a, b) =>
      Number(a.p.status === 'ended') - Number(b.p.status === 'ended') || regionRank(a.p) - regionRank(b.p) || a.i - b.i,
  )
  .map(({ p }) => p);
/** 선물 상자 목록: tier 가 'top10' 인 큰 핀. 단계를 적지 않은 데이터라면 큰 핀 전부 */
export const panelPlaces = featuredPlaces.some((p) => p.tier === 'top10') ? featuredPlaces.filter((p) => p.tier === 'top10') : featuredPlaces;
/** 작은 핀 */
export const smallPlaces = all.filter((p) => !p.featured && shown(p));
/** 지도에 보이는 전체 장소 수 */
export const PLACE_COUNT = featuredPlaces.length + smallPlaces.length;

/** 첫 화면·전국 보기에서 한눈에 담는 범위: 대한민국 전체(백령도·마라도·독도 포함) */
export const HOME_BOUNDS = { south: 33.05, west: 124.55, north: 38.7, east: 131.95 };
/**
 * 전체 보기에서 루돌프 썰매가 도는 길 (위도, 경도). 경유지를 부드러운 곡선으로 이어 한 바퀴 돈다.
 * 한반도 둘레의 바다와 주변 땅(산둥반도, 쓰시마) 위를 시계 방향으로 돌고,
 * 북쪽 구간은 화면 위로 잠깐 빠져나갔다 돌아온다.
 */
export const SLEIGH_ROUTE: [number, number][] = [
  [38.3, 123.7], // 서해 북쪽
  [37.25, 122.6], // 산둥반도 끝
  [35.9, 124.2], // 서해
  [34.5, 124.9],
  [33.35, 125.7], // 제주 서쪽 바다
  [32.95, 127.0], // 제주 남쪽 바다
  [33.55, 128.5], // 남해
  [34.35, 129.55], // 대한해협·쓰시마
  [35.6, 130.35], // 동해 남쪽
  [37.0, 130.3], // 울릉도 앞
  [38.55, 130.2],
  [39.7, 129.0], // 동해 북쪽 (화면 위로)
  [40.3, 127.0],
  [39.7, 124.6], // 서한만
];
/** 지도를 움직일 수 있는 범위: 한반도와 그 주변(중국 동부 해안, 일본 규슈·혼슈 서쪽 일부) */
export const MAP_BOUNDS = { south: 31.5, west: 121.5, north: 40.5, east: 134 };
export const SPOT_ZOOM = 15.5;
