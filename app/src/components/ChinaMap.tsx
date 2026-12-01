import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { controlTypes, eraHolderColor, eraHolderGroups, eraRegionHolder, eraRegionOffice, mapProjection, mapRegions } from '../data/access'
import type { ControlType, Era, MapRegion } from '../data/access'

const P = mapProjection

export function projectX(lon: number): number {
  return ((lon - P.lonMin) / (P.lonMax - P.lonMin)) * P.width
}
export function projectY(lat: number): number {
  return ((P.latMax - lat) / (P.latMax - P.latMin)) * P.height
}

/** 无有效控制 / 缺政权归属时的兜底填充（仍是控制类型色） */
const FILL: Record<ControlType, string> = {
  core: 'var(--ctl-core)',
  vassal: 'var(--ctl-vassal)',
  sphere: 'var(--ctl-sphere)',
  foreign: 'var(--ctl-foreign)',
  none: 'var(--ctl-none)',
}

/**
 * 控制方式的三重编码（填充色已让给「哪个政权」，因此强度靠透明度表达）：
 * 直辖 = 高不透明 + 粗实线；羁縻 = 中；势力范围 = 极淡 + 虚线 + hatch；外族 = 中等 + 红色描边。
 */
const CONTROL_PAINT: Record<ControlType, { opacity: number; width: number; dash?: string; redStroke?: boolean }> = {
  core: { opacity: 0.82, width: 1.4 },
  vassal: { opacity: 0.42, width: 1 },
  sphere: { opacity: 0.16, width: 1, dash: '5 4' },
  foreign: { opacity: 0.52, width: 1.2, redStroke: true },
  none: { opacity: 0.6, width: 0 },
}

/**
 * 标签字色按「填充明度」而非政权色取：不透光的直辖底亮 → 深字；
 * 半透明的羁縻 / 势力范围 / 外族底暗 → 浅字（三主题各自定义，见 styles.css 5.1）。
 */
const LABEL_FILL: Record<ControlType, string> = {
  core: 'var(--map-label-core)',
  vassal: 'var(--map-label-soft)',
  sphere: 'var(--map-label-soft)',
  foreign: 'var(--map-label-foreign)',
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
  dimHolder,
  switching,
  onRegionTap,
}: {
  era: Era
  /** 图例联动：高亮的控制类型保持不透明，其余降至 25% */
  dimType?: ControlType | null
  /** 图例联动：高亮的政权（区域归属）保持不透明，其余降至 25% */
  dimHolder?: string | null
  /** 时代切换过渡：SVG 重绘期 120ms opacity 1→0.5→1 */
  switching?: boolean
  onRegionTap?: (region: MapRegion, type: ControlType, holder: string | null) => void
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const hatchId = `sphereHatch-${uid}`

  /**
   * 标签字号随渲染宽度自适应：viewBox 是 1000×760 的用户单位，
   * 固定 14 单位在 440px 的手机壳里只有 6px，等于看不见。
   * 目标屏幕字号约 10.5px，按容器宽度换算并在 13–20 单位间夹住，
   * 避免密集区（中原 / 关中）标签互相压字。
   */
  const wrapRef = useRef<HTMLDivElement>(null)
  const [boxWidth, setBoxWidth] = useState(0)
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setBoxWidth(el.clientWidth))
    ro.observe(el)
    setBoxWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  const labelSize = boxWidth > 0 ? Math.min(20, Math.max(13, Math.round((10.5 * P.width) / boxWidth))) : 16
  /** §5（02）：>16 个区域时隐藏 vassal/sphere 的文字标签 */
  const hideSoftLabels = mapRegions.length > 16

  const groups = useMemo(() => eraHolderGroups(era), [era])
  /** 政权名 → 色序号；同色不同政权（>8 个）由色板循环兜底 */
  const colorOf = useMemo(() => {
    const m = new Map<string, number>()
    for (const g of groups) m.set(g.name, g.colorIndex)
    return m
  }, [groups])
  const multiHolder = groups.length > 1

  const paths = useMemo(
    () => mapRegions.map((r) => ({ region: r, d: toPath(r.polygon) })),
    [],
  )

  /** 区域的绘制参数：控制方式、政权、是否被图例置灰 */
  const metaOf = (r: MapRegion) => {
    const type: ControlType = era.control[r.id] ?? 'none'
    const holder = eraRegionHolder(era, r.id)
    const dimmedType = dimType ? type !== dimType : false
    const dimmedHolder = dimHolder ? holder !== dimHolder : false
    return { type, holder, dimmed: dimmedType || dimmedHolder }
  }

  /**
   * 区域名 + 羁縻机构名。都护府 / 羁縻都司属于本朝（不是并立政权），
   * 因此沿用本朝配色，机构名作第二行小字，既能读出「这块地归唐」，
   * 也能读出「唐朝在这里设的是安西·北庭都护府」。
   */
  const regionText = (r: MapRegion, fill: string, dimmed: boolean, size: number) => {
    const office = eraRegionOffice(era, r.id)
    const lx = projectX(r.label[0])
    const ly = projectY(r.label[1])
    return (
      <g key={r.id} opacity={dimmed ? 0.25 : 1} style={{ pointerEvents: 'none' }}>
        <text
          x={lx}
          y={office ? ly - size * 0.34 : ly}
          fontSize={size}
          textAnchor="middle"
          dominantBaseline="central"
          fill={fill}
          style={{ paintOrder: 'stroke' }}
          stroke="var(--map-label-halo)"
          strokeWidth="3"
        >
          {r.name.replace('（华北）', '')}
        </text>
        {office && (
          <text
            x={lx}
            y={ly + size * 0.66}
            fontSize={Math.round(size * 0.72)}
            textAnchor="middle"
            dominantBaseline="central"
            fill={fill}
            opacity="0.82"
            style={{ paintOrder: 'stroke' }}
            stroke="var(--map-label-halo)"
            strokeWidth="2.5"
          >
            {office}
          </text>
        )}
      </g>
    )
  }

  /**
   * 多政权时代按「政权」落标签（放在该政权面积最大的一块上），而不是逐区标注：
   * 中原一带 5 个区域只隔 40–60 用户单位，逐区标注在手机上必然糊成一团。
   * 同一政权的其他辖区靠颜色 + 图例识别，点按区域仍会显示归属。
   *
   * 例外：某一政权占辖区 ≥70%（唐、西汉、明这种「本朝 + 边外势力」格局）时，
   * 回归逐区标注区域名，只给边外势力挂药丸——否则整张图只剩一个「唐」字，失去方位感。
   */
  const controlledTotal = groups.reduce((a, g) => a + g.regionIds.length, 0)
  const dominantName =
    groups.length > 1 && controlledTotal > 0 && groups[0].regionIds.length / controlledTotal >= 0.7
      ? groups[0].name
      : null

  const labelAnchors = useMemo(() => {
    if (!multiHolder) return []
    /** 标签落点优先级：中原/河北/关中/江南/荆楚/巴蜀 是读图锚点，比「面积最大」更符合直觉 */
    const PREFERRED = ['zhongyuan', 'hebei', 'guanzhong', 'jiangnan', 'jingchu', 'bashu']
    return groups
      .filter((g) => g.name !== dominantName)
      .map((g) => {
        let best = mapRegions.find((r) => r.id === g.regionIds[0])!
        let bestScore = -1
        for (const id of g.regionIds) {
          const r = mapRegions.find((x) => x.id === id)
          if (!r) continue
          let area = 0
          for (let i = 0, j = r.polygon.length - 1; i < r.polygon.length; j = i++) {
            area += (r.polygon[j][0] + r.polygon[i][0]) * (r.polygon[j][1] - r.polygon[i][1])
          }
          area = Math.abs(area / 2)
          const rank = PREFERRED.indexOf(r.id)
          const score = rank >= 0 ? 1e9 - rank : area
          if (score > bestScore) { bestScore = score; best = r }
        }
        return { name: g.name, label: best.label, colorIndex: g.colorIndex }
      })
  }, [groups, multiHolder, dominantName])

  /**
   * 药丸标签排布：中原一带多个政权挨得很近（中原 586,380 / 关中 543,380），
   * 这里做一次矩形避让，冲突时上下错开，保证任何时代都不出现两个药丸叠字。
   */
  const pillLayout = useMemo(() => {
    const out: { name: string; colorIndex: number; x: number; y: number; w: number; h: number }[] = []
    const placed: { x: number; y: number; w: number; h: number }[] = []
    const clash = (b: { x: number; y: number; w: number; h: number }) =>
      placed.some((r) => !(b.x > r.x + r.w || b.x + b.w < r.x || b.y > r.y + r.h || b.y + b.h < r.y))
    for (const a of labelAnchors) {
      const w = a.name.length * labelSize + 16
      const h = labelSize + 13
      const lx = projectX(a.label[0])
      const ly = projectY(a.label[1])
      const step = h * 0.95
      const candidates: [number, number][] = [
        [0, 0], [0, -step], [0, step], [-w * 0.62, -step], [w * 0.62, -step],
        [0, -step * 2], [0, step * 2], [-w * 0.62, step], [w * 0.62, step],
      ]
      let x = lx
      let y = ly
      for (const [dx, dy] of candidates) {
        const box = { x: lx + dx - w / 2, y: ly + dy - h / 2, w, h }
        if (!clash(box)) { x = lx + dx; y = ly + dy; placed.push(box); break }
      }
      out.push({ name: a.name, colorIndex: a.colorIndex, x, y, w, h })
    }
    return out
  }, [labelAnchors, labelSize])

  return (
    <div className={switching ? 'map-wrap switching' : 'map-wrap'} ref={wrapRef}>
      <svg
        className="map-svg"
        viewBox={`0 0 ${P.width} ${P.height}`}
        role="img"
        aria-label={`${era.name}时期中国疆域格局示意图${multiHolder ? `：${groups.map((g) => `${g.name}据 ${g.regionIds.length} 区`).join('，')}` : ''}`}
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

        {/* 第一层：疆域填充。颜色 = 政权，透明度 / 描边 / hatch = 控制方式 */}
        {paths.map(({ region: r, d }) => {
          const { type, holder, dimmed } = metaOf(r)
          const paint = CONTROL_PAINT[type]
          const colorIndex = holder ? colorOf.get(holder) ?? 1 : 0
          return (
            <g
              key={r.id}
              className="map-region"
              opacity={dimmed ? 0.25 : 1}
              onClick={onRegionTap ? () => onRegionTap(r, type, holder) : undefined}
            >
              <title>{`${r.name.replace('（华北）', '')} · ${holder ?? '无有效控制'} · ${controlTypes[type]}`}</title>
              <path
                d={d}
                fill={holder ? `var(--pol-${colorIndex})` : FILL[type]}
                fillOpacity={holder ? paint.opacity : 1}
                stroke={paint.width ? (paint.redStroke ? 'var(--red)' : 'var(--map-stroke)') : 'none'}
                strokeWidth={paint.width}
                strokeDasharray={paint.dash}
              />
              {type === 'sphere' && (
                <path d={d} fill={`url(#${hatchId})`} stroke="none" pointerEvents="none" />
              )}
            </g>
          )
        })}

        {/* 第二层：标签。单独一层绘制，避免后续区域的填充盖住先前区域的文字 */}
        {multiHolder
          ? (
            <>
              {pillLayout.map((a) => {
                const dimmed = dimHolder ? a.name !== dimHolder : false
                return (
                  <g key={a.name} opacity={dimmed ? 0.25 : 1} style={{ pointerEvents: 'none' }}>
                    <title>{`${a.name} · ${groups.find((g) => g.name === a.name)?.regionIds.length ?? 0} 个辖区`}</title>
                    <rect
                      x={a.x - a.w / 2}
                      y={a.y - a.h / 2}
                      width={a.w}
                      height={a.h}
                      rx={a.h / 2}
                      fill="var(--card)"
                      fillOpacity="0.88"
                      stroke={eraHolderColor(a.colorIndex)}
                      strokeWidth="1.6"
                    />
                    <text
                      x={a.x}
                      y={a.y + 0.5}
                      fontSize={labelSize}
                      fontWeight={600}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="var(--text)"
                    >
                      {a.name}
                    </text>
                  </g>
                )
              })}
              {/* 无政权归属的区域（西域、蒙古高原…）与主体政权的辖区仍标区域名 */}
              {paths.map(({ region: r }) => {
                const holder = eraRegionHolder(era, r.id)
                if (holder && holder !== dominantName) return null
                return regionText(r, 'var(--map-label-soft)', false, Math.round(labelSize * 0.82))
              })}
            </>
          )
          : paths.map(({ region: r }) => {
              const { type, dimmed } = metaOf(r)
              if (hideSoftLabels && (type === 'vassal' || type === 'sphere')) return null
              return regionText(r, LABEL_FILL[type], dimmed, labelSize)
            })}

        {/* §5.4 外族政权标签：红色 pill；若该区域的政权归属已由 holders 标出，则不再重复 */}
        {era.foreignLabels.map((f) => {
          const r = mapRegions.find((x) => x.id === f.at)
          if (!r) return null
          /* 政权归属已由 holders 标出（同名或前缀相同，如「察合台」与「察合台后王」）时不重复 */
          const holder = eraRegionHolder(era, r.id)
          if (holder && (holder === f.name || f.name.startsWith(holder))) return null
          const x = projectX(r.label[0])
          /* 多政权时代该区域上方是药丸（比一行字高），有羁縻机构时继续下移，避免压字 */
          const hasOffice = !!eraRegionOffice(era, r.id)
          const y =
            projectY(r.label[1]) +
            labelSize * (multiHolder ? 2.2 : 1.45) +
            (hasOffice ? labelSize * 0.85 : 0)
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
