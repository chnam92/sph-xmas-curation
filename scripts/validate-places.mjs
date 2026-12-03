// 빌드 전에 src/data/places.json 을 검사한다.
// 오류(빌드 중단): 필수 값 누락, 잘못된 좌표·아이콘 이름, id 중복
// 경고(빌드 계속): 샘플 원고나 "입력 예정" 이 남아 있는 곳
import { readFileSync } from 'node:fs';

const file = new URL('../src/data/places.json', import.meta.url);
const ICONS = ['tree', 'gift', 'santa', 'snowman', 'reindeer', 'market'];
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
const seen = new Set();

function checkCommon(p, where) {
  if (!text(p.id)) errors.push(`${where}: id 가 없습니다`);
  else if (seen.has(p.id)) errors.push(`${where}: id "${p.id}" 가 중복됩니다`);
  else seen.add(p.id);
  if (!text(p.name)) errors.push(`${where}: name 이 없습니다`);
  if (typeof p.lat !== 'number' || p.lat < LAT[0] || p.lat > LAT[1])
    errors.push(`${where}: lat(${p.lat}) 이 ${LAT[0]}~${LAT[1]} 범위의 숫자가 아닙니다`);
  if (typeof p.lng !== 'number' || p.lng < LNG[0] || p.lng > LNG[1])
    errors.push(`${where}: lng(${p.lng}) 이 ${LNG[0]}~${LNG[1]} 범위의 숫자가 아닙니다`);
}

if (!Array.isArray(data.curatedPlaces)) errors.push('curatedPlaces 배열이 없습니다');
if (!Array.isArray(data.ambientPlaces)) errors.push('ambientPlaces 배열이 없습니다');

for (const [i, p] of (data.curatedPlaces ?? []).entries()) {
  const where = `curatedPlaces[${i}] ${p?.name ?? ''}`.trim();
  checkCommon(p, where);
  for (const key of ['category', 'title', 'description']) {
    if (!text(p[key])) errors.push(`${where}: ${key} 가 비어 있습니다`);
  }
  if (!ICONS.includes(p.markerIconType))
    errors.push(`${where}: markerIconType "${p.markerIconType}" 은 ${ICONS.join(', ')} 중 하나여야 합니다`);
  if (p.info === null || typeof p.info !== 'object' || Array.isArray(p.info))
    errors.push(`${where}: info 가 객체가 아닙니다`);
  if (p.images !== undefined && !(Array.isArray(p.images) && p.images.every(text)))
    errors.push(`${where}: images 는 비어 있지 않은 문자열의 배열이어야 합니다`);

  const draft = [p.title, p.description, ...Object.values(p.info ?? {})].some(
    (v) => typeof v === 'string' && (v.includes('[샘플') || v.trim() === '입력 예정'),
  );
  if (draft) warnings.push(`${where}: 샘플 원고 또는 "입력 예정" 이 남아 있습니다`);
}

for (const [i, p] of (data.ambientPlaces ?? []).entries()) {
  const where = `ambientPlaces[${i}] ${p?.name ?? ''}`.trim();
  checkCommon(p, where);
  if (p.placeId !== undefined && !text(p.placeId)) errors.push(`${where}: placeId 가 비어 있습니다`);
  if (p.shortTag !== undefined && !text(p.shortTag)) errors.push(`${where}: shortTag 가 비어 있습니다`);
}

if (warnings.length) {
  console.warn(`places.json 경고 ${warnings.length}건 (원고가 아직 채워지지 않은 곳)`);
  for (const w of warnings) console.warn(`  - ${w}`);
}
if (errors.length) {
  console.error(`places.json 오류 ${errors.length}건`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`places.json 확인 완료: 큐레이션 ${data.curatedPlaces.length}곳, 일반 ${data.ambientPlaces.length}곳`);
