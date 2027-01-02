# 홈 인트로 로고 그래픽의 구슬 배치를 만듭니다. 로고(logo-mark.png)가 바뀌었을 때만 다시 실행하세요.
#
#   python scripts/build-hero-mark.py      (Pillow 필요)
#
# 결과물
#   data/hero-mark.json              움직이는 그래픽(components/fb/FbHeroMark.vue)이 쓰는 좌표
#   public/images/fb/hero-mark.svg   JS 실패·동작 줄이기 설정에서 대신 보이는 정지 그림
import heapq
import json
import math
import random
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
random.seed(20)  # 실행할 때마다 같은 배치가 나오도록 고정

NAVY, SKY = 1, 2
SCALE = 4
SIZES = ((4.2, 4000), (3.4, 9000), (2.7, 16000), (2.1, 26000), (1.6, 40000), (1.15, 50000))  # (반지름, 시도 횟수)

logo = Image.open(ROOT / 'public/images/logo-mark.png').convert('RGBA')
W, H = logo.size
pixels = logo.resize((W * SCALE, H * SCALE), Image.LANCZOS).load()
RING = [(math.cos(i * math.pi / 12), math.sin(i * math.pi / 12)) for i in range(24)]


def kind(x, y):
    """로고 바깥이면 0, 남색 영역이면 NAVY, 하늘색 영역이면 SKY"""
    px, py = int(x * SCALE), int(y * SCALE)
    if not (0 <= px < W * SCALE and 0 <= py < H * SCALE):
        return 0
    _, g, _, a = pixels[px, py]
    if a < 128:
        return 0
    return SKY if g > 96 else NAVY


def edge_distance(x, y, k, limit=14):
    r = 0.5
    while r < limit:
        if any(kind(x + c * r, y + s * r) != k for c, s in RING):
            return r
        r += 0.25
    return limit


# 1) 큰 구슬부터 작은 구슬 순으로 로고 안을 채웁니다.
beads = []  # x, y, 반지름, 종류, 가장자리까지 거리
for radius, tries in SIZES:
    for _ in range(tries):
        x, y = random.uniform(0, W), random.uniform(0, H)
        k = kind(x, y)
        if not k or any((x - b[0]) ** 2 + (y - b[1]) ** 2 < (radius + b[2] + 0.12) ** 2 for b in beads):
            continue
        e = edge_distance(x, y, k)
        if e >= radius * 0.86:
            beads.append((x, y, radius, k, e))

n = len(beads)
near = [[] for _ in beads]
links = []


def dist(i, j):
    return math.hypot(beads[i][0] - beads[j][0], beads[i][1] - beads[j][1])


def gap(i, j):
    return dist(i, j) - beads[i][2] - beads[j][2]


def link(i, j):
    if j not in near[i]:
        near[i].append(j)
        near[j].append(i)
        links.append((i, j))


# 2) 가까운 구슬끼리 잇고, 떨어져 있는 하늘색·남색 영역 사이에는 다리를 놓습니다.
for i in range(n):
    for j in range(i + 1, n):
        if beads[i][3] == beads[j][3] and gap(i, j) < 1.25:
            link(i, j)

used = set()
for g, i, j in sorted((gap(i, j), i, j) for i in range(n) for j in range(n) if beads[i][3] == SKY and beads[j][3] == NAVY):
    if g > 7 or len(used) > 11:
        break
    if i not in used and j not in used:
        used |= {i, j}
        link(i, j)


# 3) 하늘색 중심에서 각 구슬까지의 경로 — 빛이 퍼지는 순서입니다.
def spread():
    sky = [i for i in range(n) if beads[i][3] == SKY]
    cx = sum(beads[i][0] for i in sky) / len(sky)
    cy = sum(beads[i][1] for i in sky) / len(sky)
    start = min(sky, key=lambda i: math.hypot(beads[i][0] - cx, beads[i][1] - cy))
    depth, parent = [math.inf] * n, [-1] * n
    depth[start] = 0
    queue = [(0, start)]
    while queue:
        d, u = heapq.heappop(queue)
        if d > depth[u]:
            continue
        for v in near[u]:
            if d + dist(u, v) < depth[v]:
                depth[v], parent[v] = d + dist(u, v), u
                heapq.heappush(queue, (depth[v], v))
    return depth, parent


while True:
    depth, parent = spread()
    lost = [i for i in range(n) if math.isinf(depth[i])]
    if not lost:
        break
    _, i, j = min((dist(i, j), i, j) for i in lost for j in range(n) if not math.isinf(depth[j]))
    link(i, j)

rows = []
for i, (x, y, r, k, e) in enumerate(beads):
    bulge = math.sqrt(max(0, 14**2 - (14 - min(e, 14)) ** 2)) * (0.9 if k == NAVY else 0.945)
    rows.append([round(x - W / 2, 2), round(y - H / 2, 2), round(bulge, 2), r, k, round(depth[i], 1), parent[i]])

(ROOT / 'data/hero-mark.json').write_text(json.dumps({'beads': rows, 'links': links}, separators=(',', ':')) + '\n', encoding='utf-8')

lines = ''.join(f'M{rows[i][0]} {rows[i][1]}L{rows[j][0]} {rows[j][1]}' for i, j in links)
circles = ''.join(f'<circle cx="{x}" cy="{y}" r="{round(r * 0.9, 2)}" fill="url(#{"n" if k == NAVY else "s"})"/>' for x, y, z, r, k, *_ in sorted(rows, key=lambda b: b[2]))


def gradient(name, light, base, shade):
    return f'<radialGradient id="{name}" cx=".45" cy=".44" r=".58" fx=".34" fy=".28"><stop stop-color="{light}"/><stop offset=".5" stop-color="{base}"/><stop offset="1" stop-color="{shade}"/></radialGradient>'


# viewBox 는 FbHeroMark.vue 의 배율 기준(76 x 114)과 같아야 두 그림의 크기가 맞습니다.
svg = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-38 -57 76 114" width="760" height="1140"><defs>'
    + gradient('n', '#3f80ee', '#1450c0', '#06286e')
    + gradient('s', '#8fdcff', '#1f9fe8', '#0062ad')
    + f'</defs><path d="{lines}" stroke="#4d86c6" stroke-opacity=".5" stroke-width=".3" stroke-linecap="round"/>{circles}</svg>\n'
)
(ROOT / 'public/images/fb/hero-mark.svg').write_text(svg, encoding='utf-8')
print(f'구슬 {n}개, 연결선 {len(links)}개')
