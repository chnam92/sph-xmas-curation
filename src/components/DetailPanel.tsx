import { useEffect, useRef } from 'react';
import { bigArt, kindLabel, periodText, statusText } from '../lib/pinRules';
import { isModalOpen } from '../lib/viewport';
import type { MapPlace } from '../types';
import { GoogleInfo } from './GoogleInfo';
import { MarkerIcon } from './MarkerIcons';

interface Props {
  place: MapPlace | null;
  open: boolean;
  onClose: () => void;
  onShare: (place: MapPlace) => void;
}

/** 큰 핀을 눌렀을 때 열리는 이야기 패널 */
export function DetailPanel({ place, open, onClose, onShare }: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !isModalOpen() && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open) ref.current?.scrollTo({ top: 0 });
  }, [open, place?.id]);

  // 열리면 패널로 포커스를 옮기고, 닫히면 열기 전에 있던 자리(마커·카드)로 돌려준다
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    return () => {
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, [open]);

  const images = place?.images ?? [];
  const status = place ? statusText(place) : '';
  // 값이 있는 줄만 보여 준다
  const info: [string, string][] = place
    ? ([
        ['주소', place.address ?? ''],
        ['기간', periodText(place)],
        ['안내', place.note ?? ''],
      ] as [string, string][]).filter(([, v]) => v)
    : [];

  return (
    <aside
      ref={ref}
      className={`detail${open ? ' is-open' : ''}`}
      tabIndex={-1}
      aria-hidden={!open}
      aria-label={place ? `${place.name} 상세 정보` : undefined}
      // 닫힌 상태에서는 포커스가 들어가지 않도록
      inert={!open}
    >
      {place && (
        <>
          <button type="button" className="detail__close" onClick={onClose} aria-label="상세 정보 닫기">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>

          {images.length > 0 ? (
            <div className="detail__photos">
              {images.map((src) => (
                <img key={src} src={src} alt={`${place.name} 사진`} loading="lazy" />
              ))}
            </div>
          ) : (
            <div className={`detail__art${place.status === 'ended' ? ' is-ended' : ''}`} aria-hidden="true">
              <MarkerIcon type={bigArt(place)} />
            </div>
          )}

          <div className="detail__body">
            <p className="detail__cat">
              {kindLabel(place)} · {place.region}
            </p>
            <h2 className="detail__name">{place.name}</h2>
            {status && <p className={`detail__status is-${place.status}`}>{status}</p>}
            {place.title && <p className="detail__copy">{place.title}</p>}
            {place.story && (
              <div className="detail__desc">
                {place.story.split('\n').filter(Boolean).map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            )}

            {/* 구글 장소 정보: 사진, 별점, 영업 여부. 패널이 열려 있을 때만 불러온다 */}
            {open && place.placeId && <GoogleInfo placeId={place.placeId} />}

            {info.length > 0 && (
              <dl className="detail__info">
                {info.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}

            <div className="detail__actions">
              <a
                className="btn btn--primary"
                href={
                  `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}` +
                  (place.placeId ? `&destination_place_id=${encodeURIComponent(place.placeId)}` : '')
                }
                target="_blank"
                rel="noreferrer"
              >
                길찾기
              </a>
              <button type="button" className="btn" onClick={() => onShare(place)}>
                링크 공유하기
              </button>
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
