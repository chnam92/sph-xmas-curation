// 빌드 전에 src/data/places.json 을 검사한다.
// 오류(빌드 중단): 필수 값 누락, 잘못된 종류·권역·좌표·날짜, id 중복
// 경고(빌드 계속): 샘플 원고가 남은 큰 핀, 권역별 큰 핀 수, 장소 ID 누락 등 사람이 확인할 것
import { readFileSync } from 'node:fs';

const file = new URL('../src/data/places.json', import.meta.url);
// 아래 값은 src/lib/pinRules.ts 와 맞춰 둔다
const CATEGORIES = ['restaurant', 'cafe', 'spot'];
const SUBS = ['market', 'department', 'festival', 'rink'];
const TIERS = ['top10', 'big', 'small'];
const REGIONS = ['서울', '경기·인천', '강원', '충청', '전라', '대구·경북', '부산·울산·경남', '제주'];
// 대한민국 범위 (제주 ~ 강원, 서해 ~ 독도)
const LAT = [33, 39];
const LNG = [124, 132];

const errors = [];
const warnings = [];

let data;
try {
  data = JSON.parse(readFileSync(file, 'utf8'));
} catch (e) {
  console.error(`places.json 을 읽지 못했습니다 (JSON 문법 오류일 수 있습니다): ${e.message}`);
  process.exit(1);
}

const text = (v) => typeof v === 'string' && v.trim() !== '';
const blank = (v) => v === undefined || v === '';
/** 실제로 있는 날짜인지 (2026-02-30 같은 값을 거른다) */
const date = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

if (!Array.isArray(data.places)) {
  console.error('places.json 오류: places 배열이 없습니다');
  process.exit(1);
}

const ids = new Set();
const placeIds = new Map();
const featuredByRegion = new Map();

for (const [i, p] of data.places.entries()) {
  const where = `places[${i}] ${p?.name ?? ''}`.trim();
  if (p === null || typeof p !== 'object') {
    errors.push(`${where}: 장소가 객체가 아닙니다`);
    continue;
  }

  if (!text(p.id)) errors.push(`${where}: id 가 없습니다`);
  else if (!/^[a-z0-9-]+$/.test(p.id)) errors.push(`${where}: id "${p.id}" 는 영문 소문자, 숫자, 하이픈만 쓸 수 있습니다 (주소에 들어갑니다)`);
  else if (ids.has(p.id)) errors.push(`${where}: id "${p.id}" 가 중복됩니다`);
  else ids.add(p.id);

  if (!text(p.name)) errors.push(`${where}: name 이 없습니다`);
  if (!CATEGORIES.includes(p.category)) errors.push(`${where}: category "${p.category}" 는 ${CATEGORIES.join(', ')} 중 하나여야 합니다`);
  if (!blank(p.sub) && !SUBS.includes(p.sub)) errors.push(`${where}: sub "${p.sub}" 는 비워 두거나 ${SUBS.join(', ')} 중 하나여야 합니다`);
  else if (!blank(p.sub) && p.category !== 'spot') errors.push(`${where}: sub 는 볼거리(spot)에만 씁니다`);
  if (!REGIONS.includes(p.region)) errors.push(`${where}: region "${p.region}" 은 ${REGIONS.join(', ')} 중 하나여야 합니다`);
  if (typeof p.featured !== 'boolean') errors.push(`${where}: featured 는 true 또는 false 여야 합니다`);

  if (typeof p.lat !== 'number' || p.lat < LAT[0] || p.lat > LAT[1])
    errors.push(`${where}: lat(${p.lat}) 이 ${LAT[0]}~${LAT[1]} 범위의 숫자가 아닙니다`);
  if (typeof p.lng !== 'number' || p.lng < LNG[0] || p.lng > LNG[1])
    errors.push(`${where}: lng(${p.lng}) 이 ${LNG[0]}~${LNG[1]} 범위의 숫자가 아닙니다`);

  for (const key of ['start', 'end']) {
    if (!blank(p[key]) && !date(p[key])) errors.push(`${where}: ${key} "${p[key]}" 는 YYYY-MM-DD 형식의 날짜여야 합니다`);
  }
  if (date(p.start) && date(p.end) && p.start > p.end) errors.push(`${where}: start(${p.start}) 가 end(${p.end}) 보다 늦습니다`);

  if (!blank(p.tier) && !TIERS.includes(p.tier)) errors.push(`${where}: tier "${p.tier}" 는 비워 두거나 ${TIERS.join(', ')} 중 하나여야 합니다`);
  if (!blank(p.nameOnCard) && !['both', 'ours'].includes(p.nameOnCard))
    errors.push(`${where}: nameOnCard "${p.nameOnCard}" 는 비워 두거나 both, ours 중 하나여야 합니다`);

  for (const key of ['placeId', 'story', 'note', 'title', 'address']) {
    if (p[key] !== undefined && typeof p[key] !== 'string') errors.push(`${where}: ${key} 는 글자여야 합니다`);
  }
  if (p.images !== undefined && !(Array.isArray(p.images) && p.images.every(text)))
    errors.push(`${where}: images 는 비어 있지 않은 문자열의 배열이어야 합니다`);

  if (text(p.placeId)) {
    if (placeIds.has(p.placeId)) warnings.push(`${where}: placeId 가 "${placeIds.get(p.placeId)}" 와 같습니다. 같은 곳이 두 번 들어갔는지 확인해 주세요`);
    else placeIds.set(p.placeId, p.name);
  } else {
    warnings.push(`${where}: placeId 가 비어 있습니다. 누를 때 이름으로 장소를 찾습니다 (구글 지도에 없는 곳이면 주소만 보입니다)`);
  }

  if (p.featured === true) {
    featuredByRegion.set(p.region, (featuredByRegion.get(p.region) ?? 0) + 1);
    if (!text(p.story)) warnings.push(`${where}: 큰 핀인데 story 가 비어 있습니다`);
    else if (p.story.includes('[샘플')) warnings.push(`${where}: story 에 샘플 원고가 남아 있습니다`);
  }
}

const top = data.places.filter((p) => p.tier === 'top10').length;
if (top && top !== 10) warnings.push(`tier 가 top10 인 곳이 ${top}곳입니다 (선물 상자 목록에 모두 나옵니다)`);

if (warnings.length) {
  console.warn(`places.json 경고 ${warnings.length}건 (확인이 필요한 곳)`);
  for (const w of warnings) console.warn(`  - ${w}`);
}
if (errors.length) {
  console.error(`places.json 오류 ${errors.length}건`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
const featured = data.places.filter((p) => p.featured).length;
console.log(`places.json 확인 완료: 큰 핀 ${featured}곳, 작은 핀 ${data.places.length - featured}곳`);
