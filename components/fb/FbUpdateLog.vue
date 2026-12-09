<template>
    <!-- 항목이 없는 솔루션은 섹션 전체를 그리지 않습니다("변경 없음"을 노출하지 않음).
         접힌 이전 기록도 정적 HTML 에 그대로 들어가므로 JS 없이 읽을 수 있습니다. -->
    <section v-if="entries.length" id="update-log" class="section" :class="{ 'section--alt': alt }">
        <div class="fb-split container">
            <div class="fb-split-side">
                <span class="eyebrow">UPDATES · {{ name }} 업데이트 기록</span>
                <h2>꾸준히 나아지고 있습니다.</h2>
                <p class="lead">최근 반영된 개선 사항을 날짜별로 정리했습니다.</p>
            </div>
            <div class="fb-update-log">
                <article v-for="entry in recent" :key="entry.date" class="fb-update-entry">
                    <time :datetime="entry.date">{{ formatDate(entry.date) }}</time>
                    <ul>
                        <li v-for="item in entry.items" :key="item">{{ item }}</li>
                    </ul>
                </article>
                <details v-if="older.length" class="bp-detail">
                    <summary>
                        이전 기록 {{ older.length }}건
                        <span class="bp-detail-icon" aria-hidden="true">+</span>
                    </summary>
                    <article v-for="entry in older" :key="entry.date" class="fb-update-entry">
                        <time :datetime="entry.date">{{ formatDate(entry.date) }}</time>
                        <ul>
                            <li v-for="item in entry.items" :key="item">{{ item }}</li>
                        </ul>
                    </article>
                </details>
            </div>
        </div>
    </section>
</template>

<script setup lang="ts">
import { getSolutionUpdates } from '~/data/solutionUpdates'

const props = withDefaults(
    defineProps<{
        /** data/solution-updates.json 의 키 */
        solutionKey: string
        /** 고객에게 보이는 제품 이름 */
        name: string
        /** 앞뒤 섹션과 배경이 번갈아 보이도록 section--alt 를 붙입니다 */
        alt?: boolean
    }>(),
    { alt: false }
)

// 펼쳐 두는 최근 기록 수. 나머지는 '이전 기록'으로 접습니다.
const RECENT_COUNT = 4

const entries = getSolutionUpdates(props.solutionKey)
const recent = entries.slice(0, RECENT_COUNT)
const older = entries.slice(RECENT_COUNT)

const formatDate = (date: string) => date.replaceAll('-', '.')
</script>

<style scoped>
.fb-update-entry {
    padding: 20px 0;
    border-bottom: 1px solid var(--line);
}
.fb-update-entry:first-child {
    padding-top: 0;
}
.fb-update-entry time {
    display: block;
    font-size: 14px;
    font-weight: 600;
    color: var(--accent);
}
.fb-update-entry ul {
    margin: 10px 0 0;
    padding-left: 18px;
    list-style: disc;
}
.fb-update-entry li {
    font-size: 15px;
    line-height: 1.75;
    color: var(--ink-2);
    overflow-wrap: anywhere;
}
.fb-update-log .bp-detail .fb-update-entry {
    padding-left: 4px;
    padding-right: 4px;
}
</style>
