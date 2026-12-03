import data from './data/places.json';
import type { AmbientPlace, CuratedPlace } from './types';

export const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';
export const CUSTOM_MAP_ID = import.meta.env.VITE_GOOGLE_MAP_ID ?? '';
// Advanced Markers 는 Map ID 가 필수라서, 미설정 시 Google 데모 ID 로 대체한다. UI 가 밝은 테마라 지도도 기본은 밝게.
export const MAP_ID = CUSTOM_MAP_ID || 'DEMO_MAP_ID';
export const COLOR_SCHEME: 'LIGHT' | 'DARK' =
  CUSTOM_MAP_ID && import.meta.env.VITE_MAP_COLOR_SCHEME === 'DARK' ? 'DARK' : 'LIGHT';
/** 도입 문의: SPH 홈페이지의 문의 페이지로 보낸다 */
export const CONTACT_URL = 'https://sphinfo.com/contact';

export const curatedPlaces = data.curatedPlaces as CuratedPlace[];
export const ambientPlaces = data.ambientPlaces as AmbientPlace[];

/** 첫 화면·전체 보기에서 한눈에 담는 범위: 대한민국 전체(백령도·마라도·독도 포함) */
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
