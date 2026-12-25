"""MakeHuman base mesh: shapes, weights, a relaxed standing pose and mesh reduction."""
import heapq
import json
import os

import numpy as np

# Bones of the game skeleton. Joints are pivots; every bone rests without rotation.
BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
B = {n: i for i, n in enumerate(BONES)}
JOINT = dict(hips='spine05____head', spine='spine04____head', chest='spine02____head', neck='neck01____head', head='head____head')
for s in 'LR':
    JOINT.update({f'arm{s}': f'upperarm01.{s}____head', f'fore{s}': f'lowerarm01.{s}____head', f'hand{s}': f'wrist.{s}____head',
                  f'thigh{s}': f'upperleg01.{s}____head', f'shin{s}': f'lowerleg01.{s}____head', f'foot{s}': f'foot.{s}____head'})


def to_game_bone(n):
    side = n[-1] if n.endswith(('.L', '.R')) else ''
    k = n.split('.')[0]
    for a, b in (('upperarm', 'arm'), ('lowerarm', 'fore'), ('wrist', 'hand'), ('metacarpal', 'hand'), ('finger', 'hand'), ('upperleg', 'thigh'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'foot')):
        if k.startswith(a):
            return B[b + side]
    if k in ('root', 'pelvis', 'spine05'):
        return B['hips']
    if k in ('spine04', 'spine03'):
        return B['spine']
    if k in ('spine02', 'spine01', 'clavicle', 'breast', 'shoulder01'):
        return B['chest']
    if k in ('neck01', 'neck02', 'neck03'):
        return B['neck']
    return B['head']


def rot(axis, a):
    x, y, z = np.asarray(axis, float) / np.linalg.norm(axis)
    c, s = np.cos(a), np.sin(a)
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s], [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s], [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])


class Base:
    def __init__(self, data):
        self.dir = data
        v, vt, self.group = [], [], {}
        g = None
        for line in open(os.path.join(data, '3dobjs/base.obj')):
            t = line.split()
            if not t:
                continue
            if t[0] == 'v':
                v.append([float(q) for q in t[1:4]])
            elif t[0] == 'vt':
                vt.append([float(q) for q in t[1:3]])
            elif t[0] == 'g':
                g = t[1]
            elif t[0] == 'f':
                self.group.setdefault(g, []).append([[int(q) - 1 for q in p.split('/')[:2]] for p in t[1:]])
        self.v, self.vt = np.array(v), np.array(vt)
        sk = json.load(open(os.path.join(data, 'rigs/default.mhskel')))
        self.joints, self.parent = sk['joints'], {n: b['parent'] for n, b in sk['bones'].items()}
        self.fine = list(sk['bones'])
        w = json.load(open(os.path.join(data, 'rigs/default_weights.mhw')))['weights']
        self.w = np.zeros((len(v), len(self.fine)))
        for n, l in w.items():
            for i, k in l:
                self.w[i, self.fine.index(n)] += k
        s = self.w.sum(1, keepdims=True)
        self.w = np.where(s > 0, self.w / np.maximum(s, 1e-9), 0)
        self.w[s[:, 0] == 0, self.fine.index('root')] = 1
        self.game = np.zeros((len(self.fine), len(BONES)))
        for i, n in enumerate(self.fine):
            self.game[i, to_game_bone(n)] = 1
        self.cache = {}

    def target(self, path):
        if path not in self.cache:
            i, d = [], []
            for line in open(os.path.join(self.dir, 'targets', path + '.target')):
                if line[0] in '#"' or not line.strip():
                    continue
                t = line.split()
                i.append(int(t[0]))
                d.append([float(q) for q in t[1:4]])
            self.cache[path] = (np.array(i, int), np.array(d).reshape(-1, 3))
        return self.cache[path]

    def add(self, v, path, k):
        if abs(k) > 1e-4:
            i, d = self.target(path)
            v[i] += d * k

    def shape(self, male, age, muscle=0.5, weight=0.5, height=0.5, ideal=0.5, face=None):
        """Same sliders as in MakeHuman: age 0.1875 child, 0.5 young, 1 old; the rest 0..1. Returns decimetres."""
        v = self.v.copy()
        old = max(0, age * 2 - 1)
        child = max(0, 1 - (age - 0.1875) / 0.3125) if age < 0.5 else 0
        ages = dict(old=old, child=child, young=1 - old - child)
        two = lambda k, lo, mid, hi: {lo: max(0, 1 - 2 * k), hi: max(0, 2 * k - 1), mid: 1 - abs(2 * k - 1)}
        mus, wei = two(muscle, 'minmuscle', 'averagemuscle', 'maxmuscle'), two(weight, 'minweight', 'averageweight', 'maxweight')
        for g, kg in (('male', male), ('female', 1 - male)):
            for a, ka in ages.items():
                self.add(v, f'macrodetails/caucasian-{g}-{a}', kg * ka)
                for m, km in mus.items():
                    for w, kw in wei.items():
                        k = kg * ka * km * kw
                        if k < 1e-4:
                            continue
                        self.add(v, f'macrodetails/universal-{g}-{a}-{m}-{w}', k)
                        self.add(v, f"macrodetails/height/{g}-{a}-{m}-{w}-{'max' if height > 0.5 else 'min'}height", k * abs(height * 2 - 1))
                        self.add(v, f"macrodetails/proportions/{g}-{a}-{m}-{w}-{'ideal' if ideal > 0.5 else 'uncommon'}proportions", k * abs(ideal * 2 - 1))
        for n, k in (face or {}).items():
            folder, name = n.split('/')
            for q in ([f'{folder}/l-{name}', f'{folder}/r-{name}'] if folder in ('eyes', 'ears', 'cheek') else [n]):
                self.add(v, q, k)
        return v

    def joint(self, v, name):
        return v[self.joints[name]].mean(0)

    def relax(self, v, arm=0.0, curl=1.0):
        """Bone matrices that lower the arms, curl the fingers a little and bring the feet together."""
        J = lambda n: self.joint(v, n)
        unit = lambda q: q / np.linalg.norm(q)
        R = {}

        def carry(p, q):
            """Smallest rotation that takes direction p to q."""
            p, q = unit(p), unit(q)
            x = np.cross(p, q)
            return np.eye(3) if np.linalg.norm(x) < 1e-6 else rot(x, np.arctan2(np.linalg.norm(x), p @ q))
        for s, k in (('L', 1), ('R', -1)):
            a, b = J(f'upperarm01.{s}____head'), J(f'lowerarm01.{s}____head')
            d = b - a
            now = np.arctan2(abs(d[0]), -d[1])
            turn = -k * (now - arm)
            R[f'clavicle.{s}'] = rot([0, 0, 1], turn * 0.06)
            R[f'shoulder01.{s}'] = rot([0, 0, 1], turn * 0.14)
            R[f'upperarm01.{s}'] = rot([0, 0, 1], turn * 0.8)
            # The forearm hangs almost straight and turns until the palm faces the thigh.
            up = rot([0, 0, 1], turn)
            wr = J(f'wrist.{s}____head')
            fore, hand = wr - b, J(f'finger3-1.{s}____head') - wr
            want = np.array([k * np.sin(arm * 0.45), -1, 0.2])
            R1 = carry(fore, up.T @ want)
            R3 = carry(hand, unit(fore))
            palm = unit(np.cross(J(f'finger5-1.{s}____head') - wr, J(f'finger2-1.{s}____head') - wr)) * k
            ax, face = up @ R1 @ unit(fore), up @ R1 @ R3 @ palm
            goal = np.array([-k, 0, -0.3])
            flat = lambda q: unit(q - ax * (q @ ax))
            tw = np.arctan2(np.cross(flat(face), flat(goal)) @ ax, flat(face) @ flat(goal))
            R[f'lowerarm01.{s}'] = R1 @ rot(fore, tw * 0.3)
            R[f'lowerarm02.{s}'] = rot(fore, tw * 0.45)
            R[f'wrist.{s}'] = rot(fore, tw * 0.25) @ R3
            wr, kn = J(f'wrist.{s}____head'), J(f'finger3-1.{s}____head')
            palm = np.cross(J(f'finger5-1.{s}____head') - wr, J(f'finger2-1.{s}____head') - wr) * k
            palm /= np.linalg.norm(palm)
            for f, amount in (('2', (4, 14, 8)), ('3', (8, 18, 10)), ('4', (12, 22, 12)), ('5', (15, 24, 12))):
                # Bring the spread fingers together, then bend them.
                mid = J(f'finger3-2.{s}____head') - J(f'finger3-1.{s}____head')
                own = J(f'finger{f}-2.{s}____head') - J(f'finger{f}-1.{s}____head')
                flat2 = lambda q: q - palm * (q @ palm)
                shut = carry(flat2(own), flat2(own) / np.linalg.norm(own) * .15 + flat2(mid) / np.linalg.norm(mid) * .85)
                for i, g in enumerate(amount, 1):
                    n = f'finger{f}-{i}.{s}'
                    dirn = J(n + '____tail') - J(n + '____head')
                    bend = rot(np.cross(dirn, palm), np.radians(g) * curl)
                    R[n] = shut @ bend if i == 1 else bend
            for i, g in enumerate((6, 16, 18), 1):
                n = f'finger1-{i}.{s}'
                dirn = J(n + '____tail') - J(n + '____head')
                to = (kn + wr) / 2 + palm * 0.25 - J(n + '____head')
                R[n] = rot(np.cross(dirn, to), np.radians(g) * curl)
            th, kn2 = J(f'upperleg01.{s}____head'), J(f'foot.{s}____head')
            lean = np.arctan2(k * (kn2 - th)[0], -(kn2 - th)[1])
            ln = np.linalg.norm(kn2 - th)
            to = (0.88 - k * th[0]) / ln
            R[f'upperleg01.{s}'] = rot([0, 0, 1], -k * (lean - to))
            R[f'foot.{s}'] = rot([0, 0, 1], k * (lean - to))
        M = {}

        def mat(n):
            if n in M:
                return M[n]
            p = mat(self.parent[n]) if self.parent[n] else np.eye(4)
            m = np.eye(4)
            if n in R:
                h = J(n + '____head')
                m[:3, :3] = R[n]
                m[:3, 3] = h - R[n] @ h
            M[n] = p @ m
            return M[n]
        return np.array([mat(n) for n in self.fine])

    @staticmethod
    def skin(v, w, mats):
        m = np.einsum('vb,bij->vij', w, mats)
        return np.einsum('vij,vj->vi', m[:, :3, :3], v) + m[:, :3, 3]


def triangles(faces):
    """Quads to triangles; corners are (vertex, uv) pairs."""
    out = []
    for f in faces:
        out.append((f[0], f[1], f[2]))
        if len(f) == 4:
            out.append((f[0], f[2], f[3]))
    return np.array(out)


def weld(tri, v, vt):
    """Unique (vertex, uv) corners. Returns index, source vertex of each corner, uv."""
    key = tri.reshape(-1, 2)
    u, inv = np.unique(key, axis=0, return_inverse=True)
    return inv.reshape(-1, 3), u[:, 0], vt[u[:, 1]]


def normals(v, idx, src=None):
    """Smooth normals; src joins corners that share a position."""
    s = src if src is not None else np.arange(len(v))
    n = np.zeros((s.max() + 1, 3))
    a, b, c = v[idx[:, 0]], v[idx[:, 1]], v[idx[:, 2]]
    f = np.cross(b - a, c - a)
    for k in range(3):
        np.add.at(n, s[idx[:, k]], f)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return n[s]


def reduce_mesh(v, idx, src, target, weight=None, lock=None):
    """Quadric half-edge collapse: the result uses a subset of the original corners, so one index fits every shape.

    Corners split by a UV seam and open borders slide only along themselves.
    """
    n = len(v)
    weight = np.ones(n) if weight is None else weight
    faces = [list(map(int, t)) for t in idx]
    alive = [True] * len(faces)
    vf = [set() for _ in range(n)]
    for i, t in enumerate(faces):
        for c in t:
            vf[c].add(i)
    Q = np.zeros((n, 4, 4))

    def plane(t):
        a, b, c = v[t[0]], v[t[1]], v[t[2]]
        m = np.cross(b - a, c - a)
        l = np.linalg.norm(m)
        if l < 1e-14:
            return None, 0
        m = m / l
        return np.append(m, -m @ a), l / 2
    for t in faces:
        p, area = plane(t)
        if p is not None:
            for c in t:
                Q[c] += np.outer(p, p) * area
    edge = {}
    for t in faces:
        for k in range(3):
            e = (t[k], t[(k + 1) % 3])
            key = (min(e), max(e))
            edge[key] = edge.get(key, 0) + 1
    border = np.zeros(n, bool)
    for (a, b), c in edge.items():
        if c == 1:
            border[a] = border[b] = True
            d = v[b] - v[a]
            for t in vf[a] & vf[b]:
                p, _ = plane(faces[t])
                if p is None:
                    continue
                m = np.cross(d, p[:3])
                m /= max(np.linalg.norm(m), 1e-12)
                q = np.append(m, -m @ v[a])
                Q[a] += np.outer(q, q) * (d @ d) * 8
                Q[b] += np.outer(q, q) * (d @ d) * 8
    twins = np.bincount(src)[src] > 1
    fixed = twins.copy()
    if lock is not None:
        fixed |= lock
    heap = []

    def push(a, b):
        if fixed[a] or (border[a] and (not border[b] or edge.get((min(a, b), max(a, b)), 1) != 1)):
            return
        q = np.append(v[b], 1)
        heapq.heappush(heap, ((q @ (Q[a] + Q[b]) @ q + 1e-9 * ((v[a] - v[b]) ** 2).sum()) * weight[a], a, b, stamp[a], stamp[b]))
    stamp = [0] * n
    for a, b in list(edge):
        push(a, b)
        push(b, a)
    count = len(faces)
    while count > target and heap:
        _, a, b, sa, sb = heapq.heappop(heap)
        if stamp[a] != sa or stamp[b] != sb or not vf[a]:
            continue
        shared = vf[a] & vf[b]
        if not shared:
            continue
        na = {c for t in vf[a] for c in faces[t]} - {a, b}
        nb = {c for t in vf[b] for c in faces[t]} - {a, b}
        if len(na & nb) > len(shared):
            continue
        bad = False
        for t in vf[a] - shared:
            f = faces[t]
            p0, _ = plane(f)
            p1, ar = plane([b if c == a else c for c in f])
            if p1 is None or (p0 is not None and p0[:3] @ p1[:3] < 0.25):
                bad = True
                break
        if bad:
            continue
        for t in shared:
            alive[t] = False
            count -= 1
            for c in faces[t]:
                vf[c].discard(t)
        for t in list(vf[a]):
            faces[t] = [b if c == a else c for c in faces[t]]
            vf[b].add(t)
        vf[a] = set()
        Q[b] += Q[a]
        stamp[a] += 1
        stamp[b] += 1
        for c in {c for t in vf[b] for c in faces[t]} - {b}:
            stamp[c] += 0
            push(c, b)
            push(b, c)
    return np.array([f for f, ok in zip(faces, alive) if ok])
