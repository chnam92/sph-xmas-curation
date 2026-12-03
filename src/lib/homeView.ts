import { HOME_BOUNDS } from '../config';
import { isMobile } from './viewport';

// 웹 메르카토르 좌표 (0~1)
const toX = (lng: number) => (lng + 180) / 360;
const toY = (lat: number) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
const toLat = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

/** 상단 바와 닫힌 선물 상자 뚜껑이 가리는 만큼 비워 두는 여백(px) */
const homePadding = () =>
  isMobile() ? { top: 104, right: 12, bottom: 64, left: 12 } : { top: 72, right: 40, bottom: 76, left: 40 };

/**
 * HOME_BOUNDS 가 지도 영역(width × height) 안에 꼭 맞게 들어오는 중심과 줌.
 * offset: 패널이 가리는 크기의 절반(px). x 는 오른쪽 상세 패널, y 는 열린 선물 상자.
 */
export function homeCamera(width: number, height: number, offset = { x: 0, y: 0 }) {
  const p = homePadding();
  const pad = { ...p, right: p.right + offset.x * 2, bottom: Math.max(p.bottom, offset.y * 2 + 12) };
  const x0 = toX(HOME_BOUNDS.west);
  const x1 = toX(HOME_BOUNDS.east);
  const y0 = toY(HOME_BOUNDS.north);
  const y1 = toY(HOME_BOUNDS.south);
  const w = Math.max(120, width - pad.left - pad.right);
  const h = Math.max(120, height - pad.top - pad.bottom);
  const scale = Math.min(w / (x1 - x0), h / (y1 - y0)); // 세계 전체의 픽셀 크기
  const cx = (x0 + x1) / 2 + (pad.right - pad.left) / 2 / scale;
  const cy = (y0 + y1) / 2 + (pad.bottom - pad.top) / 2 / scale;
  return { center: { lat: toLat(cy), lng: cx * 360 - 180 }, zoom: Math.log2(scale / 256) };
}

/** 처음 그릴 때 쓰는 값. 지도가 아직 없으므로 창 크기로 계산한다 */
export const initialHomeCamera = () => homeCamera(window.innerWidth, window.innerHeight);
