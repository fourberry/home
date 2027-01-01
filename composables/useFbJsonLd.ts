import { SITE_NAME, SITE_URL, fbCompany, withSlash } from '~/data/company'
import type { FbFaqItem } from '~/data/faq'
import type { FbSolution } from '~/data/solutions'

type JsonLdNode = Record<string, unknown>

/** 구조화 데이터에 넣는 절대 주소. 실제로 200 을 주는 형태(끝에 슬래시)로 통일합니다. */
const abs = (path: string) => SITE_URL + withSlash(path)

/**
 * JSON-LD(검색엔진이 읽는 기계용 요약 데이터. 사람 눈에는 보이지 않습니다)를
 * <head> 에 <script type="application/ld+json"> 로 심습니다.
 *
 * 한 페이지에 여러 번 호출해도 됩니다 (Organization + BreadcrumbList 처럼).
 * key 를 주지 않으므로 unhead 가 합치지 않고 각각 출력합니다.
 */
export const useFbJsonLd = (nodes: JsonLdNode | JsonLdNode[]) => {
    const list = Array.isArray(nodes) ? nodes : [nodes]
    useHead({
        script: list.map(node => ({
            type: 'application/ld+json',
            // '<' 를 이스케이프해 본문에 </script> 가 섞여도 태그가 조기 종료되지 않게 합니다.
            innerHTML: JSON.stringify(node).replace(/</g, '\\u003C'),
        })),
    })
}

/** 회사 정보. 모든 페이지 공통(layouts/default.vue)에 심습니다. */
export const orgJsonLd = (): JsonLdNode => ({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    alternateName: fbCompany.brandName,
    url: abs('/'),
    logo: `${SITE_URL}/images/logo.png`,
    image: `${SITE_URL}/og/cover.jpg`,
    // 같은 회사가 운영하는 공식 외부 계정. 푸터에 실제로 보이는 링크만 넣습니다.
    sameAs: [fbCompany.instagramUrl],
    email: fbCompany.email,
    telephone: fbCompany.tel,
    foundingDate: fbCompany.foundingDate,
    // 대표자 정보만으로 창업자(founder)를 단정하지 않습니다.
    address: {
        '@type': 'PostalAddress',
        addressCountry: 'KR',
        addressRegion: fbCompany.address.region,
        addressLocality: fbCompany.address.locality,
        streetAddress: fbCompany.address.street,
        postalCode: fbCompany.address.postalCode,
    },
    // Google 비즈니스 프로필에 등록한 주소와 위 address 를 철자까지 맞춰야
    // 두 정보가 같은 업체로 묶입니다.
    geo: {
        '@type': 'GeoCoordinates',
        latitude: fbCompany.geo.lat,
        longitude: fbCompany.geo.lng,
    },
    contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'sales',
        telephone: fbCompany.tel,
        email: fbCompany.email,
        areaServed: 'KR',
        availableLanguage: ['Korean'],
    },
})

/** 사이트 자체. 홈에만 심습니다. */
export const webSiteJsonLd = (): JsonLdNode => ({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: abs('/'),
    inLanguage: 'ko-KR',
    publisher: { '@id': `${SITE_URL}/#organization` },
})

/**
 * 자주 묻는 질문.
 *
 * Google의 FAQ 리치 결과는 2026-05-07부터 검색 결과에 표시되지 않습니다.
 * 출처: https://developers.google.com/search/updates (2026년 5월 8일 공지)
 * 이 데이터는 화면의 문답을 기계가 읽을 수 있도록 표현하며, AI 인용을 보장하지 않습니다.
 * 반드시 사용자가 페이지에서 읽을 수 있는 질문·답변과 같아야 합니다.
 */
export const faqJsonLd = (items: FbFaqItem[]): JsonLdNode => ({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(item => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
})

/** 빵부스러기 경로(홈 > 솔루션 > COCONUT). items 의 path 는 슬래시로 시작 */
export const breadcrumbJsonLd = (items: { name: string; path: string }[]): JsonLdNode => ({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: item.name,
        item: abs(item.path),
    })),
})

/** 자체 솔루션(소프트웨어 제품) */
export const solutionJsonLd = (s: FbSolution, pagePath = `/solutions/${s.slug}`): JsonLdNode => ({
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: s.name,
    alternateName: s.ko,
    applicationCategory: s.category,
    // 웹 서비스·데스크톱 관리 앱의 지원 OS를 하나의 값으로 추정하지 않습니다.
    description: s.seoDescription,
    url: abs(pagePath),
    image: SITE_URL + s.image,
    featureList: s.feats.map(f => `${f.t}: ${f.d}`),
    provider: { '@id': `${SITE_URL}/#organization` },
    inLanguage: 'ko-KR',
})

/** 제공 서비스(SI 구축 · SM 운영 등) */
export const serviceJsonLd = (opts: { name: string; description: string; path: string; serviceType: string }): JsonLdNode => ({
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: opts.name,
    description: opts.description,
    serviceType: opts.serviceType,
    url: abs(opts.path),
    areaServed: { '@type': 'Country', name: '대한민국' },
    provider: { '@id': `${SITE_URL}/#organization` },
})
