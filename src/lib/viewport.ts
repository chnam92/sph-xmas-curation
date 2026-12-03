/** CSS 의 모바일 분기(max-width: 760px)와 같은 기준 */
export const isMobile = () => window.matchMedia('(max-width: 760px)').matches;

/** 문의 모달처럼 화면을 덮는 <dialog> 가 열려 있는지. 열려 있으면 뒤쪽 패널은 Esc 에 반응하지 않는다 */
export const isModalOpen = () => document.querySelector('dialog[open]') !== null;
