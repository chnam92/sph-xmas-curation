# 프로젝트 기획서 및 개발 명세서 (PRD)

## 1. 프로젝트 개요 (Overview)
* **프로젝트명 (가칭):** 구글 지도로 보는 크리스마스 가볼 만한 곳 (`sph-xmas-curation`)
* **목적:** 크리스마스 시즌 맞이 장소 큐레이션 제공 및 Google Maps Platform(Cloud-Based Map Styling, Advanced Markers 등)의 시각적·기술적 강점을 보여주는 인터랙티브 마케팅 쇼케이스
* **핵심 컨셉:** 크리스마스 테마의 커스텀 지도 위에서 동적인 마커와 인터랙션을 통해 연말 명소를 탐색하는 웹 애플리케이션
* **타겟 디바이스:** PC 및 모바일 웹 (반응형 UI 필수 - 마케팅 링크 공유 시 모바일 유입 비중 고려)

---

## 2. 지도 및 마커 명세 (Map & Marker Specs)

핵심이 되는 Google Maps API 활용 파트입니다. 동적 마커 구현을 위해 최신 `AdvancedMarkerElement` 사용을 권장합니다.

| 구분 | 상세 기능 및 연출 요구사항 | 기술 포인트 (Google Maps API) |
| :--- | :--- | :--- |
| **배경 지도** | • 크리스마스 무드 컬러셋 적용 (예: 딥그린/네이비 야경 톤 또는 스노우 화이트 톤)<br>• 불필요한 기본 POI(일반 상점 등) 숨김 처리로 마커 집중도 향상 | • **Cloud-Based Map Styling** (`mapId` 연동)<br>• 콘솔에서 스타일 수정 시 코드 재배포 없이 즉시 반영 |
| **메인 마커**<br>(큐레이션 10곳) | • 일반 마커보다 크고 눈에 띄는 스페셜 크리스마스 오브제 디자인 (트리, 오너먼트, 선물상자 등)<br>• **기본 상태:** 은은하게 빛나거나 살랑거리는 유휴 애니메이션(Idle Animation)<br>• **Hover 시:** 크기 확대(Scale-up), 반짝임 효과 및 장소명 툴팁 노출<br>• **Click 시:** 해당 좌표로 지도 부드럽게 이동(`panTo` + 줌인) 및 상세 패널 오픈 | • **Advanced Markers** (HTML/CSS 및 SVG 커스텀 렌더링)<br>• CSS Keyframes / Framer Motion / Lottie 활용 |
| **서브 마커**<br>(일반 명소 다수) | • 배경 분위기를 풍성하게 채워주는 작은 크리스마스 아이콘 (눈꽃, 작은 전구, 별 등)<br>• **Hover 시:** 가벼운 바운스(Bounce) 또는 불 켜짐 효과 + 장소명/한줄 태그 정도의 미니 툴팁<br>• **줌 아웃 시:** 지도가 지저분해 보이지 않도록 마커 클러스터링(군집화) 또는 자연스러운 축소 처리 | • **Advanced Markers**<br>• (장소 수가 많을 경우) `@googlemaps/markerclusterer` 커스텀 스타일링 적용 |

---

## 3. 데이터 구조 설계 (Data Architecture)

추후 큐레이션 원고를 쉽게 입력하고 수정할 수 있도록, 코드와 데이터를 분리하여 **정적 JSON 파일(또는 간단한 Headless CMS/구글 시트 연동)** 형태로 관리하는 구조입니다.

### 메인 큐레이션 데이터 (`curatedPlaces` - 약 10개)
```json
{
  "id": "spot-01",
  "type": "curated",
  "name": "장소명",
  "lat": 37.5665,
  "lng": 126.9780,
  "category": "대형 트리",
  "markerIconType": "tree",
  "thumbnail": "/images/spot-01-thumb.jpg",
  "images": ["/images/spot-01-1.jpg", "/images/spot-01-2.jpg"],
  "title": "큐레이션 한 줄 카피 (마케팅용 매력적인 제목)",
  "description": "직접 작성할 상세 큐레이션 본문 텍스트",
  "info": {
    "address": "상세 주소",
    "period": "운영 기간",
    "lightingHours": "점등 시간",
    "fee": "입장료 정보"
  }
}
```

### 일반 스팟 데이터 (`ambientPlaces` - 다수)
```json
{
  "id": "ambient-01",
  "type": "ambient",
  "name": "장소명",
  "lat": 37.5665,
  "lng": 126.9780,
  "shortTag": "간단한 카테고리 또는 한 줄 설명"
}
```

---

## 4. 주요 UI 및 인터랙션 요구사항 (UI/UX & Interactions)

마케팅 자료로서 체류 시간을 늘리고 바이럴을 유도하기 위한 인터랙티브 요소들입니다.

1. **인트로 및 시즌 이펙트**
   * 첫 진입 시 화면 전체에 은은하게 **눈 내리는 효과(Snowfall Canvas/CSS)** 적용 (사용자 편의를 위해 On/Off 토글 제공 가능)
   * 타이틀 배너 및 간단한 사용 유도 가이드 표시 후 지도로 자연스럽게 진입
2. **큐레이션 탐색 UI (Quick Navigation)**
   * 지도만 띄워두면 사용자가 10곳의 메인 큐레이션을 놓칠 수 있으므로, 화면 하단 **카드 캐러셀(슬라이더)** 또는 좌측 **사이드 드로어**에 'SPH 추천 TOP 10' 리스트 상시 노출
   * 리스트에서 카드를 넘기거나 클릭하면 지도가 해당 위치로 비행하듯 이동(`panTo` + `zoom`)하며 마커가 활성화됨
3. **큐레이션 상세 뷰 (Detail Drawer / Modal)**
   * 메인 마커 클릭 시 우측 슬라이드 패널(모바일은 바텀 시트) 오픈
   * 사진, 직접 작성한 큐레이션 텍스트, 위치 정보 표시 및 **[길찾기(구글 지도 앱 연결)]**, **[장소 링크 공유하기]** 버튼 제공
4. **마케팅 요소 (CTA & Branding)**
   * 화면 모서리에 깔끔한 브랜드 로고(예: SPH x Google Maps Platform) 워터마크 배치
   * *"이런 커스텀 지도를 우리 브랜드에도 도입하고 싶다면?"* 과 같은 자연스러운 문의 유도 플로팅 버튼(CTA) 또는 안내 모달 포함
   * 카카오톡/SNS 공유 시 매력적으로 보이도록 **Open Graph(OG) 이미지 및 메타태그** 세팅

---

## 5. 개발 진행을 위한 체크리스트 (Action Items)

- [ ] **프론트엔드 스택 선정:** (예: Next.js 또는 React + Vite / 지도 라이브러리는 `@vis.gl/react-google-maps` 권장)
- [ ] **구글 클라우드 콘솔 세팅:** Maps JavaScript API 활성화, 크리스마스 스타일용 `Map ID` 발급
- [ ] **디자인 에셋 목록화:** 메인 마커 SVG 3~4종, 서브 마커 SVG 1~2종, 클러스터 아이콘, OG 썸네일
- [ ] **데이터 입력 방식 확정:** 코드 내 `places.json`으로 직접 넣을지, 마케터/기획자가 실시간으로 수정할 수 있게 **Google Sheets API**를 간이 DB처럼 연결할지 결정
