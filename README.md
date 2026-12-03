# 구글 지도로 보는 크리스마스 가볼 만한 곳

SPH가 고른 크리스마스 명소를 Google Maps Platform 위에 올린 마케팅용 쇼케이스입니다.
Cloud 기반 지도 스타일, 움직이는 Advanced Marker, Places UI Kit 장소 카드를 한 화면에서 보여줍니다.

- 배포 주소: https://gmp-test-project-277107.web.app

## 실행

Node.js와 pnpm이 필요합니다.

```bash
pnpm install
pnpm dev        # http://localhost:5173
```

프로젝트 루트에 `.env` 파일을 만들고 아래 값을 넣습니다. 이 파일은 저장소에 올라가지 않습니다.

| 변수 | 필수 | 설명 |
|---|---|---|
| `VITE_GOOGLE_MAPS_API_KEY` | 예 | Maps JavaScript API와 Places API (New)가 켜진 키. 웹사이트 제한에 개발·배포 도메인을 등록합니다 |
| `VITE_GOOGLE_MAP_ID` | 예 | Cloud 기반 스타일이 연결된 지도 ID. 없으면 Google 데모 지도로 표시됩니다 |
| `VITE_MAP_COLOR_SCHEME` | 아니요 | `LIGHT`(기본) 또는 `DARK` |

## 내용 고치기

장소 데이터는 [src/data/places.json](src/data/places.json) 한 파일에 있습니다.

- `curatedPlaces`: 큐레이션 장소. 마커, 선물 상자 카드, 상세 패널에 쓰입니다.
- `ambientPlaces`: 마커만 찍히는 일반 장소. 누르면 Places UI Kit 카드가 뜹니다. `placeId`가 있으면 장소 검색을 건너뜁니다.

고친 뒤에는 `pnpm validate`로 검사합니다. 필수 값 누락, 좌표 범위, 마커 그림 이름(`tree`, `gift`, `santa`, `snowman`, `reindeer`, `market`), id 중복은 오류로 빌드를 멈추고, 샘플 원고가 남은 곳은 경고로 알려줍니다. `pnpm build`에도 같은 검사가 포함돼 있습니다.

지도 색은 코드가 아니라 Google Cloud 콘솔의 지도 스타일에서 정합니다. 현재 적용한 스타일의 사본이 [map-style/](map-style/)에 있고, 고치면 콘솔에서 다시 가져와 게시해야 반영됩니다.

## 배포

`main` 브랜치에 푸시하면 GitHub Actions([deploy.yml](.github/workflows/deploy.yml))가 데이터 검증, 빌드, Firebase Hosting(`gmp-test-project-277107`) 배포를 차례로 실행합니다. 인증은 키 파일 없이 Workload Identity Federation을 쓰며, 이 저장소의 `main` 브랜치에서 온 실행만 허용됩니다.

저장소에 등록해 둔 값은 다음과 같습니다.

| 이름 | 종류 | 내용 |
|---|---|---|
| `VITE_GOOGLE_MAPS_API_KEY` | Secret | 지도 API 키 |
| `VITE_GOOGLE_MAP_ID` | Variable | 지도 ID |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | Variable | WIF 공급자 이름 |
| `GCP_SERVICE_ACCOUNT` | Variable | 배포용 서비스 계정 |

로컬에서 직접 배포할 수도 있습니다. 이때는 로컬 `.env` 값이 결과물에 들어갑니다.

```bash
pnpm build
firebase deploy --only hosting:gmp-test-project-277107
```

## 구조

```
src/
  App.tsx                 화면 상태(선택된 장소, 패널, 선물 상자)와 상단 바
  config.ts               환경 변수, 첫 화면 위치, 문의 주소
  data/places.json        장소 데이터
  components/
    XmasMap.tsx           지도, 큐레이션 마커, 일반 장소 마커와 장소 카드
    GiftBox.tsx           하단 선물 상자(추천 목록)
    DetailPanel.tsx       큐레이션 상세 패널
    Overlays.tsx          인트로, 도입 문의 모달
    Snowfall.tsx          눈 효과
  lib/
    flyTo.ts              지도 이동 애니메이션
    viewport.ts           화면 크기·패널 크기 계산
scripts/validate-places.mjs   장소 데이터 검사
```

## 라이선스

[MIT](LICENSE)
