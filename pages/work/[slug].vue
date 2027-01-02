<template>
    <div>
        <section class="section fb-page-head">
            <div class="container">
                <FbBreadcrumb :items="crumbs" />
                <span class="eyebrow">{{ project.category }} · {{ project.period }}</span>
                <h1>{{ project.title }}</h1>
                <p class="fb-client">Client · {{ project.client }}</p>
                <p class="lead fb-pre">{{ project.overview }}</p>
                <div v-if="hasDetailedScope" class="fb-page-actions">
                    <a class="btn btn-ghost" href="#project-scope">수행 범위 바로 보기</a>
                </div>
            </div>
        </section>

        <section class="section section--ink">
            <div class="container">
                <img class="fb-shot" :src="project.thumb" :alt="project.thumbAlt ?? `${project.client} ${project.title} 화면`" />
            </div>
        </section>

        <section class="section">
            <div class="fb-split container">
                <div class="fb-split-side">
                    <span class="eyebrow">Background · 과제</span>
                    <h2>어떤 과제였나.</h2>
                </div>
                <div class="fb-prose">
                    <p>{{ project.background }}</p>
                    <div v-if="project.demoUrl">
                        <a class="btn btn-ghost" :href="project.demoUrl">공식 제품 데모 보기</a>
                    </div>
                </div>
            </div>
        </section>

        <section class="section section--alt">
            <div id="project-scope" class="fb-split container" tabindex="-1">
                <div class="fb-split-side">
                    <span class="eyebrow">Scope · 수행 범위</span>
                    <h2>수행 범위.</h2>
                </div>
                <ol class="fb-scope">
                    <li v-for="item in project.scope" :key="typeof item === 'string' ? item : item.title">
                        <template v-if="typeof item === 'string'">{{ item }}</template>
                        <template v-else>
                            <h3>{{ item.title }}</h3>
                            <p>{{ item.description }}</p>
                        </template>
                    </li>
                </ol>
            </div>
        </section>

        <section v-if="project.stack?.length" class="section">
            <div class="fb-split container">
                <div class="fb-split-side">
                    <span class="eyebrow">Stack · 기술</span>
                    <h2>사용 기술.</h2>
                </div>
                <ul class="fb-chips">
                    <li v-for="t in project.stack" :key="t">{{ t }}</li>
                </ul>
            </div>
        </section>

        <!-- 배경색을 번갈아 주기 위한 조건부 클래스.
             바로 위 "사용 기술" 섹션은 stack 이 비면 통째로 빠지므로,
             그때는 이 섹션이 앞의 밝은 배경(--alt)을 그대로 이어받지 않도록 합니다. -->
        <section class="section" :class="{ 'section--alt': project.stack?.length }">
            <div class="fb-prose fb-prose--narrow container">
                <span class="eyebrow">Note · 용어 풀이</span>
                <h2>{{ project.domainTitle }}</h2>
                <p class="fb-pre">{{ project.domainBody }}</p>
            </div>
        </section>

        <section class="section section--ink">
            <div class="container">
                <div class="section-head">
                    <span class="eyebrow">Work · 다른 실적</span>
                    <h2>다른 프로젝트도 보시겠어요?</h2>
                </div>
                <div v-reveal class="work-grid fb-stagger">
                    <NuxtLink v-for="p in others" :key="p.id" class="work-card" :to="`/work/${p.id}/`">
                        <div class="work-thumb">
                            <img class="slot-img" :src="p.thumb" :alt="`${p.client} — ${p.title}`" loading="lazy" />
                        </div>
                        <div class="work-meta">
                            <span class="yr">{{ p.period }}</span>
                            <h3>{{ p.client }}</h3>
                            <p>{{ p.title }}</p>
                        </div>
                        <div class="work-more">자세히 보기 →</div>
                    </NuxtLink>
                </div>
            </div>
        </section>

        <FbCtaBand />
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { fbProjects, findProject } from '~/data/projects'

const route = useRoute()
const slug = String(route.params.slug)
const found = findProject(slug)

// 프리렌더 중 존재하지 않는 slug 가 들어오면 여기서 멈춥니다.
if (!found) {
    throw createError({ statusCode: 404, statusMessage: '존재하지 않는 실적입니다.', fatal: true })
}
const project = found
const hasDetailedScope = project.scope.some(item => typeof item !== 'string')

// 목록에서 현재 실적 다음 3건을 보여주고, 끝에 닿으면 처음으로 돌아갑니다.
// 항상 앞 3건만 고르면 뒤쪽 실적은 추천에서 계속 빠져 내부 링크를 받지 못합니다.
const others = computed(() => {
    const index = fbProjects.indexOf(project)
    return [...fbProjects.slice(index + 1), ...fbProjects.slice(0, index)].slice(0, 3)
})

const crumbs = [
    { name: '홈', path: '/' },
    { name: '수행 실적', path: '/work' },
    { name: project.client, path: `/work/${project.id}` },
]

useFbSeo({
    title: project.seoTitle,
    description: project.seoDescription,
    path: `/work/${project.id}`,
    image: project.thumb,
})
</script>

<style scoped>
#project-scope {
    scroll-margin-top: 96px;
}

.fb-scope h3 {
    font-size: 18px;
}

.fb-scope p {
    margin-top: 8px;
    color: var(--ink-2);
    line-height: 1.7;
}
</style>
