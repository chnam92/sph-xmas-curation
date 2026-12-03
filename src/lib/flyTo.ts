let raf = 0;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const degPerPx = (zoom: number) => 360 / (256 * Math.pow(2, zoom));

export function cancelFly() {
  cancelAnimationFrame(raf);
}

/**
 * 목적지까지 살짝 떠올랐다가 내려앉는 카메라 이동.
 * offsetPx: 패널에 가려지는 만큼 마커를 화면 중심에서 비켜 놓기 위한 값
 * (x: 오른쪽 패널 너비의 절반, y: 하단 시트 높이의 절반)
 */
export function flyTo(
  map: google.maps.Map,
  target: google.maps.LatLngLiteral,
  zoom: number,
  offsetPx = { x: 0, y: 0 },
) {
  cancelFly();
  const d = degPerPx(zoom);
  const dest = {
    lat: target.lat - offsetPx.y * d * Math.cos((target.lat * Math.PI) / 180),
    lng: target.lng + offsetPx.x * d,
  };
  const c = map.getCenter();
  const z0 = map.getZoom();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!c || z0 == null || reduced) {
    map.moveCamera({ center: dest, zoom });
    return;
  }
  const from = { lat: c.lat(), lng: c.lng() };
  const zMin = Math.min(z0, zoom);
  const distPx = Math.hypot(dest.lng - from.lng, dest.lat - from.lat) / degPerPx(zMin);
  const dip = Math.max(0, Math.min(4, Math.log2(distPx / 500)));
  const duration = 900 + dip * 320;
  const start = performance.now();

  const step = (now: number) => {
    const raw = Math.min(1, (now - start) / duration);
    const t = ease(raw);
    map.moveCamera({
      center: {
        lat: from.lat + (dest.lat - from.lat) * t,
        lng: from.lng + (dest.lng - from.lng) * t,
      },
      zoom: z0 + (zoom - z0) * t - dip * Math.sin(Math.PI * raw),
    });
    if (raw < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
