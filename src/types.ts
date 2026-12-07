/** 장소의 종류. 핀 그림은 이 값에서 정해진다 (src/lib/pinRules.ts) */
export type Category = 'restaurant' | 'cafe' | 'spot';
/** 볼거리 안에서만 쓰는 세부 종류 */
export type SubKind = 'market';
export type Region = '서울' | '경기·인천' | '강원' | '충청' | '전라' | '대구·경북' | '부산·울산·경남' | '제주';

/** 큰 핀 그림 */
export type BigArt = 'santa' | 'reindeer' | 'tree' | 'market';
/** 핀으로는 쓰지 않고 지도 장식으로만 쓰는 그림 */
export type DecorArt = 'snowman' | 'gift';
export type PinArt = BigArt | DecorArt;
/** 작은 핀 아이콘 */
export type SmallIcon = 'bulb' | 'snow' | 'star';

/** src/data/places.json 의 한 줄 */
export interface Place {
  id: string;
  name: string;
  category: Category;
  sub?: SubKind | '';
  region: Region;
  /** true 면 큰 핀(누르면 이야기), false 면 작은 핀(누르면 구글 장소 카드) */
  featured: boolean;
  /** Google Place ID. 비어 있으면 작은 핀을 누를 때 이름과 좌표로 한 번 찾는다 */
  placeId?: string;
  lat: number;
  lng: number;
  /** 기간이 정해진 행사만 적는다 (YYYY-MM-DD). 늘 있는 장소는 비워 둔다 */
  start?: string;
  end?: string;
  /** 큰 핀의 이야기. 줄바꿈(\n)으로 문단을 나눈다 */
  story?: string;
  /** 시간, 예약 여부 같은 짧은 메모 */
  note?: string;
  /** 큰 핀 패널의 한 줄 카피 (선택) */
  title?: string;
  /** 큰 핀 패널의 사진 주소 (선택) */
  images?: string[];
  /** 주소 (선택) */
  address?: string;
}

export type PlaceStatus = 'upcoming' | 'open' | 'ended';

/** 오늘 날짜로 기간 상태를 계산해 붙인 장소 */
export interface MapPlace extends Place {
  status: PlaceStatus;
}
