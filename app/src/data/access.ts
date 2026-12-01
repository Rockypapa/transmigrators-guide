import seed from './seed.json'

export type ControlType = 'core' | 'vassal' | 'sphere' | 'foreign' | 'none'

/** 知识百科大板块下的小板块：生存 / 科技 / 医学 / 矿藏 / 文化经商（顺序即选择页顺序） */
export const BOARD_NAMES = { survival: '生存基座', tech: '科技板块', medical: '疾病医学', mineral: '矿藏图鉴', culture: '文化经商' } as const
export type LibraryBoard = keyof typeof BOARD_NAMES

export interface GoldenSection {
  heading: string
  body: string
}

export interface GoldenFinger {
  id: string
  title: string
  subtitle: string
  /** 科技板块门类 id（见 techDomains） */
  domain: string
  era: string
  difficulty: number
  /** 可行性分级（见 TechFeasibility） */
  feasibility: TechFeasibility
  profit: number
  risk: number
  tags: string[]
  sections: GoldenSection[]
}

/** 科技板块门类：顺序即展示顺序（content/golden-finger/domains.json） */
export interface TechDomain {
  id: string
  name: string
  /** 单字标记，用于板块标题的方形印章 */
  mark: string
  desc: string
}

/* ================= 求生指南（content/survival） ================= */

export interface SurvivalSection {
  heading: string
  body: string
}

export interface SurvivalGuide {
  id: string
  title: string
  subtitle: string
  /** 求生门类 id（见 survivalCategories） */
  category: string
  /** 优先级 1–5：5 = 落地/迷路后最先处理 */
  priority: number
  /** 上手难度 1–5 */
  difficulty: number
  /** 操作风险 1–5 */
  risk: number
  /** 适用环境一句话 */
  scene: string
  tags: string[]
  sections: SurvivalSection[]
}

export interface SurvivalCategory {
  id: string
  name: string
  mark: string
  desc: string
}

export const survivalGuides = ((seed as unknown as { survivalGuides?: SurvivalGuide[] }).survivalGuides ?? []) as SurvivalGuide[]
export const survivalCategories = ((seed as unknown as { survivalCategories?: SurvivalCategory[] }).survivalCategories ?? []) as SurvivalCategory[]
export const survivalNote = (seed as unknown as { survivalNote?: string }).survivalNote ?? ''

export function getSurvival(id: string): SurvivalGuide | undefined {
  return survivalGuides.find((s) => s.id === id)
}

export function getSurvivalCategory(id: string): SurvivalCategory | undefined {
  return survivalCategories.find((c) => c.id === id)
}

/** 求生门类名（未知门类回落原值，避免数据缺失时 UI 空白） */
export function survivalCategoryName(id: string): string {
  return getSurvivalCategory(id)?.name ?? id
}

/** 每个求生门类的条目数，按 categories.json 顺序 */
export function survivalCounts(): { category: SurvivalCategory; count: number }[] {
  return survivalCategories.map((c) => ({ category: c, count: survivalGuides.filter((s) => s.category === c.id).length }))
}

/* ================= 疾病医学（content/medical） ================= */

export interface MedicalSection {
  heading: string
  body: string
}

export interface MedicalGuide {
  id: string
  title: string
  subtitle: string
  /** 医学门类 id（见 medicalCategories） */
  category: string
  /** 紧急度 1–5：5 = 立即识别/救命 */
  priority: number
  /** 上手难度 1–5 */
  difficulty: number
  /** 操作风险 1–5 */
  risk: number
  /** 适用场景一句话 */
  scene: string
  tags: string[]
  sections: MedicalSection[]
}

export interface MedicalCategory {
  id: string
  name: string
  mark: string
  desc: string
}

export const medicalGuides = ((seed as unknown as { medicalGuides?: MedicalGuide[] }).medicalGuides ?? []) as MedicalGuide[]
export const medicalCategories = ((seed as unknown as { medicalCategories?: MedicalCategory[] }).medicalCategories ?? []) as MedicalCategory[]
export const medicalNote = (seed as unknown as { medicalNote?: string }).medicalNote ?? ''

export function getMedical(id: string): MedicalGuide | undefined {
  return medicalGuides.find((m) => m.id === id)
}

export function getMedicalCategory(id: string): MedicalCategory | undefined {
  return medicalCategories.find((c) => c.id === id)
}

/** 医学门类名（未知门类回落原值，避免数据缺失时 UI 空白） */
export function medicalCategoryName(id: string): string {
  return getMedicalCategory(id)?.name ?? id
}

/** 每个医学门类的条目数，按 categories.json 顺序 */
export function medicalCounts(): { category: MedicalCategory; count: number }[] {
  return medicalCategories.map((c) => ({ category: c, count: medicalGuides.filter((m) => m.category === c.id).length }))
}

/* ================= 文化经商（content/culture） ================= */

export interface CultureSection {
  heading: string
  body: string
}

export interface CultureGuide {
  id: string
  title: string
  subtitle: string
  /** 门类 id（见 cultureCategories） */
  category: string
  /** 紧要度 1–5：5 = 落地/做生意最先要懂 */
  priority: number
  /** 上手难度 1–5 */
  difficulty: number
  /** 踩错风险 1–5 */
  risk: number
  /** 适用场景一句话 */
  scene: string
  tags: string[]
  sections: CultureSection[]
}

export interface CultureCategory {
  id: string
  name: string
  mark: string
  desc: string
}

/** 币制档案：主币 / 辅币 / 成色 / 购买力锚点 */
export interface CultureMoney {
  id: string
  era: string
  region: string
  name: string
  main: string
  sub?: string
  fineness?: string
  /** 购买力锚点：米价、日工钱 */
  anchor: string
  note: string
  source?: string
}

/** 商品套利：产地价 / 销地价 / 价差区间（数量级，非报价单） */
export interface CulturePrice {
  id: string
  good: string
  origin: string
  dest: string
  era: string
  fromPrice: string
  toPrice: string
  multipleMin: number
  multipleMax: number
  /** 体积重量与保存特性 */
  bulk: string
  risk: string
  note: string
  source?: string
}

/** 贸易路线：里程 / 单程耗时 / 季节窗口 / 主要货 / 风险 */
export interface CultureRoute {
  id: string
  name: string
  origin: string
  dest: string
  km: number
  days: string
  season: string
  goods: string
  risk: string
  note: string
  source?: string
}

export const cultureGuides = ((seed as unknown as { cultureGuides?: CultureGuide[] }).cultureGuides ?? []) as CultureGuide[]
export const cultureCategories = ((seed as unknown as { cultureCategories?: CultureCategory[] }).cultureCategories ?? []) as CultureCategory[]
export const cultureNote = (seed as unknown as { cultureNote?: string }).cultureNote ?? ''
export const cultureSources = ((seed as unknown as { cultureSources?: string[] }).cultureSources ?? []) as string[]
export const cultureMoney = ((seed as unknown as { cultureMoney?: CultureMoney[] }).cultureMoney ?? []) as CultureMoney[]
export const culturePrices = ((seed as unknown as { culturePrices?: CulturePrice[] }).culturePrices ?? []) as CulturePrice[]
export const cultureRoutes = ((seed as unknown as { cultureRoutes?: CultureRoute[] }).cultureRoutes ?? []) as CultureRoute[]
export const cultureMarketNote = (seed as unknown as { cultureMarketNote?: string }).cultureMarketNote ?? ''
export const cultureMarketSources = ((seed as unknown as { cultureMarketSources?: string[] }).cultureMarketSources ?? []) as string[]

export function getCulture(id: string): CultureGuide | undefined {
  return cultureGuides.find((c) => c.id === id)
}

export function getCultureCategory(id: string): CultureCategory | undefined {
  return cultureCategories.find((c) => c.id === id)
}

/** 门类名（未知门类回落原值，避免数据缺失时 UI 空白） */
export function cultureCategoryName(id: string): string {
  return getCultureCategory(id)?.name ?? id
}

/** 每个门类的条目数，按 categories.json 顺序 */
export function cultureCounts(): { category: CultureCategory; count: number }[] {
  return cultureCategories.map((c) => ({ category: c, count: cultureGuides.filter((g) => g.category === c.id).length }))
}

/** 价差区间文案：8 → "8 倍"，5–20 → "5–20 倍" */
export function culturePriceMultiple(p: CulturePrice): string {
  return p.multipleMin === p.multipleMax ? `${p.multipleMin} 倍` : `${p.multipleMin}–${p.multipleMax} 倍`
}

/** 搜索命中来源：八节条目直接进详情，币制/价差/路线回到对应视图 */
export type CultureTarget = { kind: 'guide' | 'money' | 'price' | 'route'; id: string }

export function cultureSearchTarget(id: string): CultureTarget | null {
  if (cultureGuides.some((g) => g.id === id)) return { kind: 'guide', id }
  if (cultureMoney.some((m) => m.id === id)) return { kind: 'money', id }
  if (culturePrices.some((p) => p.id === id)) return { kind: 'price', id }
  if (cultureRoutes.some((r) => r.id === id)) return { kind: 'route', id }
  return null
}

/* ================= 矿藏图鉴（content/minerals） ================= */

export type MineralEra = 'neolithic' | 'bronze' | 'iron' | 'classical' | 'modern'
/** ancient = 奴隶制社会及以前已知/可用；later = 后世才发现，只作警示 */
export type MineralStatus = 'ancient' | 'later'

export interface MineralCategory {
  id: string
  name: string
  mark: string
  desc: string
  hint: string
  /** 常见矿床类型与找矿标志 */
  geology: string
  /** 肉眼识别要点 */
  identify: string
  /** 古代用途 */
  ancientUse: string
  /** 冶炼 / 加工方式 */
  smelt: string
  /** 主要风险 */
  risk: string
}

/** 矿区尺度预设：1:100 万，图上 1 cm ≈ 10 km（沿用「1:30 公里 = 1:30 万」的口径） */
export const MINERAL_MAP_DENOM = 1_000_000
export const MINERAL_MAP_LABEL = '约 1:100 万（1 cm ≈ 10 km）'

export interface MineralSite {
  id: string
  name: string
  /** 古称 / 史书中的地名 */
  ancient: string
  /** 今地名与国家 */
  modern: string
  category: string
  /** 具体矿种，如「砂金 / 岩金」 */
  material: string
  lon: number
  lat: number
  /** 1 = 世界级必知；2 = 区域级；3 = 补充点 */
  tier: 1 | 2 | 3
  /** 矿区示意半径（公里），仅用于地图范围显示 */
  radiusKm: number
  /** 最早开采/利用年代（考古推定） */
  since: string
  era: MineralEra
  status: MineralStatus
  /** 开采与冶炼方法 */
  method: string
  /** 历史背景、穿越用途与风险 */
  note: string
  source: string
}

export interface MineralFieldGuide {
  id: string
  title: string
  body: string
}

export interface MineralGuide {
  title: string
  intro: string
  fieldGuide: MineralFieldGuide[]
  note: string
  sources: string[]
}

export const mineralCategories = ((seed as unknown as { mineralCategories?: MineralCategory[] }).mineralCategories ?? []) as MineralCategory[]
export const mineralSites = ((seed as unknown as { mineralSites?: MineralSite[] }).mineralSites ?? []) as MineralSite[]
export const mineralGuide = ((seed as unknown as { mineralGuide?: MineralGuide }).mineralGuide ?? {
  title: '找矿、开矿与保命',
  intro: '',
  fieldGuide: [],
  note: '',
  sources: [],
}) as MineralGuide
export const mineralNote = (seed as unknown as { mineralNote?: string }).mineralNote ?? ''

export function getMineralSite(id: string): MineralSite | undefined {
  return mineralSites.find((s) => s.id === id)
}

export function getMineralCategory(id: string): MineralCategory | undefined {
  return mineralCategories.find((c) => c.id === id)
}

export function mineralCategoryName(id: string): string {
  return getMineralCategory(id)?.name ?? id
}

/** 每个分类的矿点数（含后世点），按 categories.json 顺序 */
export function mineralCounts(): { category: MineralCategory; count: number }[] {
  return mineralCategories.map((c) => ({ category: c, count: mineralSites.filter((s) => s.category === c.id).length }))
}

/** 古代可用矿点：默认视图的主体 */
export function ancientMineralSites(): MineralSite[] {
  return mineralSites.filter((s) => s.status === 'ancient')
}

/** 时代徽标文案 */
export const MINERAL_ERA_LABEL: Record<MineralEra, string> = {
  neolithic: '新石器',
  bronze: '青铜时代',
  iron: '铁器时代',
  classical: '古典时代',
  modern: '后世',
}

/* ================= 设计图纸（器具类条目） ================= */

export interface DrawingCallout {
  /** 部件编号，与 parts 对应 */
  no: number
  /** 引线落点（指向部件） */
  x: number
  y: number
  /** 编号圆圈位置 */
  tx: number
  ty: number
}

export interface DrawingPart {
  no: number
  name: string
  /** 规格与做法（实物尺寸） */
  spec: string
}

export interface TechDrawing {
  /** 对应科技条目 id */
  id: string
  title: string
  /** SVG viewBox "0 0 w h" */
  view: string
  /** 比例/单位说明 */
  scale: string
  intro: string
  /** 图形标记（原始 SVG 片段，构建时已校验无脚本） */
  body: string
  callouts: DrawingCallout[]
  parts: DrawingPart[]
  notes?: string[]
  order?: number
}

export interface DynastyEvent {
  year: number
  title: string
  note: string
  /** 重要度 1–5（01 §4.6）：≥4 实心圆 / =3 空心环 / <3 无标记；数据缺省按 2 处理 */
  importance?: number
}

/* ================= 王朝知识库（中国 + 世界） ================= */

export interface EraName {
  name: string
  start: number
  end: number
}

export interface MonarchEvent {
  year: number
  title: string
  note: string
}

export interface Official {
  name: string
  role: string
  note?: string
}

export interface Monarch {
  name: string
  /** 庙号、尊号或头衔（如「明太祖」「苏莱曼一世」） */
  title?: string
  /** 合并型条目中的子政权（如「曹魏」「蜀汉」）；单政权条目可省略 */
  polity?: string
  reignStart: number
  reignEnd: number
  eraNames?: EraName[]
  achievements?: string[]
  evaluation?: string
  officials?: Official[]
  events?: MonarchEvent[]
  note?: string
}

export interface Continent {
  id: string
  name: string
  mark: string
  desc?: string
  regions: { id: string; name: string }[]
}

export interface PolityType {
  id: string
  name: string
}

export interface Dynasty {
  id: string
  name: string
  fullName?: string
  nameEn?: string
  aliases?: string[]
  /** china = 中国政权（与疆域时代对应）；world = 世界政权 */
  scope?: 'china' | 'world'
  continent: string
  region: string
  /** 政体类型 id（见 polityTypes） */
  type: string
  start: number
  end: number
  capital: string
  founder: string
  royal?: string
  summary: string
  sources?: string[]
  disputed?: boolean
  events: DynastyEvent[]
  monarchs: Monarch[]
}

/** 旧代码沿用名 */
export type Polity = Dynasty

export interface MapRegion {
  id: string
  name: string
  label: [number, number]
  polygon: [number, number][]
}

export interface Era {
  id: string
  name: string
  start: number
  end: number
  desc: string
  control: Record<string, ControlType>
  /**
   * 区域 → 政权/势力名的覆盖项：同一时代并立多个政权时（三国、东晋十六国、
   * 南北朝、五代十国、宋辽夏金…）用它标出「哪块地归谁」。
   * 未登记的区域回落到该时代的王朝名（单政权时代无需重复登记）。
   */
  holders?: Record<string, string>
  /**
   * 区域 → 本朝设在边地的都护府 / 羁縻机构名（v1.1.0）。
   * 语义上属于本朝（不是并立政权）：地图用本朝色填充，机构名作副标签，
   * 与 holders 互斥（同一区域不能既属本朝机构又属并立政权）。
   */
  offices?: Record<string, string>
  foreignLabels: { name: string; at: string }[]
  world: { name: string; note: string }[]
}

/** 某时代某区域的实际政权名；无有效控制（none）时返回 null */
export function eraRegionHolder(era: Era, regionId: string): string | null {
  const type = era.control[regionId]
  if (!type || type === 'none') return null
  return era.holders?.[regionId] ?? era.name
}

/** 某时代某区域的羁縻 / 都护机构名（属于本朝），无则 null */
export function eraRegionOffice(era: Era, regionId: string): string | null {
  const type = era.control[regionId]
  if (!type || type === 'none') return null
  return era.offices?.[regionId] ?? null
}

export interface EraHolderGroup {
  name: string
  /** 政权色序号 1–8，对应 CSS 变量 --pol-1 … --pol-8 */
  colorIndex: number
  /** 辖区 id，按 mapRegions 顺序 */
  regionIds: string[]
  /** 其中直辖（core）的区域数 */
  coreCount: number
}

/**
 * 某时代的政权分区：按辖区数降序（本朝主体在前），同数时按区域出现顺序。
 * 颜色序号即数组下标 % 8 + 1，保证同一时代内政权配色稳定。
 */
export function eraHolderGroups(era: Era): EraHolderGroup[] {
  const map = new Map<string, EraHolderGroup>()
  for (const r of mapRegions) {
    const name = eraRegionHolder(era, r.id)
    if (!name) continue
    let g = map.get(name)
    if (!g) {
      g = { name, colorIndex: 0, regionIds: [], coreCount: 0 }
      map.set(name, g)
    }
    g.regionIds.push(r.id)
    if (era.control[r.id] === 'core') g.coreCount += 1
  }
  return [...map.values()]
    .sort((a, b) => b.regionIds.length - a.regionIds.length || b.coreCount - a.coreCount)
    .map((g, i) => ({ ...g, colorIndex: (i % 8) + 1 }))
}

/** 政权色（CSS 变量名）：供图例与地图同源取色 */
export function eraHolderColor(index: number): string {
  return `var(--pol-${index})`
}


/* ================= 全球史地（地球仪 / 平面世界图） ================= */

export type GlobalControl = 'core' | 'vassal' | 'sphere' | 'contested'

export interface GlobalPower {
  id: string
  name: string
  /** empire|kingdom|republic|city-states|khanate|caliphate|dynasty|tribe|colony|union */
  type: string
  control: GlobalControl
  /** 简化疆域多边形：[经度,纬度][]，示意非精确 */
  polygon: [number, number][]
  note: string
  /** 疆域有争议或史料不足 */
  disputed: boolean
  source: string
}

export interface GlobalPeriod {
  id: string
  year: number
  label: string
  title: string
  summary: string
  powers: GlobalPower[]
  /** 相对上一期的关键边界变化 */
  changes: string[]
}

export interface WorldLand {
  meta: { name: string; source: string; license: string; note: string; ringCount: number; pointCount: number }
  land: [number, number][][]
}

export const globalPeriods = (seed.globalPeriods ?? []) as unknown as GlobalPeriod[]
export const worldLand = (seed.worldLand ?? null) as unknown as WorldLand | null
export const globalMeta = (seed.globalMeta ?? { note: '', sources: [] as string[] }) as { note: string; sources: string[] }

export const globalControlLabels: Record<GlobalControl, string> = {
  core: '直辖实控',
  vassal: '属国羁縻',
  sphere: '势力范围',
  contested: '争夺争议',
}

export function getGlobalPeriod(id: string): GlobalPeriod | undefined {
  return globalPeriods.find((p) => p.id === id)
}

/** 多边形质心（用于地图标签与定位） */
export function polygonCentroid(polygon: [number, number][]): [number, number] {
  let x = 0
  let y = 0
  let n = 0
  for (const [lon, lat] of polygon) { x += lon; y += lat; n++ }
  return n ? [x / n, y / n] : [0, 0]
}

/* ================= 金手指前置知识图谱 ================= */

export interface KNode {
  id: string
  name: string
  cat: string
  era: string
  summary: string
  /** 就地取材的多样化方案 */
  obtain: string[]
  steps: string[]
  params: string[]
  risks: string[]
  source: string
  gf: string[]
}

export interface KEdge {
  from: string
  to: string
  /** prereq 前置知识 / alt 替代方案 / tool 工具设备 / product 衍生应用 */
  type: string
  note?: string
}

export interface Knowledge {
  meta: { version: number; note: string; builtAt: string }
  categories: { id: string; name: string }[]
  nodes: KNode[]
  edges: KEdge[]
  edgeTypes: Record<string, string>
}

export const knowledge = (seed.knowledge ?? null) as unknown as Knowledge | null
export const kNodes = knowledge?.nodes ?? []
export const kEdges = knowledge?.edges ?? []

export function getKNode(id: string): KNode | undefined {
  return kNodes.find((n) => n.id === id)
}

/** 邻居（含边）：双向 */
export function kNeighbors(id: string): { node: KNode; edge: KEdge }[] {
  const out: { node: KNode; edge: KEdge }[] = []
  for (const e of kEdges) {
    if (e.from === id) {
      const n = getKNode(e.to)
      if (n) out.push({ node: n, edge: e })
    } else if (e.to === id) {
      const n = getKNode(e.from)
      if (n) out.push({ node: n, edge: e })
    }
  }
  return out
}

/** 某篇金手指的前置节点（prereq + tool 边指向它） */
export function prereqsForGf(gfId: string): KNode[] {
  const out: KNode[] = []
  const seen = new Set<string>()
  for (const e of kEdges) {
    if (e.to === gfId && (e.type === 'prereq' || e.type === 'tool') && !seen.has(e.from)) {
      const n = getKNode(e.from)
      if (n) { out.push(n); seen.add(e.from) }
    }
  }
  return out
}

export const goldenFingers = seed.goldenFingers as unknown as GoldenFinger[]
export const techDomains = ((seed as unknown as { techDomains?: TechDomain[] }).techDomains ?? []) as TechDomain[]
export const techNote = (seed as unknown as { techNote?: string }).techNote ?? ''
export const techDrawings = ((seed as unknown as { techDrawings?: TechDrawing[] }).techDrawings ?? []) as TechDrawing[]

/* ================= 科技总目录（M3 详解 + M5 科技树） ================= */

/** 可行性分级：从徒手到仅参考，industrial / reference 明确不可徒手复现 */
export type TechFeasibility = 'hand' | 'workshop' | 'workshop-plus' | 'industrial' | 'reference'

export interface TechFeasibilityDef {
  id: TechFeasibility
  name: string
  desc: string
}

export interface TechCatalogItem {
  id: string
  /** entry = 八节长文详解；node = 科技树节点 */
  kind: 'entry' | 'node'
  name: string
  subtitle: string
  /** 门类 id，见 techDomains */
  domain: string
  /** 制造难度 1–5，5 = 最难 */
  difficulty: number
  feasibility: TechFeasibility
  era: string
  summary: string
  tags: string[]
  profit: number | null
  risk: number | null
  hasDrawing: boolean
  /** 详解条目 id（kind=entry 时与 id 相同） */
  entryId: string | null
  /** 知识图谱节点 id（节点内容来自图谱时可直达图谱） */
  kgId: string | null
  obtain: string[]
  steps: string[]
  params: string[]
  risks: string[]
  /** 真实性与可行性警示（industrial / reference 尤其重要） */
  caution: string | null
  source: string
  /** 前置目录条目 id */
  prereqs: string[]
}

export interface TechCatalogMeta {
  total: number
  entries: number
  nodes: number
  domains: number
  feasibility: Record<string, number>
}

export const techCatalog = ((seed as unknown as { techCatalog?: TechCatalogItem[] }).techCatalog ?? []) as TechCatalogItem[]
export const techFeasibility = ((seed as unknown as { techFeasibility?: TechFeasibilityDef[] }).techFeasibility ?? []) as TechFeasibilityDef[]
export const techCatalogMeta = ((seed as unknown as { techCatalogMeta?: TechCatalogMeta }).techCatalogMeta ?? {
  total: techCatalog.length,
  entries: techCatalog.filter((x) => x.kind === 'entry').length,
  nodes: techCatalog.filter((x) => x.kind === 'node').length,
  domains: techDomains.length,
  feasibility: {},
}) as TechCatalogMeta

/** 取某条目的设计图纸（没有则 undefined） */
export function drawingFor(gfId: string): TechDrawing | undefined {
  return techDrawings.find((d) => d.id === gfId)
}

export function getTechDomain(id: string): TechDomain | undefined {
  return techDomains.find((d) => d.id === id)
}

/** 门类名（未知门类回落原值，避免数据缺失时 UI 出现空白） */
export function domainName(id: string): string {
  return getTechDomain(id)?.name ?? id
}

/** 每个门类的目录条目数，按 techDomains 顺序 */
export function techCounts(): { domain: TechDomain; count: number }[] {
  return techDomains.map((d) => ({ domain: d, count: techCatalog.filter((x) => x.domain === d.id).length }))
}

export function getTechCatalogItem(id: string): TechCatalogItem | undefined {
  return techCatalog.find((x) => x.id === id)
}

export function techFeasibilityDef(id: string): TechFeasibilityDef | undefined {
  return techFeasibility.find((f) => f.id === id)
}

/** 可行性名称（未知回落原值，避免空标签） */
export function techFeasibilityName(id: string): string {
  return techFeasibilityDef(id)?.name ?? id
}

/** 某目录条目的前置条目（已解析为目录项） */
export function techPrereqItems(id: string): TechCatalogItem[] {
  const item = getTechCatalogItem(id)
  if (!item) return []
  return item.prereqs.map(getTechCatalogItem).filter((x): x is TechCatalogItem => x != null)
}

/** 以某条目为前置的后续条目（科技树中的「衍生」方向） */
export function techDependents(id: string): TechCatalogItem[] {
  return techCatalog.filter((x) => x.prereqs.includes(id))
}

export const dynasties = seed.dynasties as unknown as Dynasty[]
export const dynastiesMeta = seed.dynastiesMeta as { name: string; note: string }

/* ================= 王朝知识库数据与查询 ================= */

interface TimelineMeta {
  name: string
  note: string
  sources: string[]
  range: { start: number; end: number; step: number }
  continents: Continent[]
  polityTypes: PolityType[]
  counts: {
    polities: number
    china: number
    world: number
    monarchs: number
    continents: Record<string, number>
  }
}

export const polities = ((seed as unknown as { polities?: Dynasty[] }).polities ?? []) as Dynasty[]
export const timelineMeta = ((seed as unknown as { timelineMeta?: TimelineMeta }).timelineMeta ?? {
  name: '世界王朝知识库',
  note: '',
  sources: [],
  range: { start: -3500, end: 2000, step: 10 },
  continents: [],
  polityTypes: [],
  counts: { polities: 0, china: 0, world: 0, monarchs: 0, continents: {} },
}) as TimelineMeta
export const continents = timelineMeta.continents
export const polityTypes = timelineMeta.polityTypes

export function getPolity(id: string): Dynasty | undefined {
  return polities.find((p) => p.id === id)
}

export function getMonarchs(id: string): Monarch[] {
  return getPolity(id)?.monarchs ?? []
}

export function continentName(id: string): string {
  return continents.find((c) => c.id === id)?.name ?? id
}

export function regionName(continentId: string, regionId: string): string {
  return continents.find((c) => c.id === continentId)?.regions.find((r) => r.id === regionId)?.name ?? regionId
}

export function polityTypeName(id: string): string {
  return polityTypes.find((t) => t.id === id)?.name ?? id
}

/** 君主在位年数（含首尾，跨公元前后按算术差 +1） */
export function reignLength(m: Monarch): number {
  return Math.max(0, m.reignEnd - m.reignStart + 1)
}
export const mapRegions = seed.mapRegions as unknown as MapRegion[]
export const mapProjection = seed.mapProjection as {
  lonMin: number
  lonMax: number
  latMin: number
  latMax: number
  width: number
  height: number
}
export const mapNote = seed.mapNote as string
export const eras = seed.eras as unknown as Era[]
export const controlTypes = seed.controlTypes as Record<ControlType, string>
export const seedVersion = seed.version as number
export const builtAt = seed.builtAt as string

/** 年代格式化：-221 → "前221"，202 → "202" */
export function fmtYear(y: number): string {
  if (y < 0) return `前${-y}`
  return String(y)
}

/** 公元前后 + "约" */
export function fmtRange(start: number, end: number): string {
  return `${fmtYear(start)} – ${fmtYear(end)}`
}

export function findEraByYear(year: number): Era {
  let best = eras[0]
  for (const e of eras) {
    if (year >= e.start) best = e
  }
  return best
}

export function getGoldenFinger(id: string): GoldenFinger | undefined {
  return goldenFingers.find((g) => g.id === id)
}

export function getDynasty(id: string): Dynasty | undefined {
  return getPolity(id) ?? dynasties.find((d) => d.id === id)
}

export function getEra(id: string): Era | undefined {
  return eras.find((e) => e.id === id)
}

export interface SearchHit {
  kind: 'golden' | 'technode' | 'medical' | 'survival' | 'dynasty' | 'era' | 'global' | 'mineral' | 'culture'
  id: string
  title: string
  subtitle: string
  score: number
  /** 命中片段：命中字段前后各 30 字（渲染层用 React 节点高亮，防 XSS） */
  snippet?: { field: string; text: string }
}

/** 取命中字段的上下文片段：前后各 30 字 */
function makeSnippet(text: string, q: string, field: string): { field: string; text: string } | undefined {
  const i = text.toLowerCase().indexOf(q)
  if (i < 0) return undefined
  const start = Math.max(0, i - 30)
  const end = Math.min(text.length, i + q.length + 30)
  return {
    field,
    text: `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`,
  }
}

export function searchAll(query: string): SearchHit[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const hits: SearchHit[] = []

  for (const g of goldenFingers) {
    let score = 0
    let snippet: SearchHit['snippet']
    const draw = drawingFor(g.id)
    const fields: [number, string, string][] = [
      [10, g.title, '标题'],
      [6, domainName(g.domain), '板块'],
      [5, g.subtitle, '副题'],
      [5, g.tags.join(' '), '标签'],
      [2, g.era, '时代'],
      [3, draw ? draw.parts.map((p) => `${p.name} ${p.spec}`).join(' ') : '', '图纸'],
      [2, g.sections.map((s) => `${s.heading} ${s.body}`).join('\n'), '正文'],
    ]
    for (const [w, text, field] of fields) {
      if (text.toLowerCase().includes(q)) {
        score += w
        if (!snippet) snippet = makeSnippet(text, q, field)
      }
    }
    if (score > 0) hits.push({ kind: 'golden', id: g.id, title: g.title, subtitle: g.subtitle, score, snippet })
  }

  /* 科技树节点：详解条目已由 golden 索引，这里只索引 node，避免重复 */
  for (const t of techCatalog) {
    if (t.kind !== 'node') continue
    let score = 0
    let snippet: SearchHit['snippet']
    const draw = drawingFor(t.id)
    const fields: [number, string, string][] = [
      [10, t.name, '名称'],
      [6, domainName(t.domain), '门类'],
      [5, t.summary, '简介'],
      [5, t.tags.join(' '), '标签'],
      [3, t.era, '时代'],
      [3, draw ? `${draw.title} ${draw.parts.map((p) => `${p.name} ${p.spec}`).join(' ')}` : '', '图纸'],
      [2, t.caution ?? '', '边界'],
      [2, t.prereqs.map((pid) => getTechCatalogItem(pid)?.name ?? '').join(' '), '前置'],
    ]
    for (const [w, text, field] of fields) {
      if (text.toLowerCase().includes(q)) {
        score += w
        if (!snippet) snippet = makeSnippet(text, q, field)
      }
    }
    if (score > 0) {
      hits.push({
        kind: 'technode',
        id: t.id,
        title: t.name,
        subtitle: `${domainName(t.domain)} · 难度 ${stars(t.difficulty)} · ${techFeasibilityName(t.feasibility)}`,
        score,
        snippet,
      })
    }
  }

  for (const s of mineralSites) {
    let score = 0
    let snippet: SearchHit['snippet']
    const fields: [number, string, string][] = [
      [10, s.name, '矿点'],
      [8, s.modern, '今地名'],
      [7, s.ancient, '古称'],
      [6, `${mineralCategoryName(s.category)} ${s.material}`, '矿种'],
      [4, s.since, '年代'],
      [3, s.method, '开采'],
      [2, `${s.note} ${s.source}`, '说明'],
    ]
    for (const [w, text, field] of fields) {
      if (text.toLowerCase().includes(q)) {
        score += w
        if (!snippet) snippet = makeSnippet(text, q, field)
      }
    }
    if (score > 0) {
      hits.push({
        kind: 'mineral',
        id: s.id,
        title: s.name,
        subtitle: `${mineralCategoryName(s.category)} · ${s.modern}${s.status === 'later' ? ' · 后世发现' : ` · ${s.since}`}`,
        score,
        snippet,
      })
    }
  }

  for (const m of medicalGuides) {
    let score = 0
    let snippet: SearchHit['snippet']
    const fields: [number, string, string][] = [
      [10, m.title, '标题'],
      [6, medicalCategoryName(m.category), '门类'],
      [5, m.subtitle, '副题'],
      [5, m.tags.join(' '), '标签'],
      [3, m.scene, '场景'],
      [2, m.sections.map((x) => `${x.heading} ${x.body}`).join('\n'), '正文'],
    ]
    for (const [w, text, field] of fields) {
      if (text.toLowerCase().includes(q)) {
        score += w
        if (!snippet) snippet = makeSnippet(text, q, field)
      }
    }
    if (score > 0) hits.push({ kind: 'medical', id: m.id, title: m.title, subtitle: m.subtitle, score, snippet })
  }

  for (const c of cultureGuides) {
    let score = 0
    let snippet: SearchHit['snippet']
    const fields: [number, string, string][] = [
      [10, c.title, '标题'],
      [6, cultureCategoryName(c.category), '门类'],
      [5, c.subtitle, '副题'],
      [5, c.tags.join(' '), '标签'],
      [3, c.scene, '场景'],
      [2, c.sections.map((x) => `${x.heading} ${x.body}`).join('\n'), '正文'],
    ]
    for (const [w, text, field] of fields) {
      if (text.toLowerCase().includes(q)) {
        score += w
        if (!snippet) snippet = makeSnippet(text, q, field)
      }
    }
    if (score > 0) hits.push({ kind: 'culture', id: c.id, title: c.title, subtitle: c.subtitle, score, snippet })
  }

  for (const m of cultureMoney) {
    let score = 0
    let snippet: SearchHit['snippet']
    const fields: [number, string, string][] = [
      [10, `${m.name} ${m.main}`, '币制'],
      [7, m.era, '年代'],
      [6, m.region, '地区'],
      [5, m.anchor, '购买力'],
      [4, `${m.sub ?? ''} ${m.fineness ?? ''}`, '成色'],
      [3, m.note, '说明'],
    ]
    for (const [w, text, field] of fields) {
      if (text.toLowerCase().includes(q)) {
        score += w
        if (!snippet) snippet = makeSnippet(text, q, field)
      }
    }
    if (score > 0) {
      hits.push({ kind: 'culture', id: m.id, title: `${m.name}`, subtitle: `${m.era} · ${m.region} · ${m.main}`, score, snippet })
    }
  }

  for (const p of culturePrices) {
    let score = 0
    let snippet: SearchHit['snippet']
    const fields: [number, string, string][] = [
      [10, p.good, '商品'],
      [6, `${p.origin} ${p.dest}`, '产销地'],
      [5, p.era, '年代'],
      [5, p.note, '说明'],
      [4, `${p.bulk} ${p.risk}`, '运费与风险'],
      [3, `${p.fromPrice} ${p.toPrice}`, '价格'],
    ]
    for (const [w, text, field] of fields) {
      if (text.toLowerCase().includes(q)) {
        score += w
        if (!snippet) snippet = makeSnippet(text, q, field)
      }
    }
    if (score > 0) {
      hits.push({
        kind: 'culture',
        id: p.id,
        title: `${p.good} · 跨区价差`,
        subtitle: `${p.origin} → ${p.dest} · ${culturePriceMultiple(p)}（${p.era}）`,
        score,
        snippet,
      })
    }
  }

  for (const r of cultureRoutes) {
    let score = 0
    let snippet: SearchHit['snippet']
    const fields: [number, string, string][] = [
      [10, r.name, '路线'],
      [7, r.origin, '起点'],
      [7, r.dest, '终点'],
      [5, r.goods, '主要货'],
      [4, r.season, '季节'],
      [3, `${r.days} ${r.risk} ${r.note}`, '说明'],
    ]
    for (const [w, text, field] of fields) {
      if (text.toLowerCase().includes(q)) {
        score += w
        if (!snippet) snippet = makeSnippet(text, q, field)
      }
    }
    if (score > 0) {
      hits.push({
        kind: 'culture',
        id: r.id,
        title: r.name,
        subtitle: `${r.origin} → ${r.dest} · ${r.km} km · ${r.days}`,
        score,
        snippet,
      })
    }
  }

  for (const s of survivalGuides) {
    let score = 0
    let snippet: SearchHit['snippet']
    const fields: [number, string, string][] = [
      [10, s.title, '标题'],
      [6, survivalCategoryName(s.category), '门类'],
      [5, s.subtitle, '副题'],
      [5, s.tags.join(' '), '标签'],
      [3, s.scene, '场景'],
      [2, s.sections.map((x) => `${x.heading} ${x.body}`).join('\n'), '正文'],
    ]
    for (const [w, text, field] of fields) {
      if (text.toLowerCase().includes(q)) {
        score += w
        if (!snippet) snippet = makeSnippet(text, q, field)
      }
    }
    if (score > 0) hits.push({ kind: 'survival', id: s.id, title: s.title, subtitle: s.subtitle, score, snippet })
  }

  for (const d of polities) {
    let score = 0
    let snippet: SearchHit['snippet']
    const fields: [number, string, string][] = [
      [10, `${d.name} ${d.fullName ?? ''} ${d.nameEn ?? ''} ${(d.aliases ?? []).join(' ')}`, '名称'],
      [4, d.royal ?? '', '皇族'],
      [3, d.summary, '总评'],
      [2, d.capital, '都城'],
      [3, d.monarchs.map((m) => `${m.title ?? ''} ${m.name} ${(m.eraNames ?? []).map((e) => e.name).join(' ')}`).join(' '), '君主'],
      [2, d.events.map((e) => `${e.title} ${e.note}`).join('\n'), '大事记'],
    ]
    for (const [w, text, field] of fields) {
      if (text.toLowerCase().includes(q)) {
        score += w
        if (!snippet) snippet = makeSnippet(text, q, field)
      }
    }
    if (score > 0) {
      hits.push({
        kind: 'dynasty',
        id: d.id,
        title: d.name,
        subtitle: `${fmtRange(d.start, d.end)} · ${continentName(d.continent)}${d.monarchs.length ? ` · ${d.monarchs.length} 位君主` : ''}`,
        score,
        snippet,
      })
    }
  }

  for (const e of eras) {
    let score = 0
    let snippet: SearchHit['snippet']
    const fields: [number, string, string][] = [
      [8, e.name, '名称'],
      [2, e.desc, '描述'],
    ]
    for (const [w, text, field] of fields) {
      if (text.toLowerCase().includes(q)) {
        score += w
        if (!snippet) snippet = makeSnippet(text, q, field)
      }
    }
    if (score > 0) hits.push({ kind: 'era', id: e.id, title: e.name, subtitle: fmtRange(e.start, e.end), score, snippet })
  }

  /* 全球史地：时期标题 / 政权名 */
  for (const p of globalPeriods) {
    let score = 0
    let snippet: SearchHit['snippet']
    const fields: [number, string, string][] = [
      [8, `${p.label} ${p.title}`, '时期'],
      [2, p.summary, '概述'],
      [6, p.powers.map((w) => w.name).join(' '), '政权'],
    ]
    for (const [w, text, field] of fields) {
      if (text.toLowerCase().includes(q)) {
        score += w
        if (!snippet) snippet = makeSnippet(text, q, field)
      }
    }
    if (score > 0) hits.push({ kind: 'global', id: p.id, title: `${p.label} · ${p.title}`, subtitle: p.summary, score, snippet })
  }

  return hits.sort((a, b) => b.score - a.score)
}

export function stars(n: number): string {
  return '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n))
}
