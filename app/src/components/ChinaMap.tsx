import { useId, useMemo } from 'react'
import { controlTypes, mapProjection, mapRegions } from '../data/access'
import type { ControlType, Era, MapRegion } from '../data/access'

const P = mapProjection

export function projectX(lon: number): number {
  return ((lon - P.lonMin) / (P.lonMax - P.lonMin)) * P.width
}
export function projectY(lat: number): number {
  return ((P.latMax - lat) / (P.latMax - P.latMin)) * P.height
}

const FILL: Record<ControlType, string> = {
  core: 'var(--ctl-core)',
  vassal: 'var(--ctl-vassal)',
  sphere: 'var(--ctl-sphere)',
  foreign: 'var(--ctl-foreign)',
  none: 'var(--ctl-none)',
}

/** 控制类型双编码：填充强度 + 描边虚实 + hatch 纹理（01-视觉方向 §5.1） */
const STROKE: Record<ControlType, { width: number; dash?: string } | null> = {
  core: { width: 1.25 },
  vassal: { width: 1 },
  sphere: { width: 1, dash: '5 4' },
  foreign: { width: 1 },
  none: null,
}

const LABEL_FILL: Record<ControlType, string> = {
  core: 'var(--map-label-core)',
  foreign: 'var(--map-label-foreign)',
  vassal: 'var(--map-label-soft)',
  sphere: 'var(--map-label-soft)',
  none: 'var(--map-label-soft)',
}

/** 黄河（风格化，中性暖色） */
const YELLOW_RIVER: [number, number][] = [
  [96, 34.8], [101, 35.5], [104, 36.3], [107, 38], [110, 40.5], [111, 38],
  [110, 36], [110, 34.5], [112.5, 34.8], [113.5, 34.9], [116, 35.5], [117, 36.6],
]
/** 长江（风格化，中性冷色） */
const YANGTZE: [number, number][] = [
  [91, 33.5], [96, 33], [100, 31], [103, 29.5], [106, 31], [110, 31],
  [114, 30.7], [117, 31.5], [120, 31.8], [121.5, 31.4],
]

function toPath(points: [number, number][]): string {
  return points.map(([lon, lat], i) => `${i === 0 ? 'M' : 'L'}${projectX(lon).toFixed(1)} ${projectY(lat).toFixed(1)}`).join(' ')
}

/** 河流：先海色 casing 再河色细线，与疆域填充分离（§5.2） */
function River({ points, color }: { points: [number, number][]; color: string }) {
  const d = toPath(points)
  return (
    <>
      <path d={d} fill="none" stroke="var(--map-sea)" strokeWidth="4.5" opacity="0.7" strokeLinecap="round" />
      <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    </>
  )
}

export function ChinaMap({
  era,
  dimType,
  switching,
  onRegionTap,
}: {
  era: Era
  /** 图例联动：高亮的控制类型保持不透明，其余降至 25% */
  dimType?: ControlType | null
  /** 时代切换过渡：SVG 重绘期 120ms opacity 1→0.5→1 */
  switching?: boolean
  onRegionTap?: (region: MapRegion, type: ControlType) => void
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const hatchId = `sphereHatch-${uid}`

  const labelCount = mapRegions.length
  /** §5.3：>12 个标签降 12.5px；§5（02）：>16 个隐藏 vassal/sphere 文字标签 */
  const labelSize = labelCount > 12 ? 12.5 : 14
  const hideSoftLabels = labelCount > 16

  const paths = useMemo(
    () => mapRegions.map((r) => ({ region: r, d: toPath(r.polygon) })),
    [],
  )

  return (
    <div className={switching ? 'map-wrap switching' : 'map-wrap'}>
      <svg
        className="map-svg"
        viewBox={`0 0 ${P.width} ${P.height}`}
        role="img"
        aria-label={`${era.name}时期中国疆域格局示意图`}
      >
        <defs>
          {/* sphere 45° 斜线 hatch：内联 pattern，零外部资源 */}
          <pattern id={hatchId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--accent)" strokeWidth="1" opacity="0.25" />
          </pattern>
        </defs>

        <rect x="0" y="0" width={P.width} height={P.height} fill="var(--map-sea)" />

        {/* 经纬网：0.5px --map-grid */}
        {[80, 90, 100, 110, 120, 130].map((lon) => (
          <line key={`v${lon}`} x1={projectX(lon)} y1={projectY(P.latMax)} x2={projectX(lon)} y2={projectY(P.latMin)} stroke="var(--map-grid)" strokeWidth="0.5" />
        ))}
        {[20, 30, 40, 50].map((lat) => (
          <line key={`h${lat}`} x1={projectX(P.lonMin)} y1={projectY(lat)} x2={projectX(P.lonMax)} y2={projectY(lat)} stroke="var(--map-grid)" strokeWidth="0.5" />
        ))}

        <River points={YANGTZE} color="var(--map-river-s)" />
        <River points={YELLOW_RIVER} color="var(--map-river-n)" />
        <text x={projectX(122.5)} y={projectY(30.5)} fontSize="13" fill="var(--map-river-s)" opacity="0.9">长江</text>
        <text x={projectX(118.5)} y={projectY(38.5)} fontSize="13" fill="var(--map-river-n)" opacity="0.9">黄河</text>

        {paths.map(({ region: r, d }) => {
          const type: ControlType = era.control[r.id] ?? 'none'
          const stroke = STROKE[type]
          const dimmed = dimType ? type !== dimType : false
          const showLabel = !(hideSoftLabels && (type === 'vassal' || type === 'sphere'))
          const lx = projectX(r.label[0])
          const ly = projectY(r.label[1])
          return (
            <g
              key={r.id}
              className="map-region"
              opacity={dimmed ? 0.25 : 1}
              onClick={onRegionTap ? () => onRegionTap(r, type) : undefined}
            >
              <title>{`${r.name.replace('（华北）', '')} · ${controlTypes[type]}`}</title>
              <path
                d={d}
                fill={FILL[type]}
                stroke={stroke ? 'var(--map-stroke)' : 'none'}
                strokeWidth={stroke?.width ?? 0}
                strokeDasharray={stroke?.dash}
              />
              {type === 'sphere' && (
                <path d={d} fill={`url(#${hatchId})`} stroke="none" pointerEvents="none" />
              )}
              {showLabel && (
                <text
                  x={lx}
                  y={ly}
                  fontSize={labelSize}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={LABEL_FILL[type]}
                  style={{ pointerEvents: 'none', paintOrder: 'stroke' }}
                  stroke="var(--map-label-halo)"
                  strokeWidth="3"
                >
                  {r.name.replace('（华北）', '')}
                </text>
              )}
            </g>
          )
        })}

        {/* §5.4 外族政权标签：红色 pill，定位于宿主区域标签下方 20px */}
        {era.foreignLabels.map((f) => {
          const r = mapRegions.find((x) => x.id === f.at)
          if (!r) return null
          const x = projectX(r.label[0])
          const y = projectY(r.label[1]) + 20
          const w = f.name.length * 13 + 16
          return (
            <g key={f.name}>
              <title>{`${f.name} · 外族政权`}</title>
              <rect x={x - w / 2} y={y - 11} width={w} height="22" rx="11" fill="var(--card)" stroke="var(--red)" strokeWidth="1" opacity="0.96" />
              <text x={x} y={y + 1} fontSize="12.5" textAnchor="middle" dominantBaseline="central" fill="var(--red)">{f.name}</text>
            </g>
          )
        })}

        {/* §5.5 指北 + 免责声明 */}
        <text x={P.width - 16} y={24} fontSize="11" textAnchor="end" fill="var(--text-3)">N ↑</text>
        <text x={16} y={P.height - 14} fontSize="11" fill="var(--text-3)">示意图 · 非精确测绘</text>
      </svg>
    </div>
  )
}
