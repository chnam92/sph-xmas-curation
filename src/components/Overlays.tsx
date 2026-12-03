import { useEffect, useRef } from 'react';
import { CONTACT_URL } from '../config';

export function Intro({ count, leaving, onStart }: { count: number; leaving: boolean; onStart: () => void }) {
  return (
    <div className={`intro${leaving ? ' is-leaving' : ''}`} role="dialog" aria-modal="true" aria-labelledby="intro-title">
      <div className="intro__inner">
        <p className="intro__brand">SPH × Google Maps Platform</p>
        <h2 id="intro-title" className="intro__title">
          구글 지도로 보는
          <br />
          크리스마스 가볼 만한 곳
        </h2>
        <p className="intro__lead">
          SPH가 직접 고른 명소 {count}곳과, 연말 분위기가 흐르는 장소들을 한 장의 지도에 담았습니다.
        </p>
        <ul className="intro__guide">
          <li>큰 장식 마커를 누르면 큐레이션 이야기가 열려요</li>
          <li>작은 눈꽃과 전구에 마우스를 올리면 불이 켜져요</li>
          <li>아래 선물 상자를 열어 장소를 고르면 지도가 그곳으로 날아가요</li>
        </ul>
        <button type="button" className="btn btn--primary btn--lg" onClick={onStart} autoFocus>
          지도 둘러보기
        </button>
      </div>
    </div>
  );
}

export function CtaModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="cta-modal"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="cta-title"
    >
      <div className="cta-modal__inner">
        <h2 id="cta-title">이런 지도, 우리 브랜드에도 만들 수 있어요</h2>
        <p>
          지금 보고 계신 지도는 Google Maps Platform으로 만들었습니다. 브랜드 컬러를 입힌 배경 지도, 움직이는 커스텀
          마커, 매장·이벤트 큐레이션까지 SPH가 함께 설계합니다.
        </p>
        <ul>
          <li>
            <b>Cloud-Based Map Styling</b> 코드 배포 없이 콘솔에서 지도 분위기를 바꿉니다
          </li>
          <li>
            <b>Advanced Markers</b> HTML과 CSS로 만든 살아 있는 마커를 올립니다
          </li>
          <li>
            <b>Marker Clustering</b> 장소가 많아도 지도가 복잡해지지 않습니다
          </li>
        </ul>
        <div className="cta-modal__actions">
          <a className="btn btn--primary" href={CONTACT_URL} target="_blank" rel="noreferrer">
            도입 문의하기
          </a>
          <button type="button" className="btn" onClick={onClose}>
            닫기
          </button>
        </div>
      </div>
    </dialog>
  );
}
