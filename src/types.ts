export type MarkerIconType = 'tree' | 'gift' | 'santa' | 'snowman' | 'reindeer' | 'market';

export interface CuratedPlace {
  id: string;
  type: 'curated';
  name: string;
  lat: number;
  lng: number;
  category: string;
  markerIconType: MarkerIconType;
  thumbnail?: string;
  images?: string[];
  title: string;
  description: string;
  info: {
    address?: string;
    period?: string;
    lightingHours?: string;
    fee?: string;
  };
}

export interface AmbientPlace {
  id: string;
  type: 'ambient';
  name: string;
  lat: number;
  lng: number;
  shortTag?: string;
  /** Google Place ID. 넣어 두면 클릭 시 ID 조회를 건너뛴다 */
  placeId?: string;
}
