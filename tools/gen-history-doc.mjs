#!/usr/bin/env node
/**
 * 全球史资料汇编生成器
 * 从 content/maps/global-eras-*.json 生成 docs/04-全球历史资料汇编.md
 * 已存在的手写分段文档（docs/global-history/part*.md）优先保留，缺失部分由本脚本生成
 * 用法：node tools/gen-history-doc.mjs
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const MAPS = join(ROOT, 'content', 'maps')
const OUT = join(ROOT, 'docs', '04-全球历史资料汇编.md')

const TYPE = {
  empire: '帝国', kingdom: '王国', republic: '共和国', 'city-states': '城邦',
  khanate: '汗国', caliphate: '哈里发国', dynasty: '王朝', tribe: '部族',
  colony: '殖民地', union: '联盟实体', region: '地区',
}
const CTL = { core: '直辖实控', vassal: '属国羁縻', sphere: '势力范围', contested: '争夺争议' }

const parts = [
  { file: 'global-eras-ancient.json', name: '上古篇（前3000 – 前1）', md: 'part1-ancient.md' },
  { file: 'global-eras-medieval.json', name: '古典至中古篇（1 – 1453）', md: 'part2-medieval.md' },
  { file: 'global-eras-modern.json', name: '近代至当代篇（1500 – 2000）', md: 'part3-modern.md' },
]

const esc = (s) => String(s ?? '').replace(/\|/g, '｜').replace(/\n/g, ' ')

function genPart(part) {
  const data = JSON.parse(readFileSync(join(MAPS, part.file), 'utf-8'))
  const lines = []
  const total = data.periods.reduce((a, p) => a + p.powers.length, 0)
  const disputed = data.periods.reduce((a, p) => a + p.powers.filter((w) => w.disputed).length, 0)
  lines.push(`# ${part.name}`)
  lines.push('')
  lines.push(`> 本段共 ${data.periods.length} 期、${total} 个政权/势力条目，其中 ${disputed} 条标注疆域争议或资料不足。`)
  lines.push('')
  lines.push('**说明**：所有疆域多边形为**示意性简化范围**，用于呈现势力消长与边界大势，非精确历史测绘边界；"争议"标记表示学界对该政权本期范围/存在有不同意见或史料不足。')
  lines.push('')
  if (data.meta?.sources?.length) {
    lines.push('**本段主要资料来源**：')
    lines.push('')
    for (const s of data.meta.sources) lines.push(`- ${s}`)
    lines.push('')
  }
  for (const p of data.periods) {
    lines.push(`## ${p.label} · ${p.title}`)
    lines.push('')
    lines.push(p.summary)
    lines.push('')
    lines.push('| 政权/势力 | 类型 | 控制 | 大致范围 | 争议 | 出处 |')
    lines.push('|---|---|---|---|---|---|')
    for (const w of p.powers) {
      lines.push(`| ${esc(w.name)} | ${TYPE[w.type] ?? w.type} | ${CTL[w.control] ?? w.control} | ${esc(w.note)} | ${w.disputed ? '⚠ 有争议' : '—'} | ${esc(w.source)} |`)
    }
    lines.push('')
    if (p.changes?.length) {
      lines.push('**本期边界变化**：')
      lines.push('')
      for (const c of p.changes) lines.push(`- ${c}`)
      lines.push('')
    }
  }
  return lines.join('\n')
}

/* 缺失的手写分段 → 自动生成并落盘 */
mkdirSync(join(ROOT, 'docs', 'global-history'), { recursive: true })
for (const part of parts) {
  const p = join(ROOT, 'docs', 'global-history', part.md)
  if (!existsSync(p)) {
    writeFileSync(p, genPart(part))
    console.log(`[gen] 自动生成 docs/global-history/${part.md}`)
  }
}

/* 合并 */
const allPeriods = parts.flatMap((part) => JSON.parse(readFileSync(join(MAPS, part.file), 'utf-8')).periods)
const totalPeriods = allPeriods.length
const totalPowers = allPeriods.reduce((a, p) => a + p.powers.length, 0)
const totalDisputed = allPeriods.reduce((a, p) => a + p.powers.filter((w) => w.disputed).length, 0)

const head = [
  '# 全球历史资料汇编（政权更迭 · 疆域范围 · 边界变化 · 资料来源）',
  '',
  '> 配套 App「疆域格局图 → 全球疆域」模块的数据说明文档。数据源：`content/maps/global-eras-{ancient,medieval,modern}.json`。',
  `> 全表 ${totalPeriods} 期（前3000 – 2000）/ ${totalPowers} 个政权条目 / ${totalDisputed} 项争议标注。**所有疆域为示意性简化范围，非精确测绘边界。**`,
  '',
  '## 目录',
  '',
  '1. 上古篇（前3000 – 前1）—— 11 期',
  '2. 古典至中古篇（1 – 1453）—— 11 期',
  '3. 近代至当代篇（1500 – 2000）—— 13 期',
  '',
  '## 体例说明',
  '',
  '- **控制类型**：直辖实控（core，直接统治的核心区）/ 属国羁縻（vassal，藩属、羁縻、附庸）/ 势力范围（sphere，朝贡、文化影响或阵营影响圈）/ 争夺争议（contested，多方争夺或战争状态）',
  '- **争议标记**：⚠ 表示该政权本期疆域范围学界有争议，或史料不足、仅存条约宣称。App 内以红色虚线框标注，并在「争议与资料不足标注」面板集中列出。',
  '- **一政权多条**：大帝国常按「核心区 + 总督区/藩属」拆分为多条多边形（如波斯帝国核心、小亚细亚总督区、埃及总督区），便于在地图上区分控制强度。',
  '- **时期为快照**：每个时期取该年份（或该年份附近）的势力分布快照，期与期之间的渐变过程以「本期边界变化」文字补充。',
  '',
  '---',
  '',
].join('\n')

const body = parts.map((part) => {
  const p = join(ROOT, 'docs', 'global-history', part.md)
  return readFileSync(p, 'utf-8').trim()
}).join('\n\n---\n\n')

writeFileSync(OUT, head + body + '\n')
console.log(`[gen] 合并 → ${OUT}`)
