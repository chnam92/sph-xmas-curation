import type { BigArt, Category, MapPlace, Place, PlaceStatus, Region, SmallIcon, SubKind } from '../types';

/**
 * 핀 규칙. 종류 하나에 큰 핀 그림과 작은 핀 아이콘이 하나씩 묶인다.
 * 그림을 바꾸거나 이름을 고치려면 여기만 고치면 된다.
 */
export const CATEGORIES: Record<Category, { label: string; big: BigArt; small: SmallIcon }> = {
  restaurant: { label: '식당', big: 'santa', small: 'bulb' },
  cafe: { label: '카페', big: 'reindeer', small: 'snow' },
  spot: { label: '볼거리', big: 'tree', small: 'star' },
};

/** 종류 버튼과 범례에 나오는 순서 */
export const CATEGORY_ORDER: Category[] = ['restaurant', 'cafe', 'spot'];

/** 세부 종류. big 이 있으면 큰 핀일 때 종류 그림 대신 이 그림을 쓴다 */
export const SUBS: Record<SubKind, { label: string; big?: BigArt }> = {
  market: { label: '크리스마스 마켓', big: 'market' },
  department: { label: '백화점·쇼핑몰' },
  festival: { label: '축제·테마파크' },
  rink: { label: '스케이트장·공원' },
};

/** 권역. 선물 상자 목록도 이 순서(북에서 남)로 나온다 */
export const REGIONS: Region[] = ['서울', '경기·인천', '강원', '충청', '전라', '대구·경북', '부산·울산·경남', '제주'];

const subOf = (p: Place) => (p.sub ? SUBS[p.sub] : undefined);

export const bigArt = (p: Place): BigArt => subOf(p)?.big ?? CATEGORIES[p.category].big;
export const smallIcon = (p: Place): SmallIcon => CATEGORIES[p.category].small;
/** 말풍선과 카드에 쓰는 종류 이름. 세부 종류가 있으면 그 이름 */
export const kindLabel = (p: Place) => subOf(p)?.label ?? CATEGORIES[p.category].label;

// ───── 기간 ─────

/** 한국 시간 기준 오늘 (YYYY-MM-DD). 방문자의 시간대와 무관하게 같은 날 바뀐다 */
export const todayInSeoul = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());

/** 끝나는 날까지는 열린 것으로 보고, 그다음 날부터 끝난 것으로 본다 */
export const statusOf = (p: Place, today: string): PlaceStatus =>
  p.end && today > p.end ? 'ended' : p.start && today < p.start ? 'upcoming' : 'open';

const monthDay = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number);
  return `${m}월 ${d}일`;
};

/** "11월 19일 ~ 1월 3일". 한쪽만 있으면 "부터" / "까지" */
export const periodText = (p: Place) =>
  p.start && p.end
    ? p.start === p.end
      ? `${monthDay(p.start)} 하루`
      : `${monthDay(p.start)} ~ ${monthDay(p.end)}`
    : p.start
      ? `${monthDay(p.start)}부터`
      : p.end
        ? `${monthDay(p.end)}까지`
        : '';

/** 핀 옆 딱지에 쓰는 짧은 문구 */
export const statusBadge = (p: MapPlace) => {
  if (p.status === 'ended') return '종료';
  if (p.status === 'upcoming' && p.start) {
    const [, m, d] = p.start.split('-').map(Number);
    return `${m}.${d}부터`;
  }
  return '';
};

/** 말풍선, 카드, 패널에 쓰는 문구 */
export const statusText = (p: MapPlace) =>
  p.status === 'ended' && p.end
    ? `${monthDay(p.end)}에 끝났어요`
    : p.status === 'upcoming' && p.start
      ? `${monthDay(p.start)}부터 열려요`
      : '';
