/** 장소의 종류. 핀 그림은 이 값에서 정해진다 (src/lib/pinRules.ts) */
export type Category = 'restaurant' | 'cafe' | 'spot';
/** 볼거리 안에서만 쓰는 세부 종류 */
export type SubKind = 'market' | 'department' | 'festival' | 'rink';
export type Region = '서울' | '경기·인천' | '강원' | '충청' | '전라' | '대구·경북' | '부산·울산·경남' | '제주';

/** 큰 핀 그림 */
export type BigArt = 'santa' | 'reindeer' | 'tree' | 'market';
/** 작은 핀 아이콘 */
export type SmallIcon = 'bulb' | 'snow' | 'star';
/** 작은 핀 묶음의 모양: 리스, 장식 볼, 숫자만 든 동그라미 */
export type ClusterStyle = 'wreath' | 'ball' | 'plain';

/** src/data/places.json 의 한 줄 */
export interface Place {
  id: string;
  name: string;
  category: Category;
  sub?: SubKind | '';
  region: Region;
  /** true 면 큰 핀(누르면 이야기), false 면 작은 핀(누르면 구글 장소 카드) */
  featured: boolean;
  /**
   * 큰 핀의 단계 (선택). 'top10' 은 전국 화면부터 보이고 선물 상자 목록에 나온다.
   * 'big' 은 조금 확대해야 큰 핀으로 바뀐다(그 전에는 작은 핀). 작은 핀은 'small'
   */
  tier?: 'top10' | 'big' | 'small' | '';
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
  /**
   * 작은 핀의 장소 카드에서 이름을 보여 주는 방식 (선택).
   * 비워 두면 구글 장소 이름만 사진 옆에 나온다. 핀 이름이 구글 장소 이름과 다를 때 쓴다:
   * - 'both': 우리 이름을 제목으로 위에 두고, 사진 옆에는 구글 장소 이름(행사가 열리는 곳)을 둔다
   * - 'ours': 우리 이름만 보여 준다 (구글 장소 이름이 엉뚱하게 나오는 곳)
   */
  nameOnCard?: 'both' | 'ours' | '';
}

export type PlaceStatus = 'upcoming' | 'open' | 'ended';

/** 오늘 날짜로 기간 상태를 계산해 붙인 장소 */
export interface MapPlace extends Place {
  status: PlaceStatus;
}
