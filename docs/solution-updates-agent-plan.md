# 솔루션 주간 업데이트 에이전트 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

## 요약

**Goal:** 솔루션 4개 페이지에 업데이트 타임라인을 추가하고, 클라우드 예약 에이전트가 안전하게 갱신안을 만들 수 있도록 데이터·검사·지침을 저장소에 갖춘다.

**Architecture:** 타임라인 정본은 `data/solution-updates.json` 한 파일이다. 화면은 공통 컴포넌트 하나를 4개 페이지에 넣는다. 의존성 없는 Node 스크립트가 JSON을 검사하며, 에이전트(push 전)와 PR 검사 워크플로가 같은 스크립트를 쓴다. 예약 작업 자체는 저장소 밖 설정이며 마지막 작업에서 승인을 받아 진행한다.

**Tech Stack:** Nuxt 4(SSG), Vue 3 `<script setup lang="ts">`, Node 22 내장 `node:test`(새 의존성 없음), GitHub Actions

**Spec:** [docs/solution-updates-agent-design.md](solution-updates-agent-design.md)

## Global Constraints

- 이 저장소는 공개 저장소다. 코드·문서·커밋 메시지에 비공개 제품 저장소 이름, 내부 작업명, 내부 경로를 쓰지 않는다.
- 새 npm 의존성을 추가하지 않는다.
- `.github/workflows/deploy.yml`은 수정하지 않는다.
- 데이터 키는 `coconut`·`lime`·`muscat`·`linkberry` 4개로 고정한다. 고객에게 보이는 이름은 `BerryLinker`다.
- 날짜는 KST 기준 `YYYY-MM-DD`다. 항목은 최신 날짜가 앞에 온다. 항목당 1~4줄, 줄당 80자 이하다.
- 코드 스타일: Prettier(세미콜론 없음, 작은따옴표, 들여쓰기 4칸, printWidth 200). 주석과 UI 문구는 한국어다.
- 화면은 `fb-design.css`의 클래스와 CSS 변수를 쓰고 색·간격을 하드코딩하지 않는다. 모든 항목은 JS 실행 전 정적 HTML에 포함되어야 한다.
- 커밋은 워크트리 브랜치 `worktree-solution-updates-agent`에만 한다. `main` 반영(push)과 저장소 밖 설정은 각각 사용자 승인 후 진행한다.

## Review Focus

- 같은 날 두 번 실행되어 같은 날짜 항목이 두 개 생기는 경우 → 에이전트 모드에서 실패해야 한다 (Task 1 테스트 `rejects duplicate dates`)
- 키 누락 또는 다른 키(예: `berrylinker`)가 들어간 경우 → 실패해야 한다 (Task 1 `rejects missing or unknown keys`)
- 한국어 문장 안에 URL·`#123`·커밋 해시·`feat:` 접두어가 섞인 경우 → 실패해야 한다 (Task 1 `rejects internal identifiers`)
- 담당자가 PR에서 이미 공개된 옛 줄을 고치거나 지운 경우 → 기본 모드는 통과, 에이전트 모드만 실패해야 한다 (Task 1 `allows human edits in default mode`)
- 항목이 하나도 없는 솔루션(현재 MUSCAT) → 섹션과 제목이 HTML에 전혀 나오지 않아야 한다 (Task 2 검증 단계)

---

### Task 1: 타임라인 데이터와 검사 스크립트

**Files:**

- Create: `data/solution-updates.json`
- Create: `scripts/validate-solution-updates.mjs`
- Create: `scripts/validate-solution-updates.test.mjs`
- Modify: `package.json` (scripts에 `"test:updates": "node --test scripts/validate-solution-updates.test.mjs"` 추가)

**Interfaces:**

- Produces:
    - JSON 형식: `{ [key]: { collectedThrough: string, entries: { date: string, items: string[] }[] } }`
    - `export const UPDATE_KEYS = ['coconut', 'lime', 'muscat', 'linkberry']`
    - `export function validateUpdates(next, { base = null, agent = false, denylist = [] } = {}): string[]` — 오류 메시지 배열, 빈 배열이면 통과
    - CLI: `node scripts/validate-solution-updates.mjs [--agent --base <json 경로>] [파일 경로, 기본 data/solution-updates.json]`. 통과 시 종료 코드 0, 실패 시 오류를 한 줄씩 출력하고 1. 에이전트 모드에서 `--base`가 없으면 1. `SOLUTION_UPDATES_DENYLIST`(쉼표 구분) 환경 변수를 `denylist`로 넘기고, 에이전트 모드에서 비어 있으면 경고만 출력한다.

- [ ] **Step 1: 초기 데이터 작성**

`data/solution-updates.json`에 키 4개를 넣고 각각 `{ "collectedThrough": <구현일 - 7일>, "entries": [] }`로 둔다. 2026-12-09에 구현하면 `"2026-12-02"`다. 소급 기록은 하지 않는다.

- [ ] **Step 2: 실패하는 테스트 작성** (`node:test`, `node:assert/strict`)

```js
test('accepts the seed file', () => assert.deepEqual(validateUpdates(seed), []))
test('rejects missing or unknown keys', () => {
    /* lime 삭제 → 오류 1개 이상, berrylinker 추가 → 오류 1개 이상 */
})
test('rejects bad shape', () => {
    /* date '2026-13-01', items [], items 5개, 81자 줄, entries 오름차순 → 각각 오류 */
})
test('rejects collectedThrough earlier than latest entry', () => {
    /* entries[0].date '2026-12-14', collectedThrough '2026-12-10' → 오류 */
})
test('rejects internal identifiers', () => {
    // 아래 각 문장을 items에 넣으면 오류가 나야 한다
    ;['자세한 내용은 https://example.com 참고', '문의 dev@example.com', '10.0.0.1 서버 개선', 'src/app/main.ts 수정', 'a1b2c3d 반영', 'TASK-123 완료', '#45 해결', 'feat: 로그인 개선', 'claude/solution-updates 반영', 'C:\\work\\x 정리']
})
test('rejects denylisted names case-insensitively', () => {
    /* denylist ['secret-repo'], 문장 'Secret-Repo 개선' → 오류 */
})
test('rejects duplicate dates', () => {
    /* 같은 date 항목 2개 → 오류 */
})
test('agent mode allows only new entries on top', () => {
    /* base에 항목 1개, next = [새 항목(더 늦은 날짜), base 항목 그대로] → [] */
    /* next에서 base 항목 문장 변경 → 오류, base 항목 삭제 → 오류, 새 항목 날짜 ≤ base 최신 날짜 → 오류 */
    /* collectedThrough가 base보다 이르면 → 오류 */
})
test('agent mode rejects release overclaims', () => {
    /* '정식 출시했습니다', '정식 버전 배포' → agent: true에서 오류, 기본 모드에서는 통과 */
})
test('allows human edits in default mode', () => {
    /* base 항목 문장을 고치거나 지운 next → 기본 모드 [] */
})
```

- [ ] **Step 3: 테스트 실패 확인**

Run: `npm run test:updates`
Expected: FAIL (`validateUpdates` 미정의)

- [ ] **Step 4: `validateUpdates` 구현**

순수 함수로 구현하고 CLI는 `import.meta.url`과 실행 경로가 같을 때만 동작시킨다. 금지 패턴: URL(`https?://`, `www.`), 이메일, IPv4, 슬래시나 백슬래시가 든 경로, 7~40자리 16진 해시, `[A-Z]{2,}-\d+`, `#\d+`, 줄 앞의 `(feat|fix|chore|refactor|docs|test|ci|build|perf)(\(...\))?:`, `(feature|fix|release|hotfix|claude)/` 형태. 과장 표현(에이전트 모드만): `정식\s*(출시|버전|릴리스)`. 오류 메시지는 `키 · 날짜 · 사유` 형식의 한국어로 쓴다.

- [ ] **Step 5: 테스트 통과 확인**

Run: `npm run test:updates` → 모든 테스트 PASS
Run: `node scripts/validate-solution-updates.mjs` → 종료 코드 0

- [ ] **Step 6: 포맷 확인 후 커밋**

Run: `npx prettier --check data/solution-updates.json scripts/validate-solution-updates.mjs scripts/validate-solution-updates.test.mjs package.json`

```bash
git add data/solution-updates.json scripts/validate-solution-updates.mjs scripts/validate-solution-updates.test.mjs package.json
git commit -m "Add solution update timeline data and validator"
```

---

### Task 2: 타임라인 화면

**Files:**

- Create: `data/solutionUpdates.ts`
- Create: `components/fb/FbUpdateLog.vue`
- Modify: `pages/solutions/coconut.vue`, `pages/solutions/lime.vue`, `pages/tools/linkberry.vue`, `pages/solutions/[slug].vue` (실행 중 결정: 배경 교차를 위해 각 FAQ 섹션 바로 뒤에 삽입)

**Interfaces:**

- Consumes: Task 1의 `data/solution-updates.json`
- Produces:
    - `export type SolutionUpdateKey = 'coconut' | 'lime' | 'muscat' | 'linkberry'`
    - `export interface SolutionUpdateEntry { date: string; items: string[] }`
    - `export function getSolutionUpdates(key: string): SolutionUpdateEntry[]` — 없는 키는 빈 배열. `data/linkberry.ts`처럼 JSON을 직접 import한다. 순수 데이터 모듈로 두고 Nuxt API를 쓰지 않는다.
    - `<FbUpdateLog :solution-key="..." :name="..." :alt="boolean" />`

- [ ] **Step 1: `data/solutionUpdates.ts` 작성**

- [ ] **Step 2: `FbUpdateLog.vue` 작성**

- 항목이 없으면 루트에 `v-if`를 걸어 아무것도 렌더링하지 않는다.
- `<section id="update-log" class="section">` (`alt`가 true면 `section--alt`), `fb-split container` 배치, eyebrow `UPDATES · 업데이트 기록`, h2 `{{ name }}은 이렇게 나아지고 있습니다.` 형식의 한 문장. 조사 처리는 빌더 판단이다.
- 최근 4개 항목은 펼쳐서 보여 준다. 나머지는 `<details class="bp-detail">` 하나에 `이전 기록 N건`으로 접는다. 날짜는 `<time :datetime="date">`, 표시 형식은 `2026.12.14`다.
- `fb-stagger`를 쓰면 반드시 `v-reveal`을 함께 쓴다(CLAUDE.md의 짝 규칙).

- [ ] **Step 3: 4개 페이지에 삽입**

- `coconut.vue`: `solutionKey 'coconut'`. 기존 `#updates`(최신 제품 현황)는 유지한다.
- `lime.vue`: `'lime'`. `brandNav`의 FAQ 앞에 `{ to: '#update-log', label: '업데이트' }`를 추가한다.
- `tools/linkberry.vue`: `'linkberry'`, name `BerryLinker`. `brandNav`에 같은 항목을 추가한다.
- `[slug].vue`: `solution.slug`.
- coconut의 `brandNav`에도 추가한다. 다만 항목이 없을 때 링크가 비지 않도록, 세 브랜드 페이지 모두 `getSolutionUpdates(key).length`가 있을 때만 앵커를 넣는다.
- `alt` 값은 각 페이지에서 바로 앞·뒤 섹션의 배경이 번갈아 보이도록 정한다. FAQ의 기존 배경 클래스 조건은 바꾸지 않는다.

- [ ] **Step 4: 빈 상태 생성 검증**

Run: `npm run generate` → 성공
Check: `.output/public/solutions/muscat/index.html`, `coconut`, `lime`, `tools/linkberry`의 HTML에 `update-log`가 없어야 한다. 페이지당 h1이 1개인지 확인한다.

- [ ] **Step 5: 항목이 있는 상태 생성 검증 (임시 데이터)**

`coconut`에 항목 5개(서로 다른 날짜)와 `linkberry`에 항목 1개를 임시로 넣는다. Run: `node scripts/validate-solution-updates.mjs` → 0, `npm run generate` → 성공.
Check:

- coconut HTML에 `id="update-log"`, 항목 문장 5개가 모두 포함되고 4개는 `<details>` 밖, 1개는 안에 있다.
- linkberry HTML에 `BerryLinker`가 표시된다.
- `npm run dev`로 1280px와 390px에서 가로 넘침이 없고 `#update-log` 앵커 이동이 헤더 아래에 맞는다.

확인 후 임시 항목을 되돌린다: `git checkout data/solution-updates.json`

- [ ] **Step 6: 포맷 확인 후 커밋**

```bash
git add data/solutionUpdates.ts components/fb/FbUpdateLog.vue pages/solutions/coconut.vue pages/solutions/lime.vue pages/tools/linkberry.vue "pages/solutions/[slug].vue"
git commit -m "Show solution update timeline on solution pages"
```

---

### Task 3: PR 검사 워크플로

**Files:**

- Create: `.github/workflows/solution-updates-check.yml`

**Interfaces:**

- Consumes: Task 1의 `npm run test:updates`와 CLI 기본 모드

- [ ] **Step 1: 워크플로 작성**

`on: pull_request`, `paths`는 `data/solution-updates.json`과 `scripts/validate-solution-updates*.mjs`. `permissions: contents: read`. 단계: `actions/checkout@v7` → `actions/setup-node@v7`(node 22, `deploy.yml`과 같은 버전) → `npm run test:updates` → `node scripts/validate-solution-updates.mjs`. 의존성 설치는 하지 않는다(외부 패키지를 쓰지 않음). Secret은 쓰지 않는다.

- [ ] **Step 2: 검증**

Run: `npm run test:updates && node scripts/validate-solution-updates.mjs` → 둘 다 성공. 워크플로에 적은 명령이 이 두 명령과 같은지 확인한다. 실제 실행은 Task 5의 첫 PR에서 확인된다.
Run: `git diff --stat main -- .github/workflows/deploy.yml` → 출력 없음

- [ ] **Step 3: 커밋**

```bash
git add .github/workflows/solution-updates-check.yml
git commit -m "Check solution update data on pull requests"
```

---

### Task 4: 에이전트 작업 지침과 프로젝트 지침 예외

**Files:**

- Create: `docs/solution-updates.md`
- Modify: `CLAUDE.md` ("확인된 사실만 공개하기" 항목과 "아키텍처" 하위 페이지 설명)

- [ ] **Step 1: `docs/solution-updates.md` 작성** (`## 요약`으로 시작)

설계 문서의 4·5·6절을 운영 문서로 옮긴다.

- **에이전트 절차**: ① fork `main`을 `merge-upstream` API로 동기화 ② 미처리 `claude/solution-updates-*` 브랜치 확인(있으면 "검토 대기" 보고 후 종료) ③ 솔루션별 `collectedThrough` 다음 날부터 실행일까지 커밋·병합 PR·릴리스 수집 ④ 요약 기준에 따라 작성 ⑤ `git show main:data/solution-updates.json > /tmp/base.json` 후 `node scripts/validate-solution-updates.mjs --agent --base /tmp/base.json` ⑥ `npm install && npm run generate` (실행 중 확인: `npm ci`는 기존 lockfile 불일치로 실패하므로 배포 워크플로와 같은 `npm install`을 쓰고 `package-lock.json`은 커밋하지 않음) ⑦ `claude/solution-updates-YYYY-MM-DD` 브랜치에 커밋·push ⑧ 근거 보고
- 요약 기준, 제외 대상, 금지 사항(제품 저장소에 쓰기 금지 포함)
- **근거 보고 형식**: 솔루션 · 요약 줄 · 근거(저장소/커밋·PR·릴리스). 실행 세션의 마지막 메시지에만 쓴다.
- **담당자 검토 절차**와 반려 시 브랜치 삭제
- **설정 절차**(Task 5 체크리스트)와 담당자 변경 시 예약 재생성
- **예약 작업 지시문 템플릿**: 제품 저장소 이름은 `<COCONUT 제품 저장소>` 같은 자리표시자로만 쓴다.

- [ ] **Step 2: `CLAUDE.md` 수정**

- "확인된 사실만 공개하기" 항목에 다음 취지의 한 문장을 추가한다: "`data/solution-updates.json`의 주간 업데이트 줄은 예외로, 근거를 예약 작업 실행 화면에서 담당자가 확인하고 PR 병합을 근거 확인으로 본다. 다른 공개 기준은 그대로 적용한다. 절차는 [docs/solution-updates.md](docs/solution-updates.md)"
- 아키텍처 표 아래에 "솔루션 업데이트 타임라인" 짧은 절을 추가한다: 정본 파일, 컴포넌트, 검사 명령, 에이전트는 fork에만 push한다는 사실.
- "작업 규칙"의 `main` 직접 push 규칙은 바꾸지 않는다.

- [ ] **Step 3: 검토**

문서만 바뀌므로 빌드는 생략한다(CLAUDE.md 허용). 링크 경로와 기존 규칙과의 충돌을 확인한다. 공개 금지 정보가 들어가지 않았는지, 로컬 셸에 `SOLUTION_UPDATES_DENYLIST`(비공개 저장소 이름, 쉼표 구분)를 설정하고 다음을 실행한다. 이름 목록 자체는 저장소에 적지 않는다.
Run: `for n in $(echo "$SOLUTION_UPDATES_DENYLIST" | tr ',' ' '); do git diff main --name-only | xargs grep -n -i -F "$n"; done; git diff main --name-only | xargs grep -n -F 'C:\project'` → 출력 없음

- [ ] **Step 4: 커밋**

```bash
git add docs/solution-updates.md CLAUDE.md docs/solution-updates-agent-design.md docs/solution-updates-agent-plan.md
git commit -m "Document the weekly solution update agent"
```

---

### Task 5: 반영과 저장소 밖 설정 (단계별 사용자 승인)

저장소 밖 계정에 영향을 주는 작업이다. 각 단계 전에 사용자에게 무엇을 어디에 만드는지 밝히고 승인을 받는다. 브라우저 화면 조작이 필요한 단계는 사용자가 직접 하거나, 사용자가 요청할 때만 Claude가 대신한다.

- [ ] **Step 1: 전체 검토**: 브랜치 전체에 `/code-review`를 실행하고 지적 사항을 반영한다.
- [ ] **Step 2: `main` 반영 (승인 필요)**: 승인 후 `main`에 병합·push한다. push는 곧 운영 배포다. 이 시점에는 항목이 비어 있어 화면 변화는 없다. 배포 후 4개 페이지가 정상 응답하는지 확인한다.
- [ ] **Step 3: fork 생성 (승인 필요)**: 사용자 개인 계정에 `fourberry/home`의 fork를 만든다.
- [ ] **Step 4: GitHub 연결 (사용자 수행)**: 제품 저장소 4개와 fork에 접근할 수 있도록 Claude GitHub App을 설치하거나 `/web-setup`을 실행한다. 각 제품 저장소의 기본 브랜치 보호 여부도 확인한다.
- [ ] **Step 5: 클라우드 환경 설정 (사용자 수행)**: 환경 변수 `SOLUTION_UPDATES_DENYLIST`에 비공개 저장소 이름들을 넣는다.
- [ ] **Step 6: 예약 작업 생성 (승인 필요)**: fork와 제품 저장소 4개를 연결한다(원본 `fourberry/home`은 연결하지 않는다). `docs/solution-updates.md`의 지시문 템플릿을 실제 저장소 이름으로 채운다. 일정은 `CRON_TZ=Asia/Seoul 7 9 * * 1`이고, 처음에는 꺼 둔 상태로 만든다.
- [ ] **Step 7: 수동 실행 검증**: "Run now"로 실행하고 설계 문서의 "첫 실행에서 확인할 것" 5개 항목을 확인한다. 특히 원본 저장소로의 push가 거부되는지 확인한다. 결과를 사용자에게 보고한다.
- [ ] **Step 8: 주간 예약 켜기 (승인 필요)**
