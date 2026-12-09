// 솔루션 업데이트 타임라인(data/solution-updates.json) 검사.
//  - 기본 모드: 형식과 금지 표현만 검사합니다. PR 검사와 사람의 로컬 실행용입니다.
//  - 에이전트 모드(--agent --base <원본 main 의 같은 파일>): 새 항목 추가만 허용하고 과장 표현도 막습니다.
//    주간 업데이트 에이전트가 push 하기 전에 반드시 실행합니다. 절차는 docs/solution-updates.md
//  - 비공개 저장소 이름은 공개 저장소에 둘 수 없으므로 SOLUTION_UPDATES_DENYLIST(쉼표 구분) 환경 변수로 받습니다.
//    에이전트 모드에서는 필수이고, 기본 모드(fork PR 검사 등 Secret 이 없는 곳)에서는 있을 때만 검사합니다.
//
// 실행: node scripts/validate-solution-updates.mjs [--agent --base <경로>] [파일 경로]

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const UPDATE_KEYS = ['coconut', 'lime', 'muscat', 'linkberry']

const MAX_ITEMS = 4
const MAX_LINE_LENGTH = 80

// 공개 문장에 들어가면 안 되는 내부 식별자
const FORBIDDEN_PATTERNS = [
    { re: /https?:\/\/|www\./i, reason: 'URL' },
    { re: /[\w.+-]+@[\w-]+\.[\w.]+/, reason: '이메일' },
    { re: /\b\d{1,3}(\.\d{1,3}){3}\b/, reason: 'IP 주소' },
    { re: /\\/, reason: '파일 경로' },
    // Node.js·Vue.js 같은 기술 이름은 고객 문구에 쓰일 수 있어 제외합니다.
    { re: /\b(?!(?:node|vue|next|nuxt|express|three)\.js\b)[\w-]+\.(ts|js|mjs|vue|java|kt|py|json|ya?ml|md|sql|sh|gradle|xml)\b/i, reason: '파일 이름' },
    // 숫자만 있는 값(건수 등)은 해시로 보지 않도록 영문자가 하나 이상 있어야 합니다.
    { re: /\b(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/, reason: '커밋 해시' },
    { re: /\b(?!(AES|SHA|RSA|UTF|ISO|TLS)-)[A-Z][A-Z0-9]+-\d+\b/, reason: '작업 번호' },
    { re: /#\d+/, reason: '이슈·PR 번호' },
    { re: /^\s*(feat|fix|chore|refactor|docs|test|ci|build|perf|style)(\([^)]*\))?!?:/i, reason: '커밋 접두어' },
    { re: /\b(feature|fix|release|hotfix|claude)\/\S+/i, reason: '브랜치 이름' },
]

// 에이전트가 단정하면 안 되는 표현(베타 제품을 정식 출시로 표현하지 않는 공개 기준)
const OVERCLAIM_PATTERN = /정식\s*(출시|버전|릴리스)/

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const isValidDate = value => {
    if (typeof value !== 'string' || !DATE_RE.test(value)) return false
    const parsed = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

const isPlainObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)

const sameEntry = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function checkLine(key, date, line, { agent, denylist }) {
    const errors = []
    const where = `${key} · ${date}`
    if (typeof line !== 'string' || line.trim() === '') return [`${where} · 빈 줄이 있습니다`]
    if ([...line].length > MAX_LINE_LENGTH) errors.push(`${where} · ${MAX_LINE_LENGTH}자를 넘는 줄: ${line}`)
    for (const { re, reason } of FORBIDDEN_PATTERNS) {
        if (re.test(line)) errors.push(`${where} · ${reason}가 들어 있습니다: ${line}`)
    }
    const lower = line.toLowerCase()
    for (const name of denylist) {
        if (name && lower.includes(name.toLowerCase())) errors.push(`${where} · 비공개 이름이 들어 있습니다: ${line}`)
    }
    if (agent && OVERCLAIM_PATTERN.test(line)) errors.push(`${where} · 단정 표현(정식 출시 등)이 들어 있습니다: ${line}`)
    return errors
}

function checkSolution(key, value, options) {
    const errors = []
    if (!isPlainObject(value)) return [`${key} · 객체가 아닙니다`]
    const extra = Object.keys(value).filter(k => k !== 'collectedThrough' && k !== 'entries')
    if (extra.length) errors.push(`${key} · 알 수 없는 필드: ${extra.join(', ')}`)
    if (!isValidDate(value.collectedThrough)) errors.push(`${key} · collectedThrough 날짜 형식이 잘못됐습니다: ${value.collectedThrough}`)
    if (!Array.isArray(value.entries)) return [...errors, `${key} · entries 가 배열이 아닙니다`]

    const seen = new Set()
    value.entries.forEach((entry, index) => {
        const date = entry?.date
        if (!isValidDate(date)) {
            errors.push(`${key} · ${date} · 날짜 형식이 잘못됐습니다`)
            return
        }
        // date·items 외의 필드는 검사를 거치지 않고 공개되므로 허용하지 않습니다.
        const extraFields = Object.keys(entry).filter(k => k !== 'date' && k !== 'items')
        if (extraFields.length) errors.push(`${key} · ${date} · 알 수 없는 필드: ${extraFields.join(', ')}`)
        if (seen.has(date)) errors.push(`${key} · ${date} · 같은 날짜 항목이 이미 있습니다`)
        seen.add(date)
        const prev = value.entries[index - 1]?.date
        if (index > 0 && isValidDate(prev) && date > prev) errors.push(`${key} · ${date} · 최신 날짜가 앞에 오도록 정렬해야 합니다`)
        const items = entry.items
        if (!Array.isArray(items) || items.length < 1 || items.length > MAX_ITEMS) {
            errors.push(`${key} · ${date} · 요약 줄은 1~${MAX_ITEMS}개여야 합니다`)
            return
        }
        for (const line of items) errors.push(...checkLine(key, date, line, options))
    })

    const latest = value.entries[0]?.date
    if (isValidDate(latest) && isValidDate(value.collectedThrough) && value.collectedThrough < latest) {
        errors.push(`${key} · collectedThrough(${value.collectedThrough})가 최신 항목 날짜(${latest})보다 이릅니다`)
    }
    return errors
}

// 에이전트 모드: 원본 main 대비 새 항목을 맨 앞에 추가하는 변경만 허용합니다.
function checkAgentChange(key, next, base) {
    const errors = []
    const baseEntries = base.entries
    const nextEntries = next.entries
    const added = nextEntries.length - baseEntries.length
    const tail = added >= 0 ? nextEntries.slice(added) : []
    if (added < 0 || !baseEntries.every((entry, i) => sameEntry(entry, tail[i]))) {
        errors.push(`${key} · 기존 항목이 수정되거나 삭제됐습니다(에이전트는 새 항목 추가만 할 수 있습니다)`)
        return errors
    }
    const baseLatest = baseEntries[0]?.date
    if (baseLatest) {
        for (const entry of nextEntries.slice(0, added)) {
            if (entry.date <= baseLatest) errors.push(`${key} · ${entry.date} · 새 항목 날짜가 기존 최신 항목(${baseLatest})보다 늦어야 합니다`)
        }
    }
    if (next.collectedThrough < base.collectedThrough) {
        errors.push(`${key} · collectedThrough 가 뒤로 갔습니다(${base.collectedThrough} → ${next.collectedThrough})`)
    }
    return errors
}

export function validateUpdates(next, { base = null, agent = false, denylist = [] } = {}) {
    if (!isPlainObject(next)) return ['최상위가 객체가 아닙니다']
    const errors = []
    const keys = Object.keys(next)
    for (const key of UPDATE_KEYS) if (!keys.includes(key)) errors.push(`${key} · 키가 없습니다`)
    for (const key of keys) if (!UPDATE_KEYS.includes(key)) errors.push(`${key} · 알 수 없는 키입니다(허용: ${UPDATE_KEYS.join(', ')})`)

    const options = { agent, denylist }
    for (const key of UPDATE_KEYS) if (key in next) errors.push(...checkSolution(key, next[key], options))

    if (agent) {
        if (!isPlainObject(base)) return [...errors, '에이전트 모드에는 비교 기준(--base)이 필요합니다']
        // 에이전트는 공개 fork 에 push 하므로 비공개 이름 검사를 건너뛸 수 없습니다.
        if (denylist.length === 0) return [...errors, '에이전트 모드에는 SOLUTION_UPDATES_DENYLIST(비공개 이름 목록)가 필요합니다']
        if (errors.length) return errors
        for (const key of UPDATE_KEYS) {
            const baseValue = base[key]
            if (!isPlainObject(baseValue) || !Array.isArray(baseValue.entries)) {
                errors.push(`${key} · 비교 기준에 이 솔루션이 없습니다`)
                continue
            }
            errors.push(...checkAgentChange(key, next[key], baseValue))
        }
    }
    return errors
}

function readJson(path) {
    return JSON.parse(readFileSync(path, 'utf8'))
}

function main(argv) {
    const args = [...argv]
    const agent = args.includes('--agent')
    const baseIndex = args.indexOf('--base')
    const basePath = baseIndex >= 0 ? args[baseIndex + 1] : null
    const rest = args.filter((arg, i) => arg !== '--agent' && i !== baseIndex && i !== baseIndex + 1)
    const target = rest[0] ?? fileURLToPath(new URL('../data/solution-updates.json', import.meta.url))

    if (agent && !basePath) {
        console.error('에이전트 모드에는 --base <원본 main 의 data/solution-updates.json> 이 필요합니다')
        return 1
    }
    const denylist = (process.env.SOLUTION_UPDATES_DENYLIST ?? '')
        .split(',')
        .map(name => name.trim())
        .filter(Boolean)

    let next
    let base = null
    try {
        next = readJson(target)
        if (basePath) base = readJson(basePath)
    } catch (error) {
        console.error(`JSON 을 읽지 못했습니다: ${error.message}`)
        return 1
    }

    const errors = validateUpdates(next, { base, agent, denylist })
    if (errors.length) {
        for (const error of errors) console.error(error)
        return 1
    }
    console.log(`통과: ${target}${agent ? ' (에이전트 모드)' : ''}`)
    return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    process.exitCode = main(process.argv.slice(2))
}
