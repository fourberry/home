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


def edge_distance(x, y, k, limit=30):
    r = 0.5
    while r < limit:
        if any(kind(x + c * r, y + s * r) != k for c, s in RING):
            return r
        r += 0.25
    return limit


# 1) 정면에서 보이는 구슬: 큰 것부터 작은 것 순으로 로고 안을 채웁니다.
front = []  # x, y, 반지름, 종류
for radius, tries in SIZES:
    for _ in range(tries):
        x, y = random.uniform(0, W), random.uniform(0, H)
        k = kind(x, y)
        if not k or any((x - b[0]) ** 2 + (y - b[1]) ** 2 < (radius + b[2] + 0.12) ** 2 for b in front):
            continue
        if edge_distance(x, y, k) >= radius * 0.86:
            front.append((x, y, radius, k))

# 2) 로고를 입체로 부풀립니다. 로고 안에 꽉 차는 원들을 공으로 보고, 그 공들의 겉면에 구슬을 올립니다.
balls = []  # x, y, 반지름, 종류
for cy in range(H):
    for cx in range(W):
        k = kind(cx, cy)
        if k:
            balls.append((cx, cy, edge_distance(cx, cy, k), k))
balls.sort(key=lambda b: -b[2])
kept = []
for b in balls:  # 더 큰 공 안에 들어가는 공은 모양에 영향이 없으므로 버립니다.
    if b[2] > 1.5 and not any(c[3] == b[3] and c[2] + 0.4 >= b[2] + math.hypot(b[0] - c[0], b[1] - c[1]) for c in kept):
        kept.append(b)
balls = kept


def height(x, y, radius, k):
    """(x, y) 에서 겉면까지의 높이. 구슬이 겉면 밖으로 나가지 않도록 반지름만큼 안쪽으로 잡습니다."""
    return math.sqrt(max([0] + [(b[2] - radius) ** 2 - (x - b[0]) ** 2 - (y - b[1]) ** 2 for b in balls if b[3] == k and b[2] > radius]))


def touches(x, y, z, radius):
    return any((x - b[0]) ** 2 + (y - b[1]) ** 2 + (z - b[2]) ** 2 < (radius + b[3] + 0.12) ** 2 for b in beads)


beads = []  # x, y, z, 반지름, 종류
for x, y, radius, k in front:
    beads.append((x, y, height(x, y, radius, k), radius, k))
for x, y, z, radius, k in beads[:]:  # 뒷면은 앞면을 뒤집어 씁니다. 가장자리 구슬은 하나로 충분합니다.
    if z > radius * 0.6 and not touches(x, y, -z, radius):
        beads.append((x, y, -z, radius, k))
for radius, tries in ((4.2, 4000), (3.4, 5000), (2.7, 6000), (2.1, 7000), (1.6, 7000)):  # 비어 있는 옆면
    usable = [b for b in balls if b[2] > radius + 1]
    for bx, by, size, k in random.choices(usable, weights=[b[2] ** 2 for b in usable], k=tries):
        up, turn = random.uniform(-0.8, 0.8), random.uniform(0, 2 * math.pi)
        flat = math.sqrt(1 - up * up)
        x, y, z = (bx + (size - radius) * flat * math.cos(turn), by + (size - radius) * flat * math.sin(turn), (size - radius) * up)
        if abs(z) >= height(x, y, radius, k) - 0.3 and not touches(x, y, z, radius):
            beads.append((x, y, z, radius, k))

n = len(beads)
near = [[] for _ in beads]
links = []


def dist(i, j):
    return math.dist(beads[i][:3], beads[j][:3])


def gap(i, j):
    return dist(i, j) - beads[i][3] - beads[j][3]


def link(i, j):
    if j not in near[i]:
        near[i].append(j)
        near[j].append(i)
        links.append((i, j))


# 3) 가까운 구슬끼리 잇고, 떨어져 있는 하늘색·남색 영역 사이에는 다리를 놓습니다.
for i in range(n):
    for j in range(i + 1, n):
        if beads[i][4] == beads[j][4] and gap(i, j) < 2.2:
            link(i, j)

used = set()
for g, i, j in sorted((gap(i, j), i, j) for i in range(n) for j in range(n) if beads[i][4] == SKY and beads[j][4] == NAVY):
    if g > 7 or len(used) > 11:
        break
    if i not in used and j not in used:
        used |= {i, j}
        link(i, j)


# 4) 하늘색 앞면 중심에서 각 구슬까지의 경로 — 빛이 퍼지는 순서입니다.
def spread():
    sky = [i for i in range(n) if beads[i][4] == SKY and beads[i][2] > 0]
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

rows = [[round(x - W / 2, 2), round(y - H / 2, 2), round(z, 2), r, k, round(depth[i], 1), parent[i]] for i, (x, y, z, r, k) in enumerate(beads)]

(ROOT / 'data/hero-mark.json').write_text(json.dumps({'beads': rows, 'links': links}, separators=(',', ':')) + '\n', encoding='utf-8')

# 정지 그림에는 정면에서 보이는 구슬만 넣습니다.
shown = len(front)
lines = ''.join(f'M{rows[i][0]} {rows[i][1]}L{rows[j][0]} {rows[j][1]}' for i, j in links if i < shown and j < shown)
circles = ''.join(f'<circle cx="{x}" cy="{y}" r="{round(r * 0.9, 2)}" fill="url(#{"n" if k == NAVY else "s"})"/>' for x, y, z, r, k, *_ in sorted(rows[:shown], key=lambda b: b[2]))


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
