import { useEffect, useRef, type CSSProperties } from 'react';
import { PANEL_LABEL } from '../config';
import { bigArt, kindLabel } from '../lib/pinRules';
import type { Category, MapPlace } from '../types';
import { MarkerIcon } from './MarkerIcons';

interface Props {
  /** 큰 핀 전체 (권역 순서) */
  places: MapPlace[];
  /** 종류 버튼으로 골라 보는 중이면 그 종류. 다른 종류의 카드는 흐리게 둔다 */
  filter: Category | null;
  open: boolean;
  activeId: string | null;
  onToggle: () => void;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  /** 인트로가 떠 있는 동안에는 포커스가 들어오지 않게 한다 */
  inert?: boolean;
}

/** 추천 리스트. 화면 아래에 놓인 선물 상자: 뚜껑을 누르면 열리면서 장소 카드가 나온다 */
export function GiftBox({ places, filter, open, activeId, onToggle, onSelect, onHover, inert }: Props) {
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (!activeId || !open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-id="${activeId}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [activeId, open]);

  return (
    <nav className={`giftbox${open ? ' is-open' : ''}`} aria-label="추천 크리스마스 명소" inert={inert}>
      <div className="giftbox__box">
        <button
          type="button"
          className="giftbox__lid"
          aria-expanded={open}
          aria-controls="top10-list"
          onClick={onToggle}
        >
          <span className="giftbox__label">{PANEL_LABEL.replace('{n}', String(places.length))}</span>
          <svg className="giftbox__bow" viewBox="0 0 84 44" aria-hidden="true">
            <path d="M42 30 C30 4 6 0 5 14 C4 28 26 34 42 30Z" fill="#ffc857" stroke="#c98f1d" strokeWidth="2" />
            <path d="M42 30 C54 4 78 0 79 14 C80 28 58 34 42 30Z" fill="#ffc857" stroke="#c98f1d" strokeWidth="2" />
            <path d="M38 32 L28 43 M46 32 L56 43" fill="none" stroke="#e0a630" strokeWidth="5" strokeLinecap="round" />
            <rect x="35" y="22" width="14" height="14" rx="5" fill="#ffd77f" stroke="#c98f1d" strokeWidth="2" />
          </svg>
          <span className="giftbox__hint">
            {open ? '닫기' : '열어보기'}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 15l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </button>

        <span className="giftbox__sparks" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>

        <div className="giftbox__body" inert={!open}>
          <ol id="top10-list" className="giftbox__list" ref={listRef}>
            {places.map((p, i) => {
              const cls = [
                'spot',
                `spot--${p.category}`,
                p.id === activeId && 'is-active',
                p.status === 'ended' && 'is-ended',
                filter && p.category !== filter && 'is-dim',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <li key={p.id} className="spot-cell" data-id={p.id} style={{ '--i': i } as CSSProperties}>
                  <button
                    type="button"
                    className={cls}
                    aria-current={p.id === activeId ? 'true' : undefined}
                    onClick={() => onSelect(p.id)}
                    // 터치에서는 떠날 때 이벤트가 오지 않아 강조가 남으므로 마우스일 때만 반응한다
                    onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(p.id)}
                    onPointerLeave={(e) => e.pointerType === 'mouse' && onHover(null)}
                    onFocus={() => onHover(p.id)}
                    onBlur={() => onHover(null)}
                  >
                    <span className="spot__art" aria-hidden="true">
                      <MarkerIcon type={bigArt(p)} />
                    </span>
                    <span className="spot__text">
                      <span className="spot__cat">
                        {p.region}
                        {p.status === 'ended' && <em>종료</em>}
                      </span>
                      <strong className="spot__name">{p.name}</strong>
                      <span className="spot__copy">{p.title || kindLabel(p)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </nav>
  );
}
