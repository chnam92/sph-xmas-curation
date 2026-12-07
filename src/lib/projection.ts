// 웹 메르카토르 좌표. 0~1 로 정규화한 값과, 줌에 따른 픽셀 값 두 가지를 쓴다.

export const toX = (lng: number) => (lng + 180) / 360;
export const toY = (lat: number) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
export const toLat = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
export const toLng = (x: number) => x * 360 - 180;

/** 세계 전체의 한 변 길이(px) */
export const worldSize = (zoom: number) => 256 * Math.pow(2, zoom);

export const toPx = (lat: number, lng: number, zoom: number) => {
  const size = worldSize(zoom);
  return { x: toX(lng) * size, y: toY(lat) * size };
};

export const fromPx = (x: number, y: number, zoom: number) => {
  const size = worldSize(zoom);
  return { lat: toLat(y / size), lng: toLng(x / size) };
};

/** 마커 배치는 줌을 0.25 단위로 끊어 계산한다 (이동 애니메이션 중 매 프레임 다시 그리지 않게) */
export const stepZoom = (zoom: number) => Math.round(zoom * 4) / 4;
