#!/usr/bin/env node
/**
 * 内容构建管线：content/ (Markdown + JSON) → app/src/data/seed.json
 * 用法：node tools/build-content.mjs
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = join(ROOT, 'content');
const OUT = join(ROOT, 'app', 'src', 'data', 'seed.json');

function parseFrontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx < 1) continue;
    const key = line.slice(0, idx).trim();
    const raw = line.slice(idx + 1).trim();
    if (raw.startsWith('[') && raw.endsWith(']')) {
      meta[key] = raw.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (/^-?\d+$/.test(raw)) {
      meta[key] = Number(raw);
    } else {
      meta[key] = raw.replace(/^"|"$/g, '');
    }
  }
  return { meta, body: m[2] };
}

function parseSections(body) {
  const sections = [];
  let current = null;
  for (const line of body.split('\n')) {
    const h = line.match(/^##\s+(.*)$/);
    if (h) {
      if (current) sections.push(current);
      current = { heading: h[1].trim(), lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  if (current) sections.push(current);
  return sections.map((s) => ({ heading: s.heading, body: s.lines.join('\n').trim() }));
}

function readJson(p) {
  return JSON.parse(readFileSync(p, 'utf-8'));
}

function readMarkdownDir(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const { meta, body } = parseFrontmatter(readFileSync(join(dir, f), 'utf-8'));
      return { ...meta, sections: parseSections(body) };
    });
}

const goldenFingers = readMarkdownDir(join(CONTENT, 'golden-finger'));

/* ================= 求生指南：门类 + 八节固定条目 ================= */
const SURVIVAL_SECTIONS = [
  '一句话原则',
  '适用场景',
  '立即行动',
  '就地取材',
  '操作要点',
  '常见错误',
  '危险信号',
  '地域与时代变体',
];
const survivalGuides = readMarkdownDir(join(CONTENT, 'survival'));
const survivalPath = join(CONTENT, 'survival', 'categories.json');
const survivalData = readJson(survivalPath);
const survivalCategories = survivalData.categories || [];
if (survivalCategories.length === 0) throw new Error('survival/categories.json 未定义任何门类');
const survivalCatIds = new Set();
for (const c of survivalCategories) {
  for (const k of ['id', 'name', 'mark', 'desc']) {
    if (!c[k]) throw new Error(`求生门类缺少字段 ${k}（${c.id || '?'}）`);
  }
  if (survivalCatIds.has(c.id)) throw new Error(`重复的求生门类 id: ${c.id}`);
  survivalCatIds.add(c.id);
}
const survivalIds = new Set();
for (const s of survivalGuides) {
  for (const k of ['id', 'title', 'subtitle', 'category', 'priority', 'difficulty', 'risk', 'scene']) {
    if (s[k] === undefined || s[k] === '') throw new Error(`求生条目 ${s.id || '?'} 缺少字段 ${k}`);
  }
  if (survivalIds.has(s.id)) throw new Error(`重复的求生条目 id: ${s.id}`);
  survivalIds.add(s.id);
  if (!survivalCatIds.has(s.category)) throw new Error(`求生条目 ${s.id} 的 category「${s.category}」不在 categories.json 中`);
  const headings = s.sections.map((x) => x.heading);
  if (headings.length !== SURVIVAL_SECTIONS.length || headings.some((h, i) => h !== SURVIVAL_SECTIONS[i])) {
    throw new Error(`求生条目 ${s.id} 的章节不符合固定八节：${headings.join(' / ')}`);
  }
}
const emptySurvivalCats = survivalCategories.filter((c) => !survivalGuides.some((s) => s.category === c.id));
if (emptySurvivalCats.length) throw new Error(`以下求生门类没有任何条目: ${emptySurvivalCats.map((c) => c.name).join('、')}`);
/* 门类顺序内按优先级降序、同优先级按 id，保证列表稳定 */
const survivalCatOrder = new Map(survivalCategories.map((c, i) => [c.id, i]));
survivalGuides.sort(
  (a, b) =>
    (survivalCatOrder.get(a.category) ?? 99) - (survivalCatOrder.get(b.category) ?? 99) ||
    (b.priority ?? 0) - (a.priority ?? 0) ||
    String(a.id).localeCompare(String(b.id)),
);

/* ================= 疾病医学：门类 + 八节固定条目 ================= */
const MEDICAL_SECTIONS = [
  '一句话原则',
  '识别与判断',
  '立即处置',
  '用药与剂量',
  '就地取材',
  '常见错误与禁忌',
  '防护与预防',
  '风险、伦理与时代变体',
];
const medicalGuides = readMarkdownDir(join(CONTENT, 'medical'));
const medicalPath = join(CONTENT, 'medical', 'categories.json');
const medicalData = readJson(medicalPath);
const medicalCategories = medicalData.categories || [];
if (medicalCategories.length === 0) throw new Error('medical/categories.json 未定义任何门类');
const medicalCatIds = new Set();
for (const c of medicalCategories) {
  for (const k of ['id', 'name', 'mark', 'desc']) {
    if (!c[k]) throw new Error(`医学门类缺少字段 ${k}（${c.id || '?'}）`);
  }
  if (medicalCatIds.has(c.id)) throw new Error(`重复的医学门类 id: ${c.id}`);
  medicalCatIds.add(c.id);
}
const medicalIds = new Set();
for (const m of medicalGuides) {
  for (const k of ['id', 'title', 'subtitle', 'category', 'priority', 'difficulty', 'risk', 'scene']) {
    if (m[k] === undefined || m[k] === '') throw new Error(`医学条目 ${m.id || '?'} 缺少字段 ${k}`);
  }
  if (medicalIds.has(m.id)) throw new Error(`重复的医学条目 id: ${m.id}`);
  medicalIds.add(m.id);
  if (!medicalCatIds.has(m.category)) throw new Error(`医学条目 ${m.id} 的 category「${m.category}」不在 categories.json 中`);
  const headings = m.sections.map((x) => x.heading);
  if (headings.length !== MEDICAL_SECTIONS.length || headings.some((h, i) => h !== MEDICAL_SECTIONS[i])) {
    throw new Error(`医学条目 ${m.id} 的章节不符合固定八节：${headings.join(' / ')}`);
  }
}
const emptyMedicalCats = medicalCategories.filter((c) => !medicalGuides.some((m) => m.category === c.id));
if (emptyMedicalCats.length) throw new Error(`以下医学门类没有任何条目: ${emptyMedicalCats.map((c) => c.name).join('、')}`);
const medicalCatOrder = new Map(medicalCategories.map((c, i) => [c.id, i]));
medicalGuides.sort(
  (a, b) =>
    (medicalCatOrder.get(a.category) ?? 99) - (medicalCatOrder.get(b.category) ?? 99) ||
    (b.priority ?? 0) - (a.priority ?? 0) ||
    String(a.id).localeCompare(String(b.id)),
);

/* ================= 文化经商：门类 + 八节固定条目 + 币制/价差/路线 =================
 * 七个门类对应提纲 M7.1–M7.7；条目沿用「固定八节」长文格式，
 * 另附三张结构化表（币制 / 价差 / 路线），由页面直接渲染成对照视图。
 */
const CULTURE_SECTIONS = [
  '一句话原则',
  '适用年代与地域',
  '立即行动',
  '规矩与红线',
  '门道与数字',
  '常见错误',
  '风险与退路',
  '时代与地域变体',
];
const cultureGuides = readMarkdownDir(join(CONTENT, 'culture'));
const culturePath = join(CONTENT, 'culture', 'categories.json');
const cultureData = readJson(culturePath);
const cultureCategories = cultureData.categories || [];
if (cultureCategories.length === 0) throw new Error('culture/categories.json 未定义任何门类');
const cultureCatIds = new Set();
for (const c of cultureCategories) {
  for (const k of ['id', 'name', 'mark', 'desc']) {
    if (!c[k]) throw new Error(`文化经商门类缺少字段 ${k}（${c.id || '?'}）`);
  }
  if (cultureCatIds.has(c.id)) throw new Error(`重复的文化经商门类 id: ${c.id}`);
  cultureCatIds.add(c.id);
}
const cultureIds = new Set();
for (const g of cultureGuides) {
  for (const k of ['id', 'title', 'subtitle', 'category', 'priority', 'difficulty', 'risk', 'scene']) {
    if (g[k] === undefined || g[k] === '') throw new Error(`文化经商条目 ${g.id || '?'} 缺少字段 ${k}`);
  }
  if (cultureIds.has(g.id)) throw new Error(`重复的文化经商条目 id: ${g.id}`);
  cultureIds.add(g.id);
  if (!cultureCatIds.has(g.category)) throw new Error(`文化经商条目 ${g.id} 的 category「${g.category}」不在 categories.json 中`);
  const headings = g.sections.map((x) => x.heading);
  if (headings.length !== CULTURE_SECTIONS.length || headings.some((h, i) => h !== CULTURE_SECTIONS[i])) {
    throw new Error(`文化经商条目 ${g.id} 的章节不符合固定八节：${headings.join(' / ')}`);
  }
}
const emptyCultureCats = cultureCategories.filter((c) => !cultureGuides.some((g) => g.category === c.id));
if (emptyCultureCats.length) throw new Error(`以下文化经商门类没有任何条目: ${emptyCultureCats.map((c) => c.name).join('、')}`);
const cultureCatOrder = new Map(cultureCategories.map((c, i) => [c.id, i]));
cultureGuides.sort(
  (a, b) =>
    (cultureCatOrder.get(a.category) ?? 99) - (cultureCatOrder.get(b.category) ?? 99) ||
    (b.priority ?? 0) - (a.priority ?? 0) ||
    String(a.id).localeCompare(String(b.id)),
);

/* 币制 / 价差 / 路线：数值一律史料区间与量级，门禁只校验结构与必填字段 */
const cultureMarketPath = join(CONTENT, 'culture', 'markets.json');
const cultureMarketData = existsSync(cultureMarketPath) ? readJson(cultureMarketPath) : {};
const cultureMoney = cultureMarketData.money || [];
const culturePrices = cultureMarketData.prices || [];
const cultureRoutes = cultureMarketData.routes || [];
if (cultureMoney.length === 0) throw new Error('culture/markets.json 未定义任何币制条目');
if (culturePrices.length === 0) throw new Error('culture/markets.json 未定义任何价差条目');
if (cultureRoutes.length === 0) throw new Error('culture/markets.json 未定义任何贸易路线');
const moneyIds = new Set();
for (const m of cultureMoney) {
  for (const k of ['id', 'era', 'region', 'name', 'main', 'anchor', 'note']) {
    if (!m[k]) throw new Error(`币制条目 ${m.id || '?'} 缺少字段 ${k}`);
  }
  if (moneyIds.has(m.id)) throw new Error(`重复的币制条目 id: ${m.id}`);
  moneyIds.add(m.id);
}
const priceIds = new Set();
for (const p of culturePrices) {
  for (const k of ['id', 'good', 'origin', 'dest', 'era', 'fromPrice', 'toPrice', 'bulk', 'risk', 'note']) {
    if (!p[k]) throw new Error(`价差条目 ${p.id || '?'} 缺少字段 ${k}`);
  }
  if (priceIds.has(p.id)) throw new Error(`重复的价差条目 id: ${p.id}`);
  priceIds.add(p.id);
  if (!Number.isFinite(p.multipleMin) || !Number.isFinite(p.multipleMax)) throw new Error(`价差条目 ${p.id} 的价差倍数非法`);
  if (p.multipleMin <= 0 || p.multipleMax < p.multipleMin) throw new Error(`价差条目 ${p.id} 的价差区间非法（${p.multipleMin}–${p.multipleMax}）`);
}
const routeIds = new Set();
for (const r of cultureRoutes) {
  for (const k of ['id', 'name', 'origin', 'dest', 'km', 'days', 'season', 'goods', 'risk', 'note']) {
    if (!r[k]) throw new Error(`贸易路线 ${r.id || '?'} 缺少字段 ${k}`);
  }
  if (routeIds.has(r.id)) throw new Error(`重复的贸易路线 id: ${r.id}`);
  routeIds.add(r.id);
  if (!Number.isFinite(r.km) || r.km <= 0) throw new Error(`贸易路线 ${r.id} 的里程非法: ${r.km}`);
}

/* 科技板块门类表：顺序即展示顺序；条目 domain 必须命中，且每个板块至少一条 */
const domainsPath = join(CONTENT, 'golden-finger', 'domains.json');
const domainData = readJson(domainsPath);
const techDomains = domainData.domains || [];
if (techDomains.length === 0) throw new Error('domains.json 未定义任何板块');
const domainIds = new Set();
for (const d of techDomains) {
  for (const k of ['id', 'name', 'mark', 'desc']) {
    if (!d[k]) throw new Error(`domains.json 缺少字段 ${k}（${d.id || '?'}）`);
  }
  if (domainIds.has(d.id)) throw new Error(`重复的板块 id: ${d.id}`);
  domainIds.add(d.id);
}
for (const g of goldenFingers) {
  if (!g.domain) throw new Error(`${g.id} 缺少 domain 字段`);
  if (!domainIds.has(g.domain)) throw new Error(`${g.id} 的 domain「${g.domain}」不在 domains.json 中`);
}

/* 设计图纸：器具类条目附结构图（content/golden-finger/drawings/*.json，一条目一文件） */
const drawingDir = join(CONTENT, 'golden-finger', 'drawings');
const techDrawings = existsSync(drawingDir)
  ? readdirSync(drawingDir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => readJson(join(drawingDir, f)))
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
  : [];
const gfIdSet = new Set(goldenFingers.map((g) => g.id));
/* 图纸可以挂在科技详解条目上，也可以挂在科技节点（M5 数据或图谱节点）上。
 * 节点 id 在此提前读取一份，正式目录在下方合并时再校验。 */
const techNodeIdSet = new Set();
for (const f of ['nodes.json', 'kg-meta.json']) {
  const p = join(CONTENT, 'tech-tree', f);
  if (!existsSync(p)) continue;
  const data = readJson(p);
  for (const n of data.nodes || []) {
    if (n.id) techNodeIdSet.add(n.id);
    if (n.kg) techNodeIdSet.add(n.kg);
  }
}
const drawingIds = new Set();
for (const d of techDrawings) {
  if (!gfIdSet.has(d.id) && !techNodeIdSet.has(d.id)) {
    throw new Error(`图纸「${d.id}」没有对应的科技条目或科技节点`);
  }
  if (drawingIds.has(d.id)) throw new Error(`重复的图纸: ${d.id}`);
  drawingIds.add(d.id);
  for (const k of ['title', 'view', 'scale', 'intro', 'body']) {
    if (!d[k]) throw new Error(`图纸 ${d.id} 缺少字段 ${k}`);
  }
  if (d.view.trim().split(/\s+/).length !== 4) throw new Error(`图纸 ${d.id} 的 view 必须是 "0 0 w h"`);
  /* 图纸是直接塞进 SVG 的原始标记：只允许自绘形状，禁脚本与事件属性 */
  if (/<script|javascript:|\son[a-z]+\s*=/i.test(d.body)) throw new Error(`图纸 ${d.id} 含不允许的标签或事件属性`);
  const parts = d.parts || [];
  const calls = d.callouts || [];
  const partNos = new Set(parts.map((p) => p.no));
  for (const c of calls) {
    if (!partNos.has(c.no)) throw new Error(`图纸 ${d.id} 的标注 ${c.no} 没有对应部件`);
    for (const k of ['x', 'y', 'tx', 'ty']) {
      if (!Number.isFinite(c[k])) throw new Error(`图纸 ${d.id} 标注 ${c.no} 坐标非法`);
    }
  }
  for (const p of parts) {
    if (!calls.some((c) => c.no === p.no)) throw new Error(`图纸 ${d.id} 的部件 ${p.no} 缺少标注`);
    if (!p.name) throw new Error(`图纸 ${d.id} 部件 ${p.no} 缺少名称`);
  }
}

/* ================= 矿藏图鉴：分类 + 矿点 + 找矿/开采常识 =================
 * 一分类一文件，便于按矿种增量续补：
 *   minerals/categories.json     分类表（顺序即图例与列表顺序）
 *   minerals/sites/<分类>.json   该分类下的矿点
 *   minerals/guide.json          找矿与开采安全常识、免责声明、总出处
 * 矿点坐标是示意位置，不校验地理精度，只校验范围与必填字段。
 */
const mineralDir = join(CONTENT, 'minerals');
const mineralCatPath = join(mineralDir, 'categories.json');
let mineralCategories = [];
let mineralSites = [];
let mineralGuide = { title: '', intro: '', fieldGuide: [], note: '', sources: [] };
if (existsSync(mineralCatPath)) {
  const catData = readJson(mineralCatPath);
  mineralCategories = catData.categories || [];
  if (mineralCategories.length === 0) throw new Error('minerals/categories.json 未定义任何分类');
  const catIds = new Set();
  for (const c of mineralCategories) {
    for (const k of ['id', 'name', 'mark', 'desc', 'hint', 'geology', 'identify', 'ancientUse', 'smelt', 'risk']) {
      if (!c[k]) throw new Error(`矿藏分类缺少字段 ${k}（${c.id || '?'}）`);
    }
    if (catIds.has(c.id)) throw new Error(`重复的矿藏分类 id: ${c.id}`);
    catIds.add(c.id);
  }
  const siteDir = join(mineralDir, 'sites');
  const siteFiles = existsSync(siteDir)
    ? readdirSync(siteDir).filter((f) => f.endsWith('.json')).sort()
    : [];
  if (siteFiles.length === 0) throw new Error('minerals/sites/ 下没有任何矿点文件');
  const siteIds = new Set();
  for (const f of siteFiles) {
    const part = readJson(join(siteDir, f));
    if (!catIds.has(part.category)) throw new Error(`矿点文件 ${f} 的 category「${part.category}」不在 categories.json 中`);
    if (!Array.isArray(part.sites) || part.sites.length === 0) throw new Error(`矿点文件 ${f} 没有 sites`);
    for (const raw of part.sites) {
      /* 分类由所属文件决定，矿点文件内不重复书写，避免两份真源 */
      const s = { ...raw, category: part.category };
      for (const k of ['id', 'name', 'ancient', 'modern', 'category', 'material', 'lon', 'lat', 'tier', 'radiusKm', 'since', 'era', 'status', 'method', 'note', 'source']) {
        if (s[k] === undefined || s[k] === '') throw new Error(`矿点 ${s.id || '?'} 缺少字段 ${k}（${f}）`);
      }
      if (siteIds.has(s.id)) throw new Error(`重复的矿点 id: ${s.id}`);
      siteIds.add(s.id);
      if (!Number.isFinite(s.lon) || s.lon < -180 || s.lon > 180) throw new Error(`矿点 ${s.id} 经度非法: ${s.lon}`);
      if (!Number.isFinite(s.lat) || s.lat < -85 || s.lat > 85) throw new Error(`矿点 ${s.id} 纬度非法: ${s.lat}`);
      if (![1, 2, 3].includes(s.tier)) throw new Error(`矿点 ${s.id} 的 tier 必须是 1/2/3`);
      if (!Number.isFinite(s.radiusKm) || s.radiusKm <= 0 || s.radiusKm > 500) throw new Error(`矿点 ${s.id} 的 radiusKm 非法`);
      if (!['neolithic', 'bronze', 'iron', 'classical', 'modern'].includes(s.era)) throw new Error(`矿点 ${s.id} 的 era 非法: ${s.era}`);
      if (!['ancient', 'later'].includes(s.status)) throw new Error(`矿点 ${s.id} 的 status 非法: ${s.status}`);
      mineralSites.push(s);
    }
  }
  const emptyCats = mineralCategories.filter((c) => !mineralSites.some((s) => s.category === c.id));
  if (emptyCats.length) throw new Error(`以下矿藏分类没有任何矿点: ${emptyCats.map((c) => c.name).join('、')}`);
  /* 展示顺序：分类表顺序 → 重要度 → id，保证列表稳定 */
  const minCatOrder = new Map(mineralCategories.map((c, i) => [c.id, i]));
  mineralSites.sort(
    (a, b) =>
      (minCatOrder.get(a.category) ?? 99) - (minCatOrder.get(b.category) ?? 99) ||
      a.tier - b.tier ||
      String(a.id).localeCompare(String(b.id)),
  );

  const guidePath = join(mineralDir, 'guide.json');
  if (existsSync(guidePath)) {
    mineralGuide = readJson(guidePath);
    if (!mineralGuide.title || !mineralGuide.intro) throw new Error('minerals/guide.json 缺少 title / intro');
    if (!Array.isArray(mineralGuide.fieldGuide) || mineralGuide.fieldGuide.length === 0) throw new Error('minerals/guide.json 缺少 fieldGuide');
    for (const g of mineralGuide.fieldGuide) {
      for (const k of ['id', 'title', 'body']) {
        if (!g[k]) throw new Error(`找矿常识条目缺少字段 ${k}（${g.id || '?'}）`);
      }
    }
  } else {
    throw new Error('minerals/guide.json 不存在');
  }
}

const china = readJson(join(CONTENT, 'timeline', 'china-dynasties.json'));

/* ================= 王朝知识库：大洲分区 + 世界政权 + 君主世系 =================
 * 内容拆分存放，便于按洲、按朝代增量续补：
 *   timeline/regions.json            大洲、子区域、政体类型
 *   timeline/china-dynasties.json    中国政权基础档案与大事记
 *   timeline/world/<continent>.json  世界政权基础档案与大事记
 *   timeline/monarchs/<polity-id>.json 某政权的君主世系（逐帝详档）
 */
const timelineDir = join(CONTENT, 'timeline');
const regionsData = readJson(join(timelineDir, 'regions.json'));
const continents = regionsData.continents || [];
const polityTypes = regionsData.polityTypes || [];
if (continents.length === 0) throw new Error('timeline/regions.json 未定义任何大洲');
const continentIds = new Set();
const regionToContinent = new Map();
for (const c of continents) {
  for (const k of ['id', 'name', 'mark']) {
    if (!c[k]) throw new Error(`大洲缺少字段 ${k}（${c.id || '?'}）`);
  }
  if (continentIds.has(c.id)) throw new Error(`重复的大洲 id: ${c.id}`);
  continentIds.add(c.id);
  for (const r of c.regions || []) {
    if (!r.id || !r.name) throw new Error(`大洲 ${c.id} 的子区域缺少 id/name`);
    if (regionToContinent.has(r.id)) throw new Error(`重复的子区域 id: ${r.id}`);
    regionToContinent.set(r.id, c.id);
  }
}
const typeIds = new Set();
for (const t of polityTypes) {
  if (!t.id || !t.name) throw new Error('政体类型缺少 id/name');
  if (typeIds.has(t.id)) throw new Error(`重复的政体类型 id: ${t.id}`);
  typeIds.add(t.id);
}

const worldDir = join(timelineDir, 'world');
const worldParts = existsSync(worldDir)
  ? readdirSync(worldDir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => readJson(join(worldDir, f)))
  : [];
const worldPolities = worldParts.flatMap((p) => p.polities || []);

/* 中国条目沿用旧 id（与疆域时代 id 对应），补齐洲/区域/类型默认值 */
const chinaPolities = (china.dynasties || []).map((d) => ({
  ...d,
  scope: 'china',
  continent: d.continent || 'asia',
  region: d.region || 'east-asia',
  type: d.type || 'dynasty',
  sources: d.sources || ['《中国历史地图集》', '《中国历代帝王年表》'],
}));
if (chinaPolities.some((d) => d.id === 'minguo')) {
  const m = chinaPolities.find((d) => d.id === 'minguo');
  m.type = 'republic';
}

const polities = [...chinaPolities, ...worldPolities.map((p) => ({ ...p, scope: 'world' }))];
const polityIds = new Set();
for (const p of polities) {
  for (const k of ['id', 'name', 'continent', 'region', 'type', 'summary']) {
    if (p[k] === undefined || p[k] === '') throw new Error(`政权 ${p.id || '?'} 缺少字段 ${k}`);
  }
  if (polityIds.has(p.id)) throw new Error(`重复的政权 id: ${p.id}`);
  polityIds.add(p.id);
  if (!continentIds.has(p.continent)) throw new Error(`政权 ${p.id} 的 continent「${p.continent}」不存在`);
  const expect = regionToContinent.get(p.region);
  if (expect !== p.continent) throw new Error(`政权 ${p.id} 的 region「${p.region}」不属于 ${p.continent}（应为 ${expect || '未定义'}）`);
  if (!typeIds.has(p.type)) throw new Error(`政权 ${p.id} 的 type「${p.type}」不在 polityTypes 中`);
  if (!Number.isFinite(p.start) || !Number.isFinite(p.end)) throw new Error(`政权 ${p.id} 起止年代非法`);
  if (p.start > p.end) throw new Error(`政权 ${p.id} 起始晚于结束（${p.start} > ${p.end}）`);
  if (!Array.isArray(p.events)) p.events = [];
}

/* 君主世系：一政权一文件，构建时挂回对应政权 */
const monarchDir = join(timelineDir, 'monarchs');
const monarchFiles = existsSync(monarchDir)
  ? readdirSync(monarchDir).filter((f) => f.endsWith('.json')).sort()
  : [];
const monarchsByPolity = new Map();
for (const f of monarchFiles) {
  const data = readJson(join(monarchDir, f));
  if (!data.id) throw new Error(`君主文件 ${f} 缺少 id`);
  if (!polityIds.has(data.id)) throw new Error(`君主文件 ${f} 指向不存在的政权 ${data.id}`);
  if (monarchsByPolity.has(data.id)) throw new Error(`政权 ${data.id} 的君主世系重复定义`);
  const list = data.monarchs || [];
  if (!Array.isArray(list) || list.length === 0) throw new Error(`君主文件 ${f} 没有君主记录`);
  const seenNames = new Set();
  for (const m of list) {
    if (!m.name) throw new Error(`${data.id} 有君主缺少 name`);
    if (!Number.isFinite(m.reignStart) || !Number.isFinite(m.reignEnd)) throw new Error(`${data.id}/${m.name} 在位年代非法`);
    if (m.reignStart > m.reignEnd) throw new Error(`${data.id}/${m.name} 在位起始晚于结束`);
    for (const e of m.eraNames || []) {
      if (!e.name || !Number.isFinite(e.start) || !Number.isFinite(e.end)) throw new Error(`${data.id}/${m.name} 年号字段非法`);
      if (e.start > e.end) throw new Error(`${data.id}/${m.name} 年号「${e.name}」起止非法`);
    }
    const key = `${m.name}|${m.reignStart}`;
    if (seenNames.has(key)) throw new Error(`${data.id} 重复君主记录: ${m.name}（${m.reignStart}）`);
    seenNames.add(key);
  }
  monarchsByPolity.set(data.id, list);
}
for (const p of polities) {
  p.monarchs = monarchsByPolity.get(p.id) || [];
}

/* 世系连续性体检：仅对中国条目输出提示，不阻断构建。
 * 合并型条目按 polity 分组；单政权条目整组检查首末与政权存续期的缺口。
 * 并立、共治、复辟造成的重叠属于正常现象，不在此报告。 */
const monarchWarnings = [];
for (const p of polities) {
  if (p.scope !== 'china' || p.monarchs.length === 0) continue;
  const groups = new Map();
  for (const m of p.monarchs) {
    const key = m.polity ?? '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  for (const [group, list] of groups) {
    const label = `${p.name}${group ? `/${group}` : ''}`;
    const sorted = [...list].sort((a, b) => a.reignStart - b.reignStart);
    let coveredUntil = sorted[0].reignEnd;
    for (let i = 1; i < sorted.length; i++) {
      const next = sorted[i];
      /* 以「已覆盖到的最晚年份」判断断档，避免并立、复位、合并区间被误报 */
      if (next.reignStart > coveredUntil + 1) {
        monarchWarnings.push(
          `${label}：世系覆盖至 ${coveredUntil} → ${next.name}（自 ${next.reignStart}），空 ${next.reignStart - coveredUntil - 1} 年`,
        );
      }
      coveredUntil = Math.max(coveredUntil, next.reignEnd);
    }
    if (!group) {
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      if (first.reignStart > p.start + 5) {
        monarchWarnings.push(`${label}：首位 ${first.name} 自 ${first.reignStart} 起，晚于政权起始 ${p.start} 年`);
      }
      if (last.reignEnd < p.end - 5) {
        monarchWarnings.push(`${label}：末位 ${last.name} 至 ${last.reignEnd} 止，早于政权结束 ${p.end} 年`);
      }
    }
  }
}

polities.sort((a, b) => a.start - b.start || String(a.name).localeCompare(String(b.name), 'zh'));

const monarchTotal = polities.reduce((a, p) => a + p.monarchs.length, 0);
const timelineMeta = {
  ...(regionsData.meta || {}),
  continents,
  polityTypes,
  counts: {
    polities: polities.length,
    china: chinaPolities.length,
    world: worldPolities.length,
    monarchs: monarchTotal,
    continents: Object.fromEntries(continents.map((c) => [c.id, polities.filter((p) => p.continent === c.id).length])),
  },
};

const mapData = readJson(join(CONTENT, 'maps', 'china-regions.json'));
const eraData = readJson(join(CONTENT, 'maps', 'eras.json'));

/**
 * 中国详图门禁：区域 id 必须存在；每个时代可登记 holders（区域 → 政权/势力），
 * 用于「同一时代不同政权各据何处」的标注。无 holders 的区域由 UI 回落到王朝名。
 */
const mapRegionIds = new Set(mapData.regions.map((r) => r.id));
const holderCount = { eras: 0, regions: 0 };
const officeCount = { eras: 0, regions: 0 };
for (const era of eraData.eras) {
  if (!era.id || !era.name) throw new Error('eras.json 存在缺少 id/name 的时代');
  if (!(era.start <= era.end)) throw new Error(`时代 ${era.id} 的 start 大于 end`);
  for (const rid of Object.keys(era.control || {})) {
    if (!mapRegionIds.has(rid)) throw new Error(`时代 ${era.id} 的 control 指向未知区域: ${rid}`);
  }
  for (const [rid, holder] of Object.entries(era.holders || {})) {
    if (!mapRegionIds.has(rid)) throw new Error(`时代 ${era.id} 的 holders 指向未知区域: ${rid}`);
    const type = era.control?.[rid];
    if (!type || type === 'none') throw new Error(`时代 ${era.id}/${rid} 登记了政权归属，但 control 未定义或为 none`);
    if (!String(holder).trim()) throw new Error(`时代 ${era.id}/${rid} 的政权名称为空`);
  }
  /* offices：本朝设在边地的都护府/羁縻机构，属于本朝，因而不能与 holders 同时登记 */
  for (const [rid, office] of Object.entries(era.offices || {})) {
    if (!mapRegionIds.has(rid)) throw new Error(`时代 ${era.id} 的 offices 指向未知区域: ${rid}`);
    const type = era.control?.[rid];
    if (!type || type === 'none') throw new Error(`时代 ${era.id}/${rid} 登记了羁縻机构，但 control 未定义或为 none`);
    if (era.holders?.[rid]) throw new Error(`时代 ${era.id}/${rid} 同时登记了 holders 与 offices`);
    if (!String(office).trim()) throw new Error(`时代 ${era.id}/${rid} 的机构名称为空`);
    officeCount.regions += 1;
  }
  if (era.offices) officeCount.eras += 1;
  if (era.holders) {
    holderCount.eras += 1;
    holderCount.regions += Object.keys(era.holders).length;
  }
}

/* 全球史地：三段时期数据 + 世界海岸线（可选存在） */
const GLOBAL_FILES = ['global-eras-ancient.json', 'global-eras-medieval.json', 'global-eras-modern.json'];
const globalParts = [];
for (const f of GLOBAL_FILES) {
  const p = join(CONTENT, 'maps', f);
  if (existsSync(p)) globalParts.push(readJson(p));
}
const globalPeriods = globalParts
  .flatMap((part) => (part.periods || []).map((p) => ({ ...p, part: part.part })))
  .sort((a, b) => a.year - b.year);
const globalIds = new Set();
for (const p of globalPeriods) {
  if (globalIds.has(p.id)) throw new Error(`重复的全球时期 id: ${p.id}`);
  globalIds.add(p.id);
  if (!Array.isArray(p.powers) || p.powers.length === 0) throw new Error(`${p.id} 缺少 powers`);
  for (const power of p.powers) {
    if (!Array.isArray(power.polygon) || power.polygon.length < 3) throw new Error(`${p.id}/${power.id} polygon 点数不足`);
    for (const [lon, lat] of power.polygon) {
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) throw new Error(`${p.id}/${power.id} 坐标非法`);
    }
  }
}
/**
 * 三段数据各自带 meta.note，直接拼接会让共用句重复三遍（地图页脚注曾出现三次）。
 * 按句拆分后以「去掉尾标点的句子」为键去重，保留首次出现的完整句子。
 */
const globalNoteSentences = [];
const seenNoteKeys = new Set();
for (const part of globalParts) {
  const note = part.meta?.note;
  if (typeof note !== 'string') continue;
  for (const raw of note.split(/(?<=[。；])/)) {
    const sentence = raw.trim();
    if (!sentence) continue;
    const key = sentence.replace(/[。；;.\s]+$/, '');
    if (!key || seenNoteKeys.has(key)) continue;
    seenNoteKeys.add(key);
    globalNoteSentences.push(sentence);
  }
}
const globalMeta = {
  note: globalNoteSentences.join(''),
  sources: [...new Set(globalParts.flatMap((p) => p.meta?.sources || []))],
};

const worldLandPath = join(CONTENT, 'maps', 'world-land.json');
const worldLand = existsSync(worldLandPath) ? readJson(worldLandPath) : null;
if (worldLand) {
  for (const ring of worldLand.land) {
    for (const [lon, lat] of ring) {
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) throw new Error('world-land 坐标非法');
    }
  }
}

const knowledgePath = join(CONTENT, 'knowledge', 'graph.json');
const knowledge = existsSync(knowledgePath) ? readJson(knowledgePath) : null;

/* 科技板块新增的前置知识图谱节点（增量文件，避免手改主图 JSON） */
const knowledgeExtraPath = join(CONTENT, 'knowledge', 'graph-tech.json');
if (knowledge && existsSync(knowledgeExtraPath)) {
  const extra = readJson(knowledgeExtraPath);
  const baseIds = new Set(knowledge.nodes.map((n) => n.id));
  for (const n of extra.nodes || []) {
    if (baseIds.has(n.id)) throw new Error(`graph-tech 节点与主图重复: ${n.id}`);
    baseIds.add(n.id);
    knowledge.nodes.push(n);
  }
  for (const e of extra.edges || []) knowledge.edges.push(e);
}

if (knowledge) {
  const ids = new Set(knowledge.nodes.map((n) => n.id));
  const gfIds = new Set(goldenFingers.map((g) => g.id));
  for (const e of knowledge.edges) {
    /* 边的目标可以是节点，也可以是科技条目（product 节点） */
    if (!ids.has(e.from) || (!ids.has(e.to) && !gfIds.has(e.to))) {
      throw new Error(`知识图谱边引用了不存在的节点: ${e.from} -> ${e.to}`);
    }
  }
  /* 每条科技条目都应在图中有 product 节点，否则详情页「前置知识」永远空着 */
  const productIds = new Set(knowledge.nodes.filter((n) => n.cat === 'product').map((n) => n.id));
  const missing = goldenFingers.filter((g) => !productIds.has(g.id)).map((g) => g.id);
  if (missing.length) console.warn(`  ! 缺少 product 节点: ${missing.join(', ')}`);
}

/* ================= 科技总目录：M3 详解 + M5 科技树 =================
 * 三路来源合并成同一套目录：
 *   1. golden-finger/*.md        八节详解条目（kind=entry）
 *   2. tech-tree/kg-meta.json    图谱前置节点的目录元数据（kind=node，内容取自图谱）
 *   3. tech-tree/nodes.json      M5 科技树里程碑节点（kind=node，自带内容）
 * 统一字段：domain / difficulty / feasibility / prereqs。
 * difficulty 为制造难度 1-5；feasibility 为 hand / workshop / workshop-plus / industrial / reference。
 */
const techTreeDir = join(CONTENT, 'tech-tree');
const kgMetaPath = join(techTreeDir, 'kg-meta.json');
const techNodePath = join(techTreeDir, 'nodes.json');
const kgMetaData = existsSync(kgMetaPath) ? readJson(kgMetaPath) : { nodes: [] };
const techNodeData = existsSync(techNodePath) ? readJson(techNodePath) : { nodes: [], feasibility: [] };
const techFeasibility = techNodeData.feasibility || [];
if (techFeasibility.length === 0) throw new Error('tech-tree/nodes.json 未定义可行性分级');
const feasIds = new Set();
for (const f of techFeasibility) {
  for (const k of ['id', 'name', 'desc']) {
    if (!f[k]) throw new Error(`可行性分级缺少字段 ${k}（${f.id || '?'}）`);
  }
  if (feasIds.has(f.id)) throw new Error(`重复的可行性分级 id: ${f.id}`);
  feasIds.add(f.id);
}
const domainOrder = new Map(techDomains.map((d, i) => [d.id, i]));
const techCatalogById = new Map();

function assertCatalogMeta(id, domain, difficulty, feasibility) {
  if (!domainIds.has(domain)) throw new Error(`科技目录 ${id} 的 domain「${domain}」不在 domains.json 中`);
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 5) {
    throw new Error(`科技目录 ${id} 的 difficulty 必须是 1-5 的整数（当前 ${difficulty}）`);
  }
  if (!feasIds.has(feasibility)) throw new Error(`科技目录 ${id} 的 feasibility「${feasibility}」不在分级中`);
}

/* 1. 详解条目 */
for (const g of goldenFingers) {
  if (techCatalogById.has(g.id)) throw new Error(`科技目录重复 id: ${g.id}`);
  assertCatalogMeta(g.id, g.domain, g.difficulty, g.feasibility);
  techCatalogById.set(g.id, {
    id: g.id,
    kind: 'entry',
    name: g.title,
    subtitle: g.subtitle,
    domain: g.domain,
    difficulty: g.difficulty,
    feasibility: g.feasibility,
    era: g.era,
    summary: g.subtitle,
    tags: g.tags || [],
    profit: g.profit,
    risk: g.risk,
    hasDrawing: drawingIds.has(g.id),
    entryId: g.id,
    kgId: null,
    obtain: [],
    steps: [],
    params: [],
    risks: [],
    caution: null,
    source: '',
    prereqs: [],
    prereqSource: 'derived',
  });
}

/* 2. 图谱节点：只补元数据，正文沿用 knowledge/graph*.json */
const kgNodeById = new Map((knowledge?.nodes ?? []).map((n) => [n.id, n]));
for (const m of kgMetaData.nodes || []) {
  if (!m.kg) throw new Error('tech-tree/kg-meta.json 有节点缺少 kg 字段');
  const k = kgNodeById.get(m.kg);
  if (!k) throw new Error(`tech-tree/kg-meta.json 指向不存在的图谱节点: ${m.kg}`);
  if (techCatalogById.has(m.kg)) throw new Error(`科技目录重复 id: ${m.kg}`);
  assertCatalogMeta(m.kg, m.domain, m.difficulty, m.feasibility);
  techCatalogById.set(m.kg, {
    id: m.kg,
    kind: 'node',
    name: k.name,
    subtitle: k.summary,
    domain: m.domain,
    difficulty: m.difficulty,
    feasibility: m.feasibility,
    era: k.era,
    summary: k.summary,
    tags: [],
    profit: null,
    risk: null,
    hasDrawing: drawingIds.has(m.kg),
    entryId: null,
    kgId: k.id,
    obtain: k.obtain || [],
    steps: k.steps || [],
    params: k.params || [],
    risks: k.risks || [],
    caution: m.caution || null,
    source: k.source || '',
    prereqs: [],
    prereqSource: 'derived',
  });
}

/* 3. M5 里程碑节点：自带内容 */
for (const n of techNodeData.nodes || []) {
  if (!n.id || !n.name || !n.summary) throw new Error(`M5 科技节点缺少 id/name/summary（${n.id || '?'}）`);
  if (techCatalogById.has(n.id)) throw new Error(`科技目录重复 id: ${n.id}`);
  assertCatalogMeta(n.id, n.domain, n.difficulty, n.feasibility);
  if (n.feasibility === 'reference') {
    if ((n.steps || []).length > 0) throw new Error(`仅作参考节点 ${n.id} 不应包含可执行制作步骤`);
    if (!n.caution) throw new Error(`仅作参考节点 ${n.id} 必须写明能力边界 caution`);
  }
  techCatalogById.set(n.id, {
    id: n.id,
    kind: 'node',
    name: n.name,
    subtitle: n.summary,
    domain: n.domain,
    difficulty: n.difficulty,
    feasibility: n.feasibility,
    era: n.era || '',
    summary: n.summary,
    tags: n.tags || [],
    profit: null,
    risk: null,
    hasDrawing: drawingIds.has(n.id),
    entryId: null,
    kgId: null,
    obtain: n.obtain || [],
    steps: n.steps || [],
    params: n.params || [],
    risks: n.risks || [],
    caution: n.caution || null,
    source: n.source || '',
    prereqs: n.prereqs || [],
    prereqSource: 'explicit',
  });
}

/* 4. 前置关系：图谱节点与详解条目从知识图谱边推导；M5 节点用显式 prereqs */
const edgePrereqMap = new Map();
if (knowledge) {
  for (const e of knowledge.edges) {
    if (e.type !== 'prereq' && e.type !== 'tool') continue;
    const arr = edgePrereqMap.get(e.to) ?? [];
    if (!arr.includes(e.from)) arr.push(e.from);
    edgePrereqMap.set(e.to, arr);
  }
}
for (const item of techCatalogById.values()) {
  const src = item.prereqSource === 'explicit' ? item.prereqs : (edgePrereqMap.get(item.id) ?? []);
  const unique = [...new Set(src)];
  if (item.prereqSource === 'explicit') {
    for (const pid of unique) {
      if (!techCatalogById.has(pid)) throw new Error(`M5 科技节点 ${item.id} 的前置「${pid}」不在科技目录中`);
    }
  }
  item.prereqs = unique.filter((pid) => techCatalogById.has(pid));
  delete item.prereqSource;
}

/* 4.5 前置图必须是 DAG：纵向路径视图与能力自评都依赖拓扑序，成环会死循环 */
{
  const color = new Map(); // 0/未访问 1/递归栈中 2/已完成
  const stack = [];
  const visit = (id) => {
    color.set(id, 1);
    stack.push(id);
    for (const pid of techCatalogById.get(id)?.prereqs ?? []) {
      const c = color.get(pid) ?? 0;
      if (c === 1) {
        const cycle = [...stack.slice(stack.indexOf(pid)), pid];
        throw new Error(`科技前置图存在环，无法构成 DAG：${cycle.join(' -> ')}（改图谱边或 M5 prereqs）`);
      }
      if (c === 0) visit(pid);
    }
    stack.pop();
    color.set(id, 2);
  };
  for (const id of techCatalogById.keys()) if (!color.get(id)) visit(id);
}

/* 4.6 节点内容完整性：取材、出处与能力边界不能靠 UI 兜底 */
for (const item of techCatalogById.values()) {
  if (item.kind !== 'node') continue;
  if (!item.source || !item.source.trim()) {
    throw new Error(`科技节点 ${item.id} 缺少出处 source（图谱节点取 knowledge/*.json，M5 节点取 tech-tree/nodes.json）`);
  }
  if (!['industrial', 'reference'].includes(item.feasibility) && (!item.obtain || item.obtain.length === 0)) {
    throw new Error(`科技节点 ${item.id}（${item.feasibility}）缺少就地取材 obtain`);
  }
  if (['workshop-plus', 'industrial'].includes(item.feasibility) && !item.caution) {
    throw new Error(`科技节点 ${item.id}（${item.feasibility}）缺少能力边界 caution`);
  }
}

/* 5. 覆盖与门类完整性 */
if (knowledge) {
  const represented = new Set(techCatalogById.keys());
  const missingNodes = knowledge.nodes.filter((n) => !represented.has(n.id)).map((n) => n.id);
  if (missingNodes.length) {
    throw new Error(`科技总目录未覆盖以下图谱节点（补 tech-tree/kg-meta.json 或移出图谱）: ${missingNodes.join(', ')}`);
  }
}
const techCatalogList = [...techCatalogById.values()];
for (const d of techDrawings) {
  if (!techCatalogById.has(d.id)) throw new Error(`图纸「${d.id}」没有对应的科技目录条目`);
}
const emptyDomains = techDomains.filter((d) => !techCatalogList.some((item) => item.domain === d.id));
if (emptyDomains.length) throw new Error(`以下门类没有任何目录条目: ${emptyDomains.map((d) => d.name).join('、')}`);

/* 门类顺序 → 制造难度升序 → 名称，构建期排好；前端可按难度重排 */
const techCatalog = techCatalogList.sort(
  (a, b) =>
    (domainOrder.get(a.domain) ?? 99) - (domainOrder.get(b.domain) ?? 99) ||
    a.difficulty - b.difficulty ||
    String(a.name).localeCompare(String(b.name), 'zh'),
);
const techCatalogMeta = {
  total: techCatalog.length,
  entries: techCatalog.filter((x) => x.kind === 'entry').length,
  nodes: techCatalog.filter((x) => x.kind === 'node').length,
  domains: techDomains.length,
  feasibility: Object.fromEntries(
    techFeasibility.map((f) => [f.id, techCatalog.filter((x) => x.feasibility === f.id).length]),
  ),
};

const seed = {
  version: 2,
  builtAt: new Date().toISOString(),
  goldenFingers,
  techDomains,
  techNote: domainData.note || '',
  techDrawings,
  techCatalog,
  techFeasibility,
  techCatalogMeta,
  survivalGuides,
  survivalCategories,
  survivalNote: survivalData.note || '',
  medicalGuides,
  medicalCategories,
  medicalNote: medicalData.note || '',
  cultureGuides,
  cultureCategories,
  cultureNote: cultureData.note || '',
  cultureSources: cultureData.sources || [],
  cultureMoney,
  culturePrices,
  cultureRoutes,
  cultureMarketNote: cultureMarketData.note || '',
  cultureMarketSources: cultureMarketData.sources || [],
  mineralCategories,
  mineralSites,
  mineralGuide,
  mineralNote: mineralGuide.note || '',
  mineralSources: mineralGuide.sources || [],
  dynasties: china.dynasties,
  dynastiesMeta: china.meta,
  polities,
  timelineMeta,
  mapRegions: mapData.regions,
  mapProjection: mapData.projection,
  mapNote: mapData.note,
  eras: eraData.eras,
  controlTypes: eraData.controlTypes,
  globalPeriods,
  globalMeta,
  worldLand,
  knowledge,
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(seed, null, 2));

console.log(`[build-content] OK`);
console.log(`  科技条目:   ${goldenFingers.length} 篇详解（${techDomains.map((d) => `${d.name} ${goldenFingers.filter((g) => g.domain === d.id).length}`).join(' / ')}）`);
console.log(
  `  科技总目录: ${techCatalog.length} 项（详解 ${techCatalogMeta.entries} / 节点 ${techCatalogMeta.nodes}；${techDomains.map((d) => `${d.name} ${techCatalog.filter((x) => x.domain === d.id).length}`).join(' / ')}）`,
);
console.log(
  `  可行性:     ${techFeasibility.map((f) => `${f.name} ${techCatalogMeta.feasibility[f.id] ?? 0}`).join(' / ')}`,
);
console.log(`  设计图纸:   ${techDrawings.length}（${techDrawings.map((d) => d.id).join(' / ') || '无'}）`);
console.log(`  求生指南:   ${survivalGuides.length}（${survivalCategories.map((c) => `${c.name} ${survivalGuides.filter((s) => s.category === c.id).length}`).join(' / ')}）`);
console.log(`  疾病医学:   ${medicalGuides.length}（${medicalCategories.map((c) => `${c.name} ${medicalGuides.filter((m) => m.category === c.id).length}`).join(' / ')}）`);
console.log(
  `  文化经商:   ${cultureGuides.length}（${cultureCategories.map((c) => `${c.name} ${cultureGuides.filter((g) => g.category === c.id).length}`).join(' / ')}）；币制 ${cultureMoney.length} / 价差 ${culturePrices.length} / 路线 ${cultureRoutes.length}`,
);
console.log(
  `  矿藏图鉴:   ${mineralSites.length} 矿点 / ${mineralCategories.length} 类（古代 ${mineralSites.filter((s) => s.status === 'ancient').length} / 后世 ${mineralSites.filter((s) => s.status === 'later').length}；${mineralCategories.map((c) => `${c.name} ${mineralSites.filter((s) => s.category === c.id).length}`).join(' / ')}）`,
);
console.log(`  朝代条目:   ${china.dynasties.length}`);
console.log(
  `  王朝知识库: ${polities.length} 政权 / ${monarchTotal} 君主（${continents.map((c) => `${c.name} ${polities.filter((p) => p.continent === c.id).length}`).join(' / ')}）`,
);
console.log(`  地图区域:   ${mapData.regions.length}`);
console.log(`  时代分期:   ${eraData.eras.length}（政权分区：${holderCount.eras} 个时代 / ${holderCount.regions} 条区域归属；羁縻机构：${officeCount.eras} 个时代 / ${officeCount.regions} 条）`);
console.log(`  全球时期:   ${globalPeriods.length}（${globalPeriods.reduce((a, p) => a + p.powers.length, 0)} 个政权，${globalPeriods.reduce((a, p) => a + p.powers.filter((x) => x.disputed).length, 0)} 项争议）`);
console.log(`  世界海岸线: ${worldLand ? `${worldLand.land.length} 环 / ${worldLand.meta.pointCount} 点` : '无'}`);
console.log(`  知识图谱:   ${knowledge ? `${knowledge.nodes.length} 节点 / ${knowledge.edges.length} 边` : '无'}`);
if (monarchWarnings.length > 0) {
  console.log(`\n[世系体检] ${monarchWarnings.length} 条提示（不阻断构建，史料失载与并立条目可忽略）：`);
  for (const w of monarchWarnings) console.log(`  ⚠ ${w}`);
}
console.log(`  → ${OUT}`);
