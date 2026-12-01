/**
 * 一次性数据迁移：给 content/maps/eras.json 补 offices（区域 → 本朝的都护府 / 羁縻机构名）。
 * offices 表达「这是本朝设在边地的机构」，与 holders（并立政权）互斥。
 */
import { readFileSync, writeFileSync } from 'node:fs'

const PATH = 'content/maps/eras.json'

/** @type {Record<string, Record<string,string>>} */
const OFFICES = {
  qin: { minyue: '闽中郡' },
  xihan: { xiyu: '西域都护府' },
  donghan: { xiyu: '西域都护府' },
  xijin: { xiyu: '西域长史府' },
  sui: { yungui: '南宁州总管府' },
  tang: {
    xiyu: '安西·北庭都护府',
    menggu: '安北都护府',
    liaodong: '安东都护府',
    dongbei: '室韦都督府',
  },
  ming: { dongbei: '奴儿干都司', zang: '乌思藏都司' },
}

let text = readFileSync(PATH, 'utf8')

for (const [id, offices] of Object.entries(OFFICES)) {
  const idIdx = text.indexOf(`"id": "${id}"`)
  if (idIdx < 0) throw new Error(`未找到时代 ${id}`)
  const holdersIdx = text.indexOf('"holders": {', idIdx)
  const controlIdx = text.indexOf('"control": {', idIdx)
  if (controlIdx < 0) throw new Error(`时代 ${id} 缺少 control`)
  const holderEnd = holdersIdx >= 0 ? text.indexOf('\n', holdersIdx) : -1
  const anchorEnd = holderEnd >= 0 ? holderEnd : text.indexOf('\n', controlIdx)
  const body = `{ ${Object.entries(offices).map(([k, v]) => `"${k}": "${v}"`).join(', ')} }`
  const line = `      "offices": ${body},\n`
  text = text.slice(0, anchorEnd + 1) + line + text.slice(anchorEnd + 1)
}

writeFileSync(PATH, text)

const parsed = JSON.parse(readFileSync(PATH, 'utf8'))
let n = 0
for (const era of parsed.eras) {
  for (const [k, v] of Object.entries(era.offices ?? {})) {
    if (!era.control?.[k] || era.control[k] === 'none') throw new Error(`${era.id}/${k} 有 offices 但 control 缺失或为 none`)
    if (era.holders?.[k]) throw new Error(`${era.id}/${k} 同时登记了 holders 与 offices`)
    if (!String(v).trim()) throw new Error(`${era.id}/${k} 机构名为空`)
    n += 1
  }
}
console.log(`[offices] ${parsed.eras.filter((e) => e.offices).length} 个时代 / ${n} 条羁縻机构`)
