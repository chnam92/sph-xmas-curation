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

export const HOME_VIEW = { center: { lat: 37.545, lng: 127.02 }, zoom: 11.4, zoomMobile: 10.4 };
/** 지도를 움직일 수 있는 범위: 한반도와 그 주변(중국 동부 해안, 일본 규슈·혼슈 서쪽 일부) */
export const MAP_BOUNDS = { south: 31.5, west: 121.5, north: 40.5, east: 134 };
export const SPOT_ZOOM = 15.5;
