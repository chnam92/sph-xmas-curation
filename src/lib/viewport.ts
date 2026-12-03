/** CSS 의 모바일 분기(max-width: 760px)와 같은 기준 */
export const isMobile = () => window.matchMedia('(max-width: 760px)').matches;

/** 문의 모달처럼 화면을 덮는 <dialog> 가 열려 있는지. 열려 있으면 뒤쪽 패널은 Esc 에 반응하지 않는다 */
export const isModalOpen = () => document.querySelector('dialog[open]') !== null;

/** 화면에 그려진 실제 크기를 읽는다. 아직 그려지기 전에는 기본값 */
export const measure = (selector: string, side: 'offsetWidth' | 'offsetHeight', fallback: number) =>
  document.querySelector<HTMLElement>(selector)?.[side] || fallback;

/**
 * 데스크톱에서 오른쪽 상세 패널이 가리는 만큼 지도 중심을 왼쪽으로 옮길 거리(px).
 * 패널 너비 + 오른쪽 여백 12px 의 절반.
 */
export const detailShiftX = () => Math.round((measure('.detail', 'offsetWidth', 400) + 12) / 2);
