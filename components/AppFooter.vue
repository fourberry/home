<template>
    <footer class="site-footer">
        <div class="container">
            <div class="footer-top">
                <div>
                    <div class="footer-brand">
                        <span class="fb-chip"><span class="fb-mark"></span></span>
                        FOURBERRY
                    </div>
                    <p class="footer-brand-sub">한 발 앞선 IT 서비스로 고객의 경험과 가치를 우선합니다. making sweet and sour software.</p>
                    <a
                        class="footer-social"
                        :href="fbCompany.instagramUrl"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Instagram — 포베리 공식 계정 (새 창)"
                        @click="trackContactChannel('instagram')"
                    >
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <rect x="2" y="2" width="20" height="20" rx="5" />
                            <circle cx="12" cy="12" r="4" />
                            <path d="M17.5 6.5h.01" />
                        </svg>
                        Instagram
                    </a>
                </div>
                <!-- 푸터의 내부 링크는 사람에게도 쓸모가 있지만, 검색엔진이 하위 페이지를
                     발견하는 경로이기도 합니다. 새 페이지를 만들면 여기에도 추가하세요. -->
                <div class="footer-col">
                    <h5>Company</h5>
                    <NuxtLink to="/#about">회사소개</NuxtLink>
                    <NuxtLink to="/#services">서비스</NuxtLink>
                    <NuxtLink to="/how-we-work/" @click="trackEntry('footer')">AI와 함께 개발하는 방식</NuxtLink>
                    <NuxtLink to="/#culture">컬처</NuxtLink>
                    <NuxtLink to="/#faq">FAQ</NuxtLink>
                </div>
                <div class="footer-col">
                    <h5>Solution</h5>
                    <NuxtLink to="/solutions/">자체 솔루션</NuxtLink>
                    <NuxtLink v-for="s in fbSolutions" :key="s.slug" :to="`/solutions/${s.slug}/`">{{ s.name }} {{ s.ko }}</NuxtLink>
                    <h5 class="footer-tools-heading">Tools</h5>
                    <NuxtLink to="/#tools">개발·운영 도구</NuxtLink>
                    <NuxtLink :to="linkberryPath + '/'">{{ linkberryTool.name }} {{ linkberryTool.ko }} · 베타</NuxtLink>
                </div>
                <div class="footer-col">
                    <h5>Work</h5>
                    <NuxtLink to="/services/si-sm/">SI 구축 · SM 운영</NuxtLink>
                    <NuxtLink to="/work/">수행 실적</NuxtLink>
                </div>
                <div class="footer-col">
                    <h5>Contact</h5>
                    <a :href="fbCompany.telHref" @click="trackContactChannel('tel')">{{ fbCompany.tel }}</a>
                    <a :href="`mailto:${fbCompany.email}`" @click="trackContactChannel('email')">{{ fbCompany.email }}</a>
                    <p>
                        {{ fbCompany.address.region }} {{ fbCompany.address.locality }} {{ fbCompany.address.road }}
                        <br />
                        {{ fbCompany.address.building }}
                    </p>
                </div>
            </div>
            <div class="footer-bottom">
                <p>
                    {{ fbCompany.legalName }} · 대표이사 {{ fbCompany.ceo }} &nbsp;|&nbsp; 사업자등록번호 {{ fbCompany.bizNo }}
                    <br />
                    ({{ fbCompany.address.postalCode }}) {{ fbCompany.address.region }} {{ fbCompany.address.locality }} {{ fbCompany.address.street }}
                </p>
                <p>© {{ year }} FOURBERRY. All rights reserved.</p>
            </div>
        </div>
    </footer>
</template>

<script setup lang="ts">
import { fbCompany } from '~/data/company'
import { fbSolutions } from '~/data/solutions'
import { linkberryTool, linkberryPath } from '~/data/linkberry'

const year = new Date().getFullYear()
const { trackEntry } = useAiWorkflowTracking()

// 문의 섹션(FbContact.vue)과 같은 이벤트를 쓰되 link_location 으로 위치를 구분합니다.
const trackContactChannel = (channel: 'tel' | 'email' | 'instagram') => {
    useTrackEvent('contact_channel_click', { channel, link_location: 'footer' })
}
</script>

<style scoped>
.footer-social {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    margin-top: 10px;
    font-size: 14px;
}

.footer-tools-heading {
    margin-top: 24px;
}
</style>
