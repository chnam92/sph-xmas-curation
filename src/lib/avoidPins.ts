import { Cluster, SuperClusterAlgorithm, type AlgorithmInput, type AlgorithmOutput, type SuperClusterOptions } from '@googlemaps/markerclusterer';
import { PINS } from '../config';
import type { ClusterStyle } from '../types';
import { PIN_H, PIN_W, type PinSlot } from './pinLayout';
import { fromPx, stepZoom, toPx } from './projection';

type Marker = google.maps.marker.AdvancedMarkerElement;

/** 작은 핀 한 변(px). CSS 의 .dot 과 같다 */
const DOT = 30;
/** 큰 핀 발끝과 그 아래로 비켜 놓은 작은 핀 사이 간격(px) */
const FOOT_GAP = 3;

const count = (list: { cluster: Cluster }[]) => list.reduce((sum, c) => sum + c.cluster.markers.length, 0);

/** 묶음 크기(px): 장소 수가 10곳 미만, 30곳 미만, 그 이상일 때. 그림이 들어가는 모양은 조금 더 크다 */
const BUBBLE_SIZES: Record<ClusterStyle, [number, number, number]> = {
  wreath: [44, 50, 54],
  ball: [38, 44, 48],
  plain: [34, 40, 46],
};

/** 묶음 크기(px): 장소가 많을수록 조금 커진다 */
export const bubbleSize = (count: number) => BUBBLE_SIZES[PINS.cluster.style][count >= 30 ? 2 : count >= 10 ? 1 : 0];

/**
 * 작은 핀 묶음 계산에 "큰 핀 자리 비키기" 를 더한 것.
 * 큰 핀 그림에 가려질 작은 핀과 묶음은 그 핀 발밑으로 옮긴다.
 * 하나면 그 핀을 그대로 옮기고, 둘 이상이면 발밑에 묶음 하나로 합친다.
 */
export class AvoidPinsAlgorithm extends SuperClusterAlgorithm {
  /** 발밑으로 옮긴 낱개 핀과 옮긴 거리(px). 장소 카드도 같은 만큼 옮겨 그린다 */
  readonly shifts = new Map<Marker, { x: number; y: number }>();
  private key = '';
  private rev = 0;
  private result: Cluster[] = [];

  constructor(
    options: SuperClusterOptions,
    /** 그 줌에서 큰 핀이 놓이는 자리 */
    private readonly pinsAt: (zoom: number) => PinSlot[],
  ) {
    super(options);
  }

  /** 큰 핀 구성이 바뀌었을 때 부른다. 다음 계산에서 다시 비킨다 */
  invalidate() {
    this.rev++;
  }

  override calculate(input: AlgorithmInput): AlgorithmOutput {
    const base = super.calculate(input);
    const zoom = stepZoom(input.map.getZoom() ?? 0);
    const key = `${zoom}/${this.rev}`;
    if (!base.changed && key === this.key) return { clusters: this.result, changed: false };
    this.key = key;
    this.result = this.avoid(base.clusters, zoom);
    return { clusters: this.result, changed: true };
  }

  private avoid(clusters: Cluster[], zoom: number) {
    const boxes = this.pinsAt(zoom).map((pin) => {
      const w = PIN_W * pin.scale;
      const h = PIN_H * pin.scale;
      // 그림 둘레의 투명한 여백만큼은 겹쳐도 가려지지 않는다
      return { pin, left: pin.x - w / 2 + 8 * pin.scale, right: pin.x + w / 2 - 8 * pin.scale, top: pin.y - h + 6 * pin.scale, bottom: pin.y + 2 };
    });

    const out: Cluster[] = [];
    const covered = new Map<PinSlot, { cluster: Cluster; x: number; y: number }[]>();
    for (const cluster of clusters) {
      const pos = cluster.position;
      const p = toPx(pos.lat(), pos.lng(), zoom);
      // 낱개 핀은 좌표 위에 서 있고, 묶음 동그라미는 좌표가 가운데다
      const single = cluster.markers.length === 1;
      const half = (single ? DOT : bubbleSize(cluster.markers.length)) / 2;
      const top = single ? p.y - DOT : p.y - half;
      const bottom = single ? p.y : p.y + half;
      let best: PinSlot | null = null;
      let bestDist = Infinity;
      for (const box of boxes) {
        if (p.x - half >= box.right || p.x + half <= box.left || top >= box.bottom || bottom <= box.top) continue;
        const dist = Math.hypot(p.x - box.pin.x, p.y - box.pin.y);
        if (dist < bestDist) {
          best = box.pin;
          bestDist = dist;
        }
      }
      if (!best) {
        out.push(cluster);
        continue;
      }
      const list = covered.get(best);
      if (list) list.push({ cluster, ...p });
      else covered.set(best, [{ cluster, ...p }]);
    }

    // 이미 자리를 잡은 작은 핀과 묶음. 옮겨 놓는 묶음이 이것들 위에 올라가지 않게 한다
    const taken = out.map((cluster) => {
      const pos = cluster.position;
      const p = toPx(pos.lat(), pos.lng(), zoom);
      const single = cluster.markers.length === 1;
      const half = (single ? DOT : bubbleSize(cluster.markers.length)) / 2;
      return { x: p.x, y: single ? p.y - half : p.y, half };
    });

    const isFree = (x: number, y: number, half: number) =>
      boxes.every((b) => x - half >= b.right || x + half <= b.left || y - half >= b.bottom || y + half <= b.top) &&
      // 작은 것끼리는 살짝 닿는 정도까지는 둔다
      taken.every((t) => Math.hypot(x - t.x, y - t.y) >= (half + t.half) * 0.85);

    /**
     * 큰 핀에 가려지지 않는 자리의 가운데 좌표.
     * 먼저 그 핀의 발밑과 발 옆을 보고, 핀이 몰려 있어 거기도 막혀 있으면 원래 자리에서 가장 가까운 빈자리를 둘레로 찾는다.
     */
    const footSpot = (pin: PinSlot, size: number, from: { x: number; y: number }) => {
      const half = size / 2;
      const side = (PIN_W * pin.scale) / 2 + half - 6 * pin.scale;
      const near = [
        { x: pin.x, y: pin.y + FOOT_GAP + half },
        { x: pin.x - side, y: pin.y - half },
        { x: pin.x + side, y: pin.y - half },
      ];
      const free = near.find((s) => isFree(s.x, s.y, half));
      if (free) return free;
      for (let r = 12; r <= 140; r += 8) {
        let best: { x: number; y: number } | null = null;
        let bestDist = Infinity;
        for (let deg = 0; deg < 360; deg += 20) {
          const x = from.x + r * Math.cos((deg * Math.PI) / 180);
          const y = from.y + r * Math.sin((deg * Math.PI) / 180);
          if (!isFree(x, y, half)) continue;
          // 같은 거리라면 그 핀에 가까운 쪽
          const dist = Math.hypot(x - pin.x, y - pin.y);
          if (dist < bestDist) {
            best = { x, y };
            bestDist = dist;
          }
        }
        if (best) return best;
      }
      return near[0]!;
    };

    this.shifts.clear();
    // 장소가 많은 묶음부터 자리를 잡는다
    const groups = [...covered].sort((a, b) => count(b[1]) - count(a[1]));
    for (const [pin, list] of groups) {
      const markers = list.flatMap((c) => c.cluster.markers) as Marker[];
      const only = list[0];
      if (markers.length === 1 && only && markers[0]) {
        // 낱개 핀은 좌표 위에 서 있으므로 가운데가 좌표보다 반 칸 위다
        const spot = footSpot(pin, DOT, { x: only.x, y: only.y - DOT / 2 });
        this.shifts.set(markers[0], { x: Math.round(spot.x - only.x), y: Math.round(spot.y + DOT / 2 - only.y) });
        out.push(only.cluster);
        taken.push({ ...spot, half: DOT / 2 });
      } else {
        // 여러 묶음을 합칠 때는 장소 수로 가중한 가운데를 원래 자리로 본다
        const from = {
          x: list.reduce((sum, c) => sum + c.x * c.cluster.markers.length, 0) / markers.length,
          y: list.reduce((sum, c) => sum + c.y * c.cluster.markers.length, 0) / markers.length,
        };
        const size = bubbleSize(markers.length);
        const spot = footSpot(pin, size, from);
        out.push(new Cluster({ markers, position: fromPx(spot.x, spot.y, zoom) }));
        taken.push({ ...spot, half: size / 2 });
      }
    }

    for (const marker of this.markers as Marker[]) {
      const shift = this.shifts.get(marker);
      (marker.content as HTMLElement).style.translate = shift ? `${shift.x}px ${shift.y}px` : '';
    }
    return out;
  }
}
