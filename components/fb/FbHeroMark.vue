<template>
    <div ref="box" class="hero-visual" :class="{ live }">
        <!-- JS 가 실패하거나 '동작 줄이기'를 켠 방문자에게는 이 정지 그림이 그대로 보입니다. -->
        <img ref="still" draggable="false" src="/images/fb/hero-mark.svg" width="760" height="1140" alt="작은 구슬이 연결되어 포베리 로고를 이루는 그래픽" />
        <canvas ref="canvas" aria-hidden="true"></canvas>
    </div>
</template>

<script setup lang="ts">
// 구슬 좌표는 로고에서 계산한 값입니다. 로고가 바뀌면 scripts/build-hero-mark.py 로 다시 만드세요.
import mark from '~/data/hero-mark.json'

const box = ref<HTMLElement>()
const still = ref<HTMLImageElement>()
const canvas = ref<HTMLCanvasElement>()
const live = ref(false)

const GATHER_END = 2.6 // 흩어진 구슬이 로고로 다 모이는 시각(초)
const WAVE_EVERY = 6.2 // 빛이 퍼지는 주기(초)
const WAVE_SPEED = 34
const PUSH_RADIUS = 105 // 마우스에 밀려나는 거리(px)
const TURN_PER_PX = 0.009 // 1px 끌 때 도는 각도(라디안)
const MAX_PITCH = 1.1 // 위아래로는 뒤집히지 않을 만큼만 기울입니다
const RETURN_AFTER = 2 // 손을 뗀 뒤 정면으로 돌아가기 시작하는 시간(초)
const SHADES = 10 // 뒤쪽 구슬을 어둡게 하는 단계 수
const DEPTH = 22 // 중심에서 가장 먼 앞뒤 거리
const NAVY = 1

let cleanup = () => {}

const circleSprite = (paint: (c: CanvasRenderingContext2D) => void) => {
    const el = document.createElement('canvas')
    el.width = el.height = 128
    paint(el.getContext('2d')!)
    return el
}

const beadSprite = (light: string, base: string, shade: string) =>
    circleSprite(c => {
        const g = c.createRadialGradient(44, 36, 0, 58, 56, 74)
        g.addColorStop(0, light)
        g.addColorStop(0.5, base)
        g.addColorStop(1, shade)
        c.fillStyle = g
        c.beginPath()
        c.arc(64, 64, 63, 0, Math.PI * 2)
        c.fill()
    })

const glowSprite = () =>
    circleSprite(c => {
        const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
        g.addColorStop(0, 'rgba(130,205,255,.9)')
        g.addColorStop(0.25, 'rgba(130,205,255,.35)')
        g.addColorStop(1, 'rgba(130,205,255,0)')
        c.fillStyle = g
        c.fillRect(0, 0, 128, 128)
    })

// 뒤로 갈수록 배경색에 가까워지는 구슬 그림을 단계별로 미리 만들어 둡니다.
const shadeSprites = (sprite: HTMLCanvasElement) =>
    Array.from({ length: SHADES }, (_, i) =>
        circleSprite(c => {
            c.drawImage(sprite, 0, 0)
            c.globalCompositeOperation = 'source-atop'
            c.fillStyle = `rgba(9,34,64,${(i / (SHADES - 1)) * 0.78})`
            c.fillRect(0, 0, 128, 128)
        })
    )

// 매번 같은 모양으로 흩어졌다 모이도록 고정 난수를 씁니다.
const seededRandom = () => {
    let seed = 7
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

const createBeads = () => {
    const rnd = seededRandom()
    return (mark.beads as number[][]).map(([x = 0, y = 0, z = 0, r = 0, kind = NAVY, depth = 0, parent = -1]) => ({
        x,
        y,
        z,
        r,
        kind,
        depth,
        parent,
        // 흩어져 있을 때의 위치(0~1)와 떠다니는 박자
        fromX: rnd(),
        fromY: rnd(),
        phase: rnd() * Math.PI * 2,
        // 마우스에 밀린 거리와 속도
        ox: 0,
        oy: 0,
        vx: 0,
        vy: 0,
        // 매 프레임 계산하는 화면 위치·크기·밝기
        sx: 0,
        sy: 0,
        sz: 0,
        sr: 0,
        hot: 0,
    }))
}

onMounted(() => {
    const hero = box.value?.closest<HTMLElement>('.hero')
    const ctx = canvas.value?.getContext('2d')
    if (!hero || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const el = canvas.value!
    const beads = createBeads()
    const links = (mark.links as number[][]).map(([a = 0, b = 0]) => [beads[a]!, beads[b]!] as const)
    const byDepth = [...beads]
    const maxDepth = Math.max(...beads.map(b => b.depth))
    const navy = shadeSprites(beadSprite('#3f80ee', '#1450c0', '#06286e'))
    const sky = shadeSprites(beadSprite('#8fdcff', '#1f9fe8', '#0062ad'))
    const glow = glowSprite()

    let width = 0
    let height = 0
    let scale = 1
    let centerX = 0
    let centerY = 0
    let dpr = 1
    let narrow = false
    const resize = () => {
        const h = hero.getBoundingClientRect()
        const b = box.value!.getBoundingClientRect()
        dpr = Math.min(window.devicePixelRatio || 1, 2)
        width = h.width
        height = h.height
        narrow = window.innerWidth <= 920
        el.width = Math.round(width * dpr)
        el.height = Math.round(height * dpr)
        scale = Math.min(b.width / 76, b.height / 114)
        centerX = b.left - h.left + b.width / 2
        centerY = b.top - h.top + b.height / 2
    }

    const mouse = { x: -999, y: -999, tiltX: 0, tiltY: 0 }
    let tiltX = 0
    let tiltY = 0

    // 끌어서 돌린 각도. 놓으면 조금 더 돌다가 멈추고, 잠시 뒤 로고가 바로 보이는 정면으로 돌아갑니다.
    const turn = { yaw: 0, pitch: 0, speedYaw: 0, speedPitch: 0, pointer: -1, x: 0, y: 0, releasedAt: 0 }
    const isDragging = () => turn.pointer >= 0
    const rotateBy = (yaw: number, pitch: number) => {
        turn.yaw += yaw
        turn.pitch = Math.min(MAX_PITCH, Math.max(-MAX_PITCH, turn.pitch + pitch))
    }
    const settle = () => {
        if (isDragging()) {
            // 누른 채 멈춰 있으면 놓았을 때 튀지 않도록 속도를 줄여 둡니다.
            turn.speedYaw *= 0.8
            turn.speedPitch *= 0.8
            return
        }
        rotateBy(turn.speedYaw, turn.speedPitch)
        turn.speedYaw *= 0.95
        turn.speedPitch *= 0.95
        if (performance.now() - turn.releasedAt < RETURN_AFTER * 1000) return
        const front = Math.round(turn.yaw / (Math.PI * 2)) * Math.PI * 2
        turn.yaw += (front - turn.yaw) * 0.035
        turn.pitch -= turn.pitch * 0.035
    }

    const place = (t: number, wave: number) => {
        tiltX += (mouse.tiltX - tiltX) * 0.06
        tiltY += (mouse.tiltY - tiltY) * 0.06
        settle()
        const yaw = turn.yaw + tiltY + Math.sin(t * 0.42) * 0.2
        const pitch = turn.pitch + tiltX + Math.sin(t * 0.31) * 0.07
        const [cosY, sinY, cosP, sinP] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)]

        for (const b of beads) {
            const progress = Math.min(1, Math.max(0, (t - 0.15 - (b.depth / maxDepth) * 0.9) / 1.5))
            const gathered = 1 - Math.pow(1 - progress, 4)
            const y = b.y + Math.sin(t * 1.1 + b.phase) * 0.28
            const z = b.z * cosY - b.x * sinY
            b.sz = y * sinP + z * cosP
            const perspective = 260 / (260 - b.sz)
            const toX = centerX + (b.x * cosY + b.z * sinY) * scale * perspective
            const toY = centerY + (y * cosP - z * sinP) * scale * perspective
            // 넓은 화면에서는 본문을 가리지 않도록 오른쪽 절반에서만 흩어집니다.
            const fromX = narrow ? b.fromX * width : width * (0.5 + b.fromX * 0.55)
            const fromY = narrow ? centerY + (b.fromY - 0.5) * height * 0.5 : b.fromY * height
            const x1 = fromX + (toX - fromX) * gathered
            const y1 = fromY + (toY - fromY) * gathered

            const dx = x1 + b.ox - mouse.x
            const dy = y1 + b.oy - mouse.y
            const d = Math.hypot(dx, dy) || 1
            if (d < PUSH_RADIUS && !isDragging()) {
                const force = (1 - d / PUSH_RADIUS) * 2.6
                b.vx += (dx / d) * force
                b.vy += (dy / d) * force
            }
            b.vx = (b.vx - b.ox * 0.045) * 0.86
            b.vy = (b.vy - b.oy * 0.045) * 0.86
            b.ox += b.vx
            b.oy += b.vy

            b.sx = x1 + b.ox
            b.sy = y1 + b.oy
            b.sr = b.r * scale * perspective * 0.9 * (0.45 + 0.55 * gathered)
            b.hot = Math.max(0, 1 - Math.abs(wave - b.depth) / 9)
        }
    }

    const stamp = (sprite: HTMLCanvasElement, x: number, y: number, r: number) => ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2)

    const draw = (t: number) => {
        const wave = t > GATHER_END ? ((t - GATHER_END) % WAVE_EVERY) * WAVE_SPEED : -99
        const fadeIn = Math.min(1, t / 0.5)
        place(t, wave)

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.clearRect(0, 0, width, height)

        byDepth.sort((a, b) => a.sz - b.sz)
        drawHalf(false, fadeIn)
        drawHalf(true, fadeIn)

        // 연결선을 따라 이동하는 빛 (뒷면을 지나는 빛은 가려집니다)
        ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha = 1
        for (const b of beads) {
            const from = beads[b.parent]
            if (!from || b.sz < 0) continue
            const along = (wave - from.depth) / (b.depth - from.depth)
            if (along >= 0 && along <= 1) stamp(glow, from.sx + (b.sx - from.sx) * along, from.sy + (b.sy - from.sy) * along, scale * 1.9)
        }
        ctx.globalCompositeOperation = 'source-over'
    }

    // 뒤쪽 절반(선 → 구슬)을 먼저 그리고 앞쪽 절반을 덮어 그려야 앞뒤가 맞게 보입니다.
    const drawHalf = (isFront: boolean, fadeIn: number) => {
        ctx.lineCap = 'round'
        for (const [a, b] of links) {
            if (a.sz + b.sz >= 0 !== isFront) continue
            const closeness = 1 - Math.hypot(a.sx - b.sx, a.sy - b.sy) / (scale * 34)
            if (closeness <= 0) continue
            const hot = Math.max(a.hot, b.hot)
            ctx.globalAlpha = fadeIn * closeness * (0.55 + 0.45 * hot) * (isFront ? 1 : 0.4)
            ctx.strokeStyle = hot > 0.15 ? '#bfe6ff' : '#4d86c6'
            ctx.lineWidth = Math.max(1, scale * (0.3 + 0.25 * hot))
            ctx.beginPath()
            ctx.moveTo(a.sx, a.sy)
            ctx.lineTo(b.sx, b.sy)
            ctx.stroke()
        }

        for (const b of byDepth) {
            if (b.sz >= 0 !== isFront) continue
            const shade = isFront ? 0 : Math.min(SHADES - 1, Math.round((-b.sz / DEPTH) * (SHADES - 1)))
            ctx.globalAlpha = fadeIn
            stamp((b.kind === NAVY ? navy : sky)[shade]!, b.sx, b.sy, b.sr)
            if (b.hot <= 0) continue
            ctx.globalCompositeOperation = 'lighter'
            ctx.globalAlpha = b.hot * (isFront ? 0.75 : 0.25)
            stamp(glow, b.sx, b.sy, b.sr * 1.9)
            ctx.globalCompositeOperation = 'source-over'
        }
    }

    // 접속이 느려 정지 그림이 이미 보였다면, 다시 흩뜨리지 않고 완성된 상태에서 이어 갑니다.
    const alreadyShown = Number(getComputedStyle(still.value!).opacity) > 0.05
    const startedAt = performance.now() - (alreadyShown ? GATHER_END * 1000 : 0)
    let frame = 0
    const loop = () => {
        draw((performance.now() - startedAt) / 1000)
        frame = requestAnimationFrame(loop)
    }
    const play = () => {
        cancelAnimationFrame(frame)
        loop()
    }

    const onMove = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse' || isDragging()) return
        const r = hero.getBoundingClientRect()
        mouse.x = e.clientX - r.left
        mouse.y = e.clientY - r.top
        mouse.tiltY = ((mouse.x - centerX) / width) * 0.9
        mouse.tiltX = (-(mouse.y - centerY) / height) * 0.5
    }
    const onLeave = () => Object.assign(mouse, { x: -999, y: -999, tiltX: 0, tiltY: 0 })

    // 그래픽 위에서 누른 채 끌면 회전합니다. 터치도 같은 이벤트로 들어오며, 세로로 밀면 페이지가 스크롤됩니다
    // (fb-design.css 의 touch-action: pan-y).
    const grip = box.value!
    const onDown = (e: PointerEvent) => {
        if (isDragging() || !e.isPrimary || e.button !== 0) return
        Object.assign(turn, { pointer: e.pointerId, x: e.clientX, y: e.clientY, speedYaw: 0, speedPitch: 0 })
        grip.setPointerCapture(e.pointerId)
        onLeave()
    }
    const onDrag = (e: PointerEvent) => {
        if (e.pointerId !== turn.pointer) return
        turn.speedYaw = (e.clientX - turn.x) * TURN_PER_PX
        turn.speedPitch = -(e.clientY - turn.y) * TURN_PER_PX
        rotateBy(turn.speedYaw, turn.speedPitch)
        turn.x = e.clientX
        turn.y = e.clientY
    }
    const onRelease = (e: PointerEvent) => {
        if (e.pointerId !== turn.pointer) return
        turn.pointer = -1
        turn.releasedAt = performance.now()
    }

    resize()
    const sizeObserver = new ResizeObserver(resize)
    sizeObserver.observe(hero)
    // 화면 밖에서는 그리지 않습니다.
    const viewObserver = new IntersectionObserver(([entry]) => (entry?.isIntersecting ? play() : cancelAnimationFrame(frame)))
    viewObserver.observe(hero)
    hero.addEventListener('pointermove', onMove)
    hero.addEventListener('pointerleave', onLeave)
    grip.addEventListener('pointerdown', onDown)
    grip.addEventListener('pointermove', onDrag)
    grip.addEventListener('lostpointercapture', onRelease)
    play()
    live.value = true

    cleanup = () => {
        cancelAnimationFrame(frame)
        sizeObserver.disconnect()
        viewObserver.disconnect()
        hero.removeEventListener('pointermove', onMove)
        hero.removeEventListener('pointerleave', onLeave)
        grip.removeEventListener('pointerdown', onDown)
        grip.removeEventListener('pointermove', onDrag)
        grip.removeEventListener('lostpointercapture', onRelease)
    }
})

onBeforeUnmount(() => cleanup())
</script>
