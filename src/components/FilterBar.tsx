import { CATEGORIES, CATEGORY_ORDER } from '../lib/pinRules';
import type { Category } from '../types';
import { MarkerIcon, SmallIconBadge } from './MarkerIcons';

interface Props {
  /** 골라 보는 종류. null 이면 전체 */
  value: Category | null;
  onChange: (next: Category | null) => void;
}

/**
 * 종류 버튼. 누르면 그 종류만 보이고, 다시 누르면 전체로 돌아간다.
 * 버튼마다 큰 핀 그림과 작은 핀 아이콘을 같이 그려서 범례 역할도 한다.
 */
export function FilterBar({ value, onChange }: Props) {
  return (
    <div className={`filters${value ? ' has-pick' : ''}`} role="group" aria-label="종류별로 골라 보기">
      {CATEGORY_ORDER.map((c) => {
        const { label, big, small } = CATEGORIES[c];
        return (
          <button
            key={c}
            type="button"
            className="chip chip--kind"
            aria-pressed={value === c}
            onClick={() => onChange(value === c ? null : c)}
          >
            <span className="chip__art" aria-hidden="true">
              <MarkerIcon type={big} />
            </span>
            <SmallIconBadge icon={small} />
            {label}
          </button>
        );
      })}
    </div>
  );
}
