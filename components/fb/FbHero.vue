<template>
    <section ref="hero" class="hero section--ink">
        <div class="hero-grid container">
            <div class="hero-copy">
                <span class="eyebrow hero-fade">AI-Assisted Development &amp; SI · Since 2023</span>
                <!-- 줄 사이 공백(검색엔진이 읽는 띄어쓰기)과 강조 태그 뒤 조사가 어긋나지 않도록 한 줄로 유지합니다. -->
                <!-- prettier-ignore -->
                <h1><span class="ln"><span>한 발 앞선 IT 서비스로</span></span> <span class="ln"><span>고객의 경험과 <span class="accentword">가치</span>를</span></span> <span class="ln"><span>우선합니다.</span></span></h1>
                <p class="tagline hero-fade">making sweet and sour software.</p>
                <p class="sub hero-fade">시스템 통합과 맞춤형 솔루션으로 비즈니스의 디지털 전환을 앞당깁니다. 인증·메시징·데이터 수집은 검증된 자체 솔루션으로 도입 기간을 줄입니다.</p>
                <div class="hero-actions hero-fade">
                    <a href="#contact" class="btn btn-primary">
                        상담 문의하기
                        <span class="arw">→</span>
                    </a>
                    <a href="#services" class="btn btn-ghost">서비스 살펴보기</a>
                </div>
            </div>
            <FbHeroMark />
            <div class="hero-stats hero-fade">
                <div v-for="s in stats" :key="s.lbl" class="stat">
                    <div v-countup="s.count !== false" class="num">{{ s.num }}</div>
                    <div class="lbl">{{ s.lbl }}</div>
                </div>
            </div>
            <div class="hero-badge hero-fade">
                <div class="hb-t">AI · 보안 · 자동화 · 클라우드 · 모바일</div>
                <div class="hb-s">변화하는 시대에 맞춘 통합 IT 솔루션</div>
            </div>
        </div>
    </section>
</template>

<script setup lang="ts">
import { fbSolutions } from '~/data/solutions'

const stats = [
    // 연도는 0 부터 세면 고장난 것처럼 보이므로 카운트업 제외
    { num: '2023', lbl: '설립 연도 · Founded', count: false },
    { num: '15+', lbl: '수행 프로젝트 · Projects' },
    { num: String(fbSolutions.length), lbl: '자체 솔루션 · Products' },
]

// 인트로가 헤더 뒤로 다 지나가면 헤더를 밝은 색으로 되돌립니다 (AppHeader.vue).
const hero = ref<HTMLElement>()
const heroPassed = useHeroPassed()
let observer: IntersectionObserver | null = null
onMounted(() => {
    observer = new IntersectionObserver(([entry]) => (heroPassed.value = !entry?.isIntersecting), { rootMargin: '-71px 0px 0px 0px' })
    if (hero.value) observer.observe(hero.value)
})
onBeforeUnmount(() => {
    observer?.disconnect()
    heroPassed.value = false
})
</script>
