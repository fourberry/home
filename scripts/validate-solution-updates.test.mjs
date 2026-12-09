// 솔루션 업데이트 타임라인 검사 스크립트의 테스트. 실행: npm run test:updates
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validateUpdates } from './validate-solution-updates.mjs'

const seed = JSON.parse(readFileSync(new URL('../data/solution-updates.json', import.meta.url), 'utf8'))

const clone = value => structuredClone(value)

// 에이전트 모드는 비공개 이름 목록이 있어야 동작합니다.
const AGENT = { agent: true, denylist: ['private-name'] }

// 기본 형태: coconut 에만 항목을 넣은 데이터
const withEntries = (entries, collectedThrough = '2026-12-14') => {
    const data = clone(seed)
    data.coconut = { collectedThrough, entries }
    return data
}

const entry = (date, items = ['관리 화면에서 로그인 기록을 기간별로 찾을 수 있게 했습니다.']) => ({ date, items })

test('accepts the seed file', () => {
    assert.deepEqual(validateUpdates(seed), [])
})

test('rejects missing or unknown keys', () => {
    const missing = clone(seed)
    delete missing.lime
    assert.ok(validateUpdates(missing).length > 0)

    const unknown = clone(seed)
    unknown.berrylinker = { collectedThrough: '2026-12-02', entries: [] }
    assert.ok(validateUpdates(unknown).length > 0)
})

test('rejects bad shape', () => {
    assert.ok(validateUpdates(withEntries([entry('2026-13-01')], '2026-12-31')).length > 0, 'invalid month')
    assert.ok(validateUpdates(withEntries([entry('2026-12-14', [])])).length > 0, 'no items')
    assert.ok(validateUpdates(withEntries([entry('2026-12-14', ['가', '나', '다', '라', '마'])])).length > 0, 'five items')
    assert.ok(validateUpdates(withEntries([entry('2026-12-14', ['가'.repeat(81)])])).length > 0, '81 chars')
    assert.deepEqual(validateUpdates(withEntries([entry('2026-12-14', ['가'.repeat(80)])])), [], '80 chars ok')
    assert.ok(validateUpdates(withEntries([entry('2026-12-07'), entry('2026-12-14')])).length > 0, 'ascending order')
    assert.ok(validateUpdates(withEntries([], '2026-12')).length > 0, 'bad collectedThrough')
})

test('rejects collectedThrough earlier than latest entry', () => {
    assert.ok(validateUpdates(withEntries([entry('2026-12-14')], '2026-12-10')).length > 0)
})

test('rejects internal identifiers', () => {
    const lines = [
        '자세한 내용은 https://example.com 참고',
        '자세한 내용은 www.example.com 참고',
        '문의 dev@example.com',
        '10.0.0.1 서버 개선',
        'src/app/main.ts 수정',
        'a1b2c3d 반영',
        'TASK-123 완료',
        '#45 해결',
        'feat: 로그인 개선',
        'fix(auth): 로그인 개선',
        'claude/solution-updates 반영',
        'C:\\work\\x 정리',
    ]
    for (const line of lines) {
        assert.ok(validateUpdates(withEntries([entry('2026-12-14', [line])])).length > 0, line)
    }
})

test('accepts ordinary customer sentences', () => {
    const lines = ['AES-256 암호화로 저장 데이터를 보호합니다.', 'PC/모바일 화면의 글자 크기를 조정했습니다.', 'BerryLinker 0.1.1-beta.24 베타를 공개했습니다.', 'SSO 로그인 화면을 개선했습니다.']
    assert.deepEqual(validateUpdates(withEntries([entry('2026-12-14', lines)])), [])
})

test('accepts platform lists, framework names and plain numbers', () => {
    const lines = ['Windows/macOS/Linux 설치 파일을 함께 제공합니다.', 'Node.js 22 환경을 지원합니다.', 'Vue.js 화면의 응답 속도를 개선했습니다.', '1000000건 발송을 안정적으로 처리합니다.']
    assert.deepEqual(validateUpdates(withEntries([entry('2026-12-14', lines)])), [])
})

test('still rejects source file names', () => {
    for (const line of ['main.js 수정', 'server.ts 정리', 'README.md 갱신']) {
        assert.ok(validateUpdates(withEntries([entry('2026-12-14', [line])])).length > 0, line)
    }
})

test('rejects unknown fields inside an entry', () => {
    const data = withEntries([{ date: '2026-12-14', items: ['검색 기능을 개선했습니다.'], note: '내부 근거' }])
    assert.ok(validateUpdates(data).length > 0)
})

test('agent mode requires a denylist', () => {
    const base = clone(seed)
    const errors = validateUpdates(clone(seed), { base, agent: true, denylist: [] })
    assert.ok(errors.length > 0)
})

test('rejects denylisted names case-insensitively', () => {
    const data = withEntries([entry('2026-12-14', ['Secret-Repo 개선'])])
    assert.deepEqual(validateUpdates(data), [])
    assert.ok(validateUpdates(data, { denylist: ['secret-repo'] }).length > 0)
})

test('rejects duplicate dates', () => {
    assert.ok(validateUpdates(withEntries([entry('2026-12-14'), entry('2026-12-14')])).length > 0)
})

test('agent mode allows only new entries on top', () => {
    const base = withEntries([entry('2026-12-07')], '2026-12-07')
    const ok = withEntries([entry('2026-12-14', ['예약 발송 화면을 더 빠르게 열 수 있게 했습니다.']), entry('2026-12-07')], '2026-12-14')
    assert.deepEqual(validateUpdates(ok, { base, ...AGENT }), [])

    const edited = withEntries([entry('2026-12-14'), entry('2026-12-07', ['다른 문장으로 바꿨습니다.'])], '2026-12-14')
    assert.ok(validateUpdates(edited, { base, ...AGENT }).length > 0, 'edited old entry')

    const removed = withEntries([entry('2026-12-14')], '2026-12-14')
    assert.ok(validateUpdates(removed, { base, ...AGENT }).length > 0, 'removed old entry')

    const notNewer = withEntries([entry('2026-12-07', ['새 문장입니다.']), entry('2026-12-07')], '2026-12-14')
    assert.ok(validateUpdates(notNewer, { base, ...AGENT }).length > 0, 'new entry not newer')

    const backwards = withEntries([entry('2026-12-07')], '2026-12-07')
    backwards.lime.collectedThrough = '2026-12-01'
    assert.ok(validateUpdates(backwards, { base, ...AGENT }).length > 0, 'collectedThrough moved back')
})

test('agent mode requires base', () => {
    assert.ok(validateUpdates(seed, { agent: true }).length > 0)
})

test('agent mode rejects release overclaims', () => {
    for (const line of ['정식 출시했습니다.', '정식 버전을 배포했습니다.']) {
        const data = withEntries([entry('2026-12-14', [line])])
        const base = clone(seed)
        assert.ok(validateUpdates(data, { base, ...AGENT }).length > 0, line)
        assert.deepEqual(validateUpdates(data), [], `default mode: ${line}`)
    }
})

test('allows human edits in default mode', () => {
    const edited = withEntries([entry('2026-12-07', ['담당자가 고친 문장입니다.'])], '2026-12-07')
    assert.deepEqual(validateUpdates(edited), [])
    const removed = withEntries([], '2026-12-14')
    assert.deepEqual(validateUpdates(removed), [])
})
