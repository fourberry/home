# 솔루션 주간 업데이트 운영 안내

## 요약

솔루션 페이지 4곳(COCONUT·LIME·MUSCAT·BerryLinker)의 "업데이트 기록"은 `data/solution-updates.json` 한 파일에서 나옵니다.
매주 Claude Code 클라우드 예약 작업(이하 에이전트)이 제품 저장소의 변경을 모아 고객용 요약을 쓰고, 홈페이지 **fork 저장소**의 `claude/solution-updates-YYYY-MM-DD` 브랜치에 올립니다.
예약 소유자인 담당자가 근거를 확인하고 원본 저장소로 PR을 열어 병합하면 기존 배포 워크플로가 운영에 반영합니다.

- 설계와 결정 배경: [solution-updates-agent-design.md](solution-updates-agent-design.md)
- 이 저장소는 공개 저장소입니다. 이 문서와 에이전트가 올리는 커밋·브랜치에는 비공개 저장소 이름, 내부 작업명, 내부 경로를 적지 않습니다. 솔루션과 제품 저장소의 대응표는 예약 작업 지시문(비공개)에만 둡니다.

## 구성

| 항목 | 위치 |
|---|---|
| 데이터 정본 | [data/solution-updates.json](../data/solution-updates.json) — 키 `coconut`·`lime`·`muscat`·`linkberry`, 각 `{ collectedThrough, entries[{ date, items[] }] }` |
| 화면 | [components/fb/FbUpdateLog.vue](../components/fb/FbUpdateLog.vue) — 각 솔루션 페이지 FAQ 바로 뒤. 항목이 없으면 섹션과 헤더 앵커가 나오지 않음 |
| 검사 | `node scripts/validate-solution-updates.mjs` (기본 모드), `--agent --base <파일>` (에이전트 모드), 테스트 `npm run test:updates` |
| PR 검사 | [.github/workflows/solution-updates-check.yml](../.github/workflows/solution-updates-check.yml) — 데이터 파일을 바꾸는 PR 에서만 실행. 배포와 무관 |

`collectedThrough`는 "이 날짜까지 수집·판단을 마쳤다"는 표시입니다. 제안이 병합되면 앞으로 나아가므로, 담당자가 PR 에서 줄을 지운 경우에도 같은 변경을 다시 제안하지 않습니다. 항목 날짜는 수집 기간의 마지막 날(실행 전날)입니다.

## 에이전트 절차

예약 작업 지시문이 이 절을 따르라고 지시합니다. 아래 `<FORK>`는 홈페이지 fork 저장소(`소유자/저장소`)입니다.

1. **날짜 확인**: `RUN_DATE=$(TZ=Asia/Seoul date +%F)`, `END_DATE=$(TZ=Asia/Seoul date -d yesterday +%F)`. 수집은 실행 전날(`END_DATE`) 23:59까지만 합니다. 실행 당일 변경까지 넣고 `collectedThrough`를 당일로 두면, 실행 뒤 같은 날 병합된 변경이 다음 주 수집 범위에서도 빠지기 때문입니다.
2. **fork 동기화**: `gh api -X POST repos/<FORK>/merge-upstream -f branch=main` 후 `git fetch origin main`
3. **미처리 제안 확인**: `git ls-remote --heads origin 'claude/solution-updates-*'`로 브랜치를 찾습니다. 브랜치의 `data/solution-updates.json`에서 어느 솔루션이든 `collectedThrough`가 `origin/main`보다 늦으면 지난 제안이 아직 병합되지 않은 것입니다. 이때는 아무것도 push하지 않고 "지난 제안 검토 대기"와 해당 브랜치 이름을 보고한 뒤 끝냅니다.
4. **작업 브랜치**: `git checkout -B claude/solution-updates-$RUN_DATE origin/main`
5. **수집**: 솔루션마다 `collectedThrough` 다음 날 00:00부터 `END_DATE` 23:59(KST)까지, 지시문의 대응표에 있는 제품 저장소에서 모읍니다. GraphQL 과 `gh pr` 명령은 막혀 있으므로 REST(`gh api`)를 씁니다.
    - 기본 브랜치 커밋: `repos/<제품 저장소>/commits?since=...&until=...&per_page=100` (`--paginate`)
    - 병합된 PR: `repos/<제품 저장소>/pulls?state=closed&sort=updated&direction=desc&per_page=100` 중 `merged_at`이 기간 안인 것
    - 릴리스: `repos/<제품 저장소>/releases?per_page=20` 중 `published_at`이 기간 안인 것
6. **작성**: 아래 "요약 기준"에 따라 솔루션별로 새 항목 `{ "date": END_DATE, "items": [...] }`를 `entries` 맨 앞에 추가합니다. 쓸 내용이 없으면 항목을 만들지 않습니다. 기존 항목은 고치거나 지우지 않고, `date`·`items` 외의 필드를 넣지 않습니다(근거는 10단계 보고에만 씁니다).
    - **네 솔루션 모두 새 항목이 없으면** 아무것도 커밋·push하지 않고 "이번 주 공개할 변경 없음"과 솔루션별 사유를 보고한 뒤 끝냅니다. `collectedThrough`만 바꾼 제안으로 담당자를 번거롭게 하지 않기 위해서입니다. 이 경우 다음 실행이 같은 기간을 다시 판단합니다.
    - 하나라도 새 항목이 있으면 네 솔루션 모두 `collectedThrough`를 `END_DATE`로 바꿉니다.
7. **검사**: `git show origin/main:data/solution-updates.json > /tmp/base.json` 후 `node scripts/validate-solution-updates.mjs --agent --base /tmp/base.json`. 환경 변수 `SOLUTION_UPDATES_DENYLIST`가 없으면 검사가 실패합니다. 이때는 push하지 않고 "비공개 이름 목록 미설정"을 보고합니다. 실패하면 문장을 고쳐 다시 검사합니다. 세 번 고쳐도 실패하면 push하지 않고 오류를 보고합니다.
8. **빌드 확인**: `npm install --no-audit --no-fund` 후 `npm run generate`. 이 저장소는 `package-lock.json`이 `package.json`과 맞지 않아 `npm ci`가 실패하므로 배포 워크플로와 같은 `npm install`을 씁니다. 실패하면 push하지 않고 보고합니다.
9. **커밋·push**: **`data/solution-updates.json` 하나만** 커밋합니다(`npm install`이 바꾼 `package-lock.json`은 커밋하지 않습니다). 커밋 메시지는 `Update solution timeline $RUN_DATE`. `git push origin claude/solution-updates-$RUN_DATE`.
10. **근거 보고**: 세션의 마지막 메시지에 아래 형식으로 남깁니다.

### 근거 보고 형식 (실행 세션의 마지막 메시지에만)

```text
실행일: 2026-12-14 · 브랜치: claude/solution-updates-2026-12-14
수집 기간: 솔루션별 시작일 ~ 2026-12-13 (항목 날짜 2026-12-13)

[COCONUT]
- 요약 줄: 관리 화면에서 로그인 기록을 기간별로 찾을 수 있게 했습니다.
  근거: <제품 저장소> PR #NN "제목", 커밋 abc1234 ...
- 제외한 변경: 의존성 갱신 3건, 테스트 2건 (고객 체감 변화 없음)

[LIME] 항목 없음 — 사유
[MUSCAT] 변경 없음
[BerryLinker] ...

제품 저장소 변경: 없음 (읽기만 함)
검사: 통과 · 빌드: 통과
```

이 보고는 커밋·브랜치·PR 설명에 옮기지 않습니다. 저장소 이름과 PR 번호가 들어 있기 때문입니다.

## 요약 기준

- 고객이 체감하는 변화만 고릅니다: 새 기능, 화면·사용성 개선, 안정성·속도 개선, 지원 범위 확대, 공개 릴리스.
- 제외합니다: 리팩터링, 의존성 갱신, 테스트, CI·빌드, 문서, 내부 도구, 코드 정리, 되돌린 변경.
- 보안 수정은 "보안을 강화했습니다" 수준으로만 쓰고 취약점 내용은 쓰지 않습니다.
- 존댓말 한 문장, 줄당 80자 이하, 항목당 1~4줄입니다. 영어 커밋 표현을 옮기지 말고 고객의 말로 씁니다.
- 고객에게 보이는 이름은 COCONUT, LIME, MUSCAT, BerryLinker 입니다.
- 제품 상태와 표현은 기존 정본을 따릅니다: `data/solutions.ts`, `data/coconut.ts`, `data/lime.ts`, `data/linkberry.ts`와 `docs/`의 공개 근거 문서([linkberry-beta.md](linkberry-beta.md) 등). 베타를 정식 출시로, 개발 중인 기능을 제공 중으로 쓰지 않습니다. 성능·정량 성과를 근거 없이 단정하지 않습니다.
- 쓰지 않습니다: 저장소·브랜치 이름, 커밋 해시, 이슈·PR·작업 번호, 파일 경로, URL, 이메일, IP·호스트명, 고객사 이름, 개발자 이름.

## 금지 사항

- **제품 저장소에는 아무것도 쓰지 않습니다.** 커밋·push·브랜치·이슈·댓글 모두 금지입니다. 제품 저장소는 읽기만 합니다.
- 원본 홈페이지 저장소에 push하거나 PR 을 열지 않습니다. 원본은 예약 작업에 연결하지 않으므로 시도해도 거부됩니다.
- fork 의 `main`에 직접 커밋하지 않습니다(동기화 API 만 사용).
- `data/solution-updates.json` 외의 파일을 커밋하지 않습니다.

## 담당자 검토 절차

예약 작업 소유자가 검토자입니다. 근거 보고가 있는 실행 화면은 예약 소유자만 볼 수 있습니다.

1. 실행 완료 알림을 받으면 실행 화면에서 요약 줄과 근거 보고를 확인합니다. 알림이 없는 주에는 예약 상태를 확인합니다(GitHub 연결이 끊기면 최대 72시간 건너뛴 뒤 예약이 꺼집니다).
2. fork 의 `claude/solution-updates-YYYY-MM-DD` 브랜치에서 원본 `main`으로 PR 을 엽니다(GitHub 의 "Compare & pull request"). PR 설명에도 공개 가능한 내용만 씁니다.
3. 고칠 문장은 PR 에서 고치고, 공개하지 않을 줄은 지웁니다. PR 검사가 다시 돕니다.
4. 문장을 전부 반려할 때도 **새 줄을 모두 지우고 병합합니다.** 그래야 `collectedThrough`가 앞으로 나아가 다음 주에 같은 변경을 다시 제안하지 않습니다(화면에는 변화가 없습니다). PR 을 닫고 fork 의 브랜치를 삭제하는 것은 실행 자체가 잘못된 경우에만 합니다. 이때 같은 기간은 다음 실행이 다시 다룹니다. 브랜치를 남겨 두면 다음 실행이 "검토 대기"로 건너뜁니다.
5. 병합하면 배포 워크플로가 운영에 반영합니다. 배포 후 변경된 솔루션 페이지가 정상 응답하는지 확인합니다.

근거 기록: 주간 업데이트 줄은 [CLAUDE.md](../CLAUDE.md)의 "새 주장의 근거는 `docs/`에 기록" 규칙의 예외입니다. 담당자가 실행 화면의 근거 보고를 확인하고 PR 을 병합하는 것을 근거 확인으로 봅니다.

## 설정 절차

예약 작업은 만든 사람의 Claude 구독과 GitHub 계정으로 동작합니다. 담당자가 바뀌면 새 담당자가 아래 절차로 다시 만들고, 이전 예약은 끕니다.

1. 개인 계정에 `fourberry/home`의 fork 를 만듭니다.
2. 제품 저장소 4개와 fork 에 접근할 수 있도록 Claude GitHub App 을 각 계정·조직에 설치하거나, CLI 에서 `/web-setup`을 실행합니다.
3. 각 제품 저장소의 기본 브랜치 보호 여부를 확인합니다(에이전트는 연결된 저장소에 쓸 권한을 갖게 됩니다).
4. 클라우드 환경에 환경 변수 `SOLUTION_UPDATES_DENYLIST`를 설정합니다. 값은 비공개 저장소 이름과 내부 작업명을 쉼표로 구분한 목록입니다. 없으면 에이전트 모드 검사가 실패해 push되지 않습니다.
5. 예약 작업을 만듭니다: 저장소는 fork + 제품 저장소 4개(**원본 `fourberry/home`은 연결하지 않음**), 일정은 `CRON_TZ=Asia/Seoul 7 9 * * 1`(매주 월요일 09:07), 지시문은 아래 템플릿. 처음에는 꺼 둔 상태로 만듭니다.
6. "Run now"로 수동 실행해 다음을 확인한 뒤 예약을 켭니다.
    - 원본 저장소로의 push·PR 생성이 거부되는지
    - fork 동기화 API 가 허용되는지
    - 제품 저장소 4개의 커밋·PR·릴리스를 모두 읽었는지
    - `npm install`과 `npm run generate`가 시간 안에 끝나는지

### 예약 작업 지시문 템플릿

자리표시자(`<...>`)를 채워 예약 작업에만 넣습니다. 채운 지시문을 이 저장소에 커밋하지 않습니다.

```text
홈페이지 fork 저장소 <FORK> 의 docs/solution-updates.md "에이전트 절차"를 그대로 따라
이번 주 솔루션 업데이트 갱신안을 만들어라.

솔루션과 제품 저장소 대응:
- coconut: <COCONUT 제품 저장소>
- lime: <LIME 제품 저장소>
- muscat: <MUSCAT 제품 저장소>
- linkberry: <BerryLinker 제품 저장소>

제품 저장소는 읽기만 하고 어떤 쓰기도 하지 마라.
data/solution-updates.json 외의 파일은 커밋하지 마라.
검사나 빌드가 실패하면 push하지 말고 실패 내용을 보고하라.
마지막 메시지에 문서의 "근거 보고 형식"으로 보고하라.
```
