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

장소 데이터는 [src/data/places.json](src/data/places.json) 한 파일에 있습니다. 핀의 크기와 모양, 눌렀을 때 열리는 내용이 모두 이 파일의 값으로 정해지므로, 장소를 바꿀 때 코드는 건드리지 않습니다.

```json
{
  "id": "lotte-town-market",
  "name": "롯데타운 크리스마스 마켓",
  "category": "spot",
  "sub": "market",
  "region": "서울",
  "featured": true,
  "placeId": "ChIJtV2-602lfDURr6H71QazC8M",
  "lat": 37.51298,
  "lng": 127.10479,
  "start": "2026-11-19",
  "end": "2027-01-03",
  "story": "큰 핀일 때만 쓰는 한두 문장",
  "note": "매일 11:30~22:00"
}
```

| 칸 | 필수 | 설명 |
|---|---|---|
| `id` | 예 | 영문 소문자, 숫자, 하이픈. 공유 주소(`?place=id`)에 들어갑니다 |
| `name` | 예 | 장소 이름 |
| `category` | 예 | `restaurant`(식당), `cafe`(카페), `spot`(볼거리) |
| `sub` | 아니요 | 볼거리의 세부 종류. `market`(마켓), `department`(백화점·쇼핑몰), `festival`(축제·테마파크), `rink`(스케이트장·공원) |
| `region` | 예 | `서울`, `경기·인천`, `강원`, `충청`, `전라`, `대구·경북`, `부산·울산·경남`, `제주` |
| `featured` | 예 | `true`면 큰 핀, `false`면 작은 핀 |
| `tier` | 아니요 | 큰 핀의 단계. `top10`은 전국 화면부터 보이고 선물 상자 목록에 나옵니다. `big`은 조금 확대하면 큰 핀으로 바뀌고 그 전에는 작은 핀입니다. 작은 핀은 `small` |
| `lat`, `lng` | 예 | 좌표 |
| `placeId` | 아니요 | Google Place ID. 비우면 작은 핀을 누를 때 이름으로 찾습니다 |
| `start`, `end` | 아니요 | 기간이 정해진 행사만 `YYYY-MM-DD`로 적습니다. 늘 있는 장소는 비웁니다 |
| `story` | 큰 핀 | 큰 핀을 눌렀을 때 열리는 이야기. `\n`으로 문단을 나눕니다 |
| `note` | 아니요 | 시간, 예약 여부 같은 짧은 메모 |
| `title`, `images`, `address` | 아니요 | 큰 핀 패널의 한 줄 카피, 사진 주소 목록, 주소 |
| `nameOnCard` | 아니요 | 작은 핀 카드의 이름 표시. 비우면 사진 옆에 구글 장소 이름만 나옵니다. 핀 이름이 구글 장소 이름과 다르면 `both`(우리 이름을 제목으로, 구글 이름은 사진 옆에) 또는 `ours`(우리 이름만)를 적습니다 |

핀 그림은 `category`와 `featured`에서 정해집니다.

| 종류 | 큰 핀 | 작은 핀 |
|---|---|---|
| 식당 | 산타 | 전구 |
| 카페 | 순록 | 눈꽃 |
| 볼거리 | 트리 (`sub`가 `market`이면 마켓 가게) | 별 |

큰 핀을 누르면 `story`가 담긴 패널이 열리고, 작은 핀을 누르면 Places UI Kit 장소 카드가 열립니다. 큰 핀은 선물 상자 목록에도 권역 순서로 나옵니다.

기간은 방문자가 지도를 여는 날짜(한국 시간)로 판단합니다. `end` 다음 날부터 큰 핀은 흐려지면서 "종료"가 붙고, 작은 핀은 사라집니다. `start` 전에는 "12.18부터" 같은 표시가 붙습니다. 다시 배포하지 않아도 날짜가 지나면 바뀝니다. 주소 끝에 `?today=2026-12-26`을 붙이면 그 날짜의 지도를 미리 볼 수 있습니다.

고친 뒤에는 `pnpm validate`로 검사합니다. 필수 값 누락, 종류와 권역 이름, 좌표 범위, 날짜 형식, id 중복은 오류로 빌드를 멈춥니다. 이야기가 비었거나 샘플 원고가 남은 큰 핀, 비어 있는 `placeId`, `top10`이 10곳이 아닌 경우는 경고로 알려줍니다. `pnpm build`에도 같은 검사가 포함돼 있습니다.

### 규칙과 수치를 고칠 곳

| 고칠 것 | 파일 |
|---|---|
| 종류와 그림의 짝, 종류 이름, 권역 순서 | [src/lib/pinRules.ts](src/lib/pinRules.ts) |
| 큰 핀 크기, 붙어 있는 같은 권역 핀을 보여 주는 방식(`row` 나란히, `fold` 접기, `off`), 묶음 반경과 모양(`wreath`, `ball`, `plain`), 끝난 행사 처리(`dim` 또는 `hide`) | [src/config.ts](src/config.ts)의 `PINS` |
| 선물 상자 이름 | [src/config.ts](src/config.ts)의 `PANEL_LABEL` |
| 작은 핀 아이콘 그림과 색 | [src/components/MarkerIcons.tsx](src/components/MarkerIcons.tsx), [src/styles.css](src/styles.css)의 `.dot--bulb` 등 |

`pinRules.ts`에서 종류나 권역 이름을 바꾸면 [scripts/validate-places.mjs](scripts/validate-places.mjs) 위쪽의 목록도 같이 고칩니다.

지도 색은 코드가 아니라 Google Cloud 콘솔의 지도 스타일에서 정합니다. 현재 적용한 스타일의 사본이 [map-style/](map-style/)에 있고, 고치면 콘솔에서 다시 가져와 게시해야 반영됩니다.

## 블로그 글에 끼워 넣기

주소 끝에 `?embed=1`을 붙이면 글 안에 넣기 좋은 화면이 됩니다. 인트로와 이름표, 눈과 음악 버튼이 빠지고 "크게 보기" 버튼이 생깁니다. 지도 확대는 Ctrl+휠이나 두 손가락으로 하므로, 글을 읽다가 스크롤이 지도에 잡히지 않습니다.

```html
<iframe
  src="https://gmp-test-project-277107.web.app/?embed=1"
  style="width: 100%; height: 560px; border: 0"
  allow="clipboard-write; web-share; fullscreen"
  loading="lazy"
  title="구글 지도로 보는 크리스마스 가볼 만한 곳"
></iframe>
```

높이는 520px 이상을 권합니다. 폭이 760px 이하이면 모바일 배치로 바뀝니다. `allow`의 `clipboard-write`는 "링크 공유하기" 버튼에 필요합니다.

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
  App.tsx                 화면 상태(선택된 장소, 종류 선택, 패널, 선물 상자)와 상단 바
  config.ts               환경 변수, 핀 표시 수치(PINS), 첫 화면 위치, 문의 주소
  data/places.json        장소 데이터
  components/
    XmasMap.tsx           지도, 큰 핀, 작은 핀과 묶음, 장소 카드
    FilterBar.tsx         종류 버튼(범례 겸용)
    GiftBox.tsx           하단 선물 상자(추천 목록)
    DetailPanel.tsx       큰 핀의 이야기 패널
    MarkerIcons.tsx       핀 그림과 작은 핀 아이콘
    Overlays.tsx          인트로, 도입 문의 모달
    Snowfall.tsx          눈 효과
  lib/
    pinRules.ts           종류와 그림의 짝, 권역, 기간 계산
    pinLayout.ts          큰 핀 배치(줌에 따른 크기, 같은 권역 핀 나란히 세우기, 겹침 벌리기)
    avoidPins.ts          작은 핀 묶음 계산과 큰 핀 자리 비키기
    projection.ts         좌표와 화면 픽셀 변환
    flyTo.ts              지도 이동 애니메이션
    viewport.ts           화면 크기와 패널 크기 계산
scripts/validate-places.mjs   장소 데이터 검사
```

## 라이선스

[MIT](LICENSE)
