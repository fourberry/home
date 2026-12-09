import updates from './solution-updates.json'

// 솔루션 업데이트 타임라인 읽기 전용 진입점.
//  - 정본: data/solution-updates.json (주간 업데이트 에이전트가 갱신안을 만들고 담당자가 PR 로 병합)
//  - 화면: components/fb/FbUpdateLog.vue
//  - 검사: node scripts/validate-solution-updates.mjs
// 순수 데이터 모듈입니다. Nuxt 전용 API 를 쓰지 마세요.

export type SolutionUpdateKey = 'coconut' | 'lime' | 'muscat' | 'linkberry'

export interface SolutionUpdateEntry {
    /** 실행일(KST) YYYY-MM-DD */
    date: string
    /** 고객용 요약 1~4줄 */
    items: string[]
}

interface SolutionUpdateLog {
    collectedThrough: string
    entries: SolutionUpdateEntry[]
}

const logs = updates as Record<SolutionUpdateKey, SolutionUpdateLog>

/** 최신 날짜가 앞에 오는 항목 목록. 없는 키는 빈 배열입니다. */
export function getSolutionUpdates(key: string): SolutionUpdateEntry[] {
    return logs[key as SolutionUpdateKey]?.entries ?? []
}
