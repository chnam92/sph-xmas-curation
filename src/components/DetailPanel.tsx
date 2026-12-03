import { useEffect, useRef } from 'react';
import type { CuratedPlace } from '../types';
import { isModalOpen } from '../lib/viewport';
import { MarkerIcon } from './MarkerIcons';

interface Props {
  place: CuratedPlace | null;
  open: boolean;
  onClose: () => void;
  onShare: (place: CuratedPlace) => void;
}

const INFO_LABELS: [keyof CuratedPlace['info'], string][] = [
  ['address', '주소'],
  ['period', '운영 기간'],
  ['lightingHours', '점등 시간'],
  ['fee', '입장료'],
];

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

  const images = place ? [...(place.images ?? [])] : [];
  if (place && images.length === 0 && place.thumbnail) images.push(place.thumbnail);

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
            <div className="detail__art" aria-hidden="true">
              <MarkerIcon type={place.markerIconType} />
            </div>
          )}

          <div className="detail__body">
            <p className="detail__cat">{place.category}</p>
            <h2 className="detail__name">{place.name}</h2>
            <p className="detail__copy">{place.title}</p>
            <div className="detail__desc">
              {place.description.split('\n').filter(Boolean).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            <dl className="detail__info">
              {INFO_LABELS.filter(([k]) => place.info[k]).map(([k, label]) => (
                <div key={k}>
                  <dt>{label}</dt>
                  <dd>{place.info[k]}</dd>
                </div>
              ))}
            </dl>

            <div className="detail__actions">
              <a
                className="btn btn--primary"
                href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}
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
