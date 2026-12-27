export const sites = [
  [-29, -13, "Клык Луны", "Волчья падь", "Волчья падь"],
  [29, -13, "Костолом", "Пепельный рудник", "Пепельный рудник"],
  [0, -43, "Пастырь", "Мёртвый приход", "Мёртвый приход"],
];
export const walls = [
  [-7, 6, 2.5],
  [7, 6, 2.4],
  [-8, 14, 2.1],
  [9, 14, 2.4],
  [0, 15, 1.1],
  [0, -53, 3],
  [30, -24, 3],
  [-32, -24, 2],
];
export const base = [
    "Револьвер",
    "Карабин",
    "Двустволка",
    "Сабля",
    "Секира",
    "Двуручник",
  ],
  mods = [
    "Порох",
    "Цепная молния",
    "Кровопийца",
    "Ледяное клеймо",
    "Адское эхо",
    "Затмение",
  ],
  colors = ["#ffd58a", "#6cf5ff", "#ff6479", "#80adff", "#ff8d40", "#d298ff"],
  skills = [
    "Серия из трёх попаданий",
    "Бронебойный выстрел",
    "Шквал картечи",
    "Выпад",
    "Казнь",
    "Железный натиск",
  ],
  desc = [
    "Без чар",
    "Разряд переходит на вторую цель",
    "Каждый удар лечит на 9% урона",
    "Замедляет движение цели",
    "Взрыв задевает соседние цели",
    "Каждый третий удар наносит тройной урон",
  ],
  tiers = ["Обычное", "Добротное", "Мастерское", "Реликтовое"];
const rand = Math.random,
  choose = (a) => a[Math.floor(rand() * a.length)],
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  cl = (a, l, h) => Math.max(l, Math.min(a, h)),
  unit = (x, z) => {
    let n = Math.hypot(x, z) || 1;
    return [x / n, z / n];
  },
  uid = () => Math.random().toString(36).slice(2, 11),
  home = { x: 0, z: 9 },
  pos = (o) => ({ x: o.x, z: o.z }),
  power = [21, 50, 14, 42, 91, 75];
export const town = (p) => D(home, p) < 11;
export function forge(grade = 0, k = choose([0, 1, 2, 3, 4, 5]), fixed) {
  let r = rand() + grade * 0.07,
    q = r > 0.99 ? 3 : r > 0.82 ? 2 : r > 0.48 ? 1 : 0,
    a = rand(),
    type =
      fixed ??
      (a < 0.025
        ? 5
        : a < 0.11
          ? 4
          : a < 0.23
            ? 3
            : a < 0.43
              ? 2
              : a < 0.72
                ? 1
                : 0);
  return {
    id: uid(),
    k,
    q,
    type,
    dmg: Math.round(power[k] * (1 + q * 0.19 + rand() * 0.13)),
    name:
      choose([
        "Чёрный",
        "Багровый",
        "Немой",
        "Холодный",
        "Медный",
        "Вечный",
        "Бледный",
      ]) +
      " " +
      choose([
        "Грех",
        "Звон",
        "Порох",
        "Крест",
        "Коготь",
        "Пепел",
        "Закат",
        "Шёпот",
      ]),
    rate: [0.3, 0.74, 0.78, 0.45, 0.92, 0.73][k],
    range: [9.5, 12.5, 6.7, 1.77, 1.96, 2.33][k],
  };
}
export function fresh() {
  let bag = [forge(0, 0, 1), forge(0, 3, 2), forge(0, 1, 0)];
  bag.forEach((g, i) => {
    g.name = ["Синяя искра", "Вдовий долг", "Старый Генри"][i];
    g.q = 0;
    g.dmg = power[g.k];
  });
  return {
    bag,
    gun: bag[0].id,
    xp: 0,
    lv: 1,
    ore: 6,
    gold: 80,
    heart: 0,
    skill: 0,
    deaths: 0,
    wins: [0, 0, 0],
    tonics: 1,
  };
}
export function blade(a, u) {
  let k = a.k - 3,
    tip = [1.435, 1.64, 2.01][k],
    start = [0.19, 1.04, 0.31][k],
    arc = [0.47, 0.28, 0.42][k];
  let yaw = 0.26 + a.side * arc * (u * 2 - 1);
  let thrust = a.special && k === 0 ? Math.sin(u * Math.PI) * 0.47 : 0;
  return { yaw, tip: tip + thrust, start: start + thrust, thrust };
}
export function realm() {
  let players = [],
    mobs = [],
    hazards = [],
    events = [],
    piles = [],
    rolls = [],
    market = [],
    nodes = [],
    now = 0,
    clock = 0;
  function event(t, data = {}) {
    events.push({ t, ...data });
  }
  function tell(p, text) {
    event("note", { to: p.id, text });
  }
  function monster(x, z, k, b = -1) {
    let max = b >= 0 ? [1240, 1680, 2210][b] : [152, 186, 166][k];
    let m = {
      x,
      z,
      k,
      b,
      max,
      hp: max,
      base: max,
      sx: x,
      sz: z,
      cd: 0.7,
      slow: 0,
      phase: 0,
      turn: 0,
      dead: 0,
      id: mobs.length,
      who: [],
      rot: 0,
    };
    mobs.push(m);
  }
  sites.forEach(([x, z], i) => monster(x, z, i, i));
  for (let [x, z, k] of [
    [-12, 0, 0],
    [12, 0, 1],
    [0, -6, 2],
    [-19, -7, 0],
    [20, -7, 1],
    [2, -20, 1],
    [-3, -28, 2],
    [-19, -29, 2],
    [20, -29, 0],
    [-29, 6, 0],
    [28, 8, 2],
    [-15, 18, 1],
    [20, 18, 1],
  ])
    monster(x, z, k);
  for (let [x, z] of [
    [-4, 3],
    [4, 3],
    [0, -11],
    [7, -17],
    [-16, -6],
    [17, -6],
    [-23, -20],
    [21, -17],
    [28, 4],
    [-22, 7],
    [-13, -32],
    [13, -32],
    [-7, -41],
    [7, -40],
    [-13, 14],
    [14, 14],
  ])
    nodes.push({ x, z, cd: 0 });
  function add(id, f = fresh()) {
    f.spare ??= f.bag.find((w) => w.id !== f.gun)?.id || "";
    f.parts ??= [0, 0, 0];
    f.styles ??= [];
    f.outfit ??= 0;
    f.hunts ??= 0;
    f.marks ??= [0, 0, 0];
    f.cycle ??= 0;

    let n = players.length + 1;
    while (players.some((p) => p.num === n)) n++;
    f.horse ??= {
      x: -3.3 - ((n - 1) % 4) * 1.05,
      z: 11.4 + Math.floor((n - 1) / 4) * 1.35,
      face: 1.87,
      stamina: 100,
    };
    let p = {
      horse: f.horse,
      gallop: 0,
      pace: 0,
      seat: 0,
      id,
      num: n,
      name:
        ["Рысь", "Седой", "Шрам", "Дым", "Тень", "Шулер", "Лис", "Ворон"][
          n - 1
        ] || "Стрелок " + n,
      x: 0,
      z: 9,
      hp: 100,
      max: 100,
      cd: 0,
      dash: 0,
      inv: 0,
      ult: 0,
      roll: 0,
      ride: false,
      face: 0,
      f,
      i: {},
      shots: 0,
      team: 0,
      down: 0,
      rev: 0,
      combat: 0,
      flask: 0,
      swap: 0,
      grace: 0,
      counter: 0,
      rounds: {},
      reload: {},
      bonus: 0,
    };
    p.max = 100 + f.heart * 15 + (f.lv - 1) * 4;
    p.hp = p.max;
    players.push(p);
    return p;
  }
  const find = (id) => players.find((p) => p.id === id),
    gun = (p) => p.f.bag.find((w) => w.id === p.f.gun) || p.f.bag[0];
  function remove(p) {
    players = players.filter((a) => a !== p);
    market = market.filter((l) => l.owner !== p.id);
  }
  function award(p, g) {
    p.f.bag.push(g);
    event("trophy", { to: p.id, w: g });
  }
  function loot(m) {
    let list = players.filter((p) => m.who.includes(p.id) && D(m, p) < 25);
    if (!list.length) return;
    for (let p of list) {
      let f = p.f;
      f.gold += m.b < 0 ? 8 : 55;
      f.xp += m.b < 0 ? 17 : 85;
      if (m.b >= 0) {
        f.wins[m.b]++;
        f.parts[m.b]++;
        f.marks[m.b] = 1;
        if (f.marks.every(Boolean)) {
          f.cycle++;
          f.marks = [0, 0, 0];
          f.gold += 120;
          f.ore += 10;
          f.skill++;
          event("bounty", { to: p.id, cycle: f.cycle });
        }
        f.deaths = Math.max(0, f.deaths - 1);
      }
      if (f.xp >= 100) {
        f.xp -= 100;
        f.lv++;
        f.skill++;
        p.max += 4;
        tell(p, "Уровень " + f.lv + " • выбери талант в сумке");
      }
    }
    if (m.b < 0) {
      let first = list.some((p) => !p.f.hunts);
      for (let u of list) u.f.hunts++;
      if (!first && rand() > 0.34) return;
    }
    let w = forge(m.b + 1);
    if (m.b >= 0 && (rand() < 0.29 || list.some((u) => u.f.wins[m.b] === 1))) {
      w.relic = m.b + 1;
      w.name = ["Лунный след", "Зуб горы", "Последняя месса"][m.b];
    }

    if (list.length === 1) award(list[0], w);
    else
      rolls.push({
        id: uid(),
        w,
        ids: list.map((p) => p.id),
        votes: {},
        left: 13,
      });
  }
  function hit(p, m, n, w, extra = false) {
    if (town(p) || m.dead > 0 || m.hp <= 0) return;
    if (!m.who.includes(p.id)) {
      m.who.push(p.id);
      if (m.b >= 0) {
        let max = Math.round(m.base * (1 + 0.6 * (m.who.length - 1) ** 0.91));
        m.hp += max - m.max;
        m.max = max;
      }
    }
    let amount = Math.round(n * (1 + (p.f.focus || 0) * 0.06));
    if (w.relic === 2 && D(m, p) < 4) amount = Math.round(amount * 1.38);
    if (!extra && w.type === 5 && p.shots % 3 === 0) amount *= 3;
    if (
      m.k === 2 &&
      m.b < 0 &&
      !m.pose &&
      !m.recovery &&
      D(m, p) > 4 &&
      w.k < 3
    ) {
      amount = Math.max(2, Math.round(amount * 0.22));
      event("block", { ...pos(m) });
    }
    if (m.recovery > 0) amount = Math.round(amount * 1.25);
    if (!extra) {
      let classId = w.k >= 3 ? 1 : 0;
      if (
        m.cut !== undefined &&
        m.cut !== classId &&
        now - m.cutAt < 3.2 &&
        (!m.combo || m.combo < now)
      ) {
        m.combo = now + 3;
        amount = Math.round(amount * (p.f.outfit === 2 ? 3.4 : 2.35));
        m.slow = Math.max(m.slow, 1.55);
        event("combo", { ...pos(m), p: p.id });
      }
      m.cut = classId;
      m.cutAt = now;
      if (p.counter > 0) {
        p.counter = 0;
        amount *= 2;
        event("combo", { ...pos(m), p: p.id });
      }
    }
    m.hp -= amount;
    p.combat = 4;
    m.idle = 0;
    event("hit", { ...pos(m), n: amount, c: w.type, id: m.id, p: p.id });
    if (w.type === 2) p.hp = Math.min(p.max, p.hp + Math.ceil(amount * 0.09));
    if (w.type === 3) m.slow = 1.4;
    if (m.hp <= 0) {
      m.hp = 0;
      m.dead = m.b >= 0 ? 48 : 39;
      hazards = hazards.filter((h) => h.src !== m.id);
      loot(m);
      event("kill", { ...pos(m), b: m.b });
    }
    if (!extra && (w.type === 1 || w.type === 4)) {
      for (let a of mobs)
        if (
          a !== m &&
          a.hp > 0 &&
          D(a, m) < (w.type === 1 ? 6 : 3.8) &&
          !stopped(m, a)
        ) {
          hit(p, a, n * (w.k >= 3 ? 0.22 : 0.68), w, true);
          event("line", { ...pos(m), ex: a.x, ez: a.z, c: w.type });
          if (w.type === 1) break;
        }
    }
  }
  function stopped(a, b) {
    let vx = b.x - a.x,
      vz = b.z - a.z;
    return walls.some(([x, z, r]) => {
      let u = cl(
        ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz || 1),
        0,
        1,
      );
      return Math.hypot(a.x + vx * u - x, a.z + vz * u - z) < r * 0.93;
    });
  }
  function fire(p, special = false) {
    if (
      p.down ||
      p.dash > 0 ||
      p.strike ||
      p.swap > 0.43 ||
      (special ? p.ult > 0 : p.cd > 0)
    )
      return;
    let w = gun(p),
      k = w.k,
      melee = k >= 3,
      i = p.i;
    if (melee && p.ride) {
      if (!p.cd) tell(p, "Для ближнего боя спешься");
      p.cd = 0.75;
      return;
    }
    if (!melee && !special && p.reload[w.id] > now) return;
    let reach = w.range;
    let list = melee
      ? []
      : mobs
          .filter((m) => m.hp > 0 && D(m, p) <= reach + 1 && !stopped(p, m))
          .sort((a, b) => D(a, p) - D(b, p));
    let t = list[0];
    let [dx, dz] =
      i.aim && Math.hypot(i.ax, i.az) > 0.01
        ? unit(i.ax, i.az)
        : t
          ? unit(t.x - p.x, t.z - p.z)
          : melee && (i.x || i.z)
            ? unit(i.x, i.z)
            : [Math.sin(p.face), Math.cos(p.face)];
    p.face = Math.atan2(dx, dz);
    p.cd = w.rate;
    p.shots++;
    if (special) {
      p.ult = p.f.outfit === 3 ? 4.4 : 6;
      if (w.relic === 3)
        for (let a of players)
          if (!a.down && D(a, p) < 8) a.hp = Math.min(a.max, a.hp + 18);
    }
    if (melee) {
      let wind = [0.14, 0.41, 0.32][k - 3] + (special ? 0.1 : 0),
        span = [0.14, 0.17, 0.18][k - 3];
      p.strike = {
        wind,
        span,
        age: 0,
        angle: p.face,
        special,
        contact: false,
        side: p.shots % 2 ? 1 : -1,
        k,
      };
      if (special) p.cd += 0.18;
      return;
    }
    if (!special) {
      p.rounds[w.id] ??= [6, 4, 2][k];
      if (!--p.rounds[w.id]) p.reload[w.id] = now + [1.21, 1.66, 1.46][k];
    }
    let cone = k === 2 ? 0.31 : k === 0 ? 0.035 : 0.009;
    if (p.ride && p.moving) cone += 0.08;
    let count = k === 2 ? 5 : special && k === 0 ? 3 : 1;
    let hits = new Map();
    for (let j = 0; j < count; j++) {
      let yaw =
        p.face +
        cone * (count === 1 ? rand() * 2 - 1 : (j / (count - 1) - 0.5) * 2);
      let x = Math.sin(yaw),
        z = Math.cos(yaw),
        end = { x: p.x + x * reach, z: p.z + z * reach };
      let impacts = [];
      for (let m of list) {
        let ox = m.x - p.x,
          oz = m.z - p.z,
          along = ox * x + oz * z,
          lateral = Math.abs(ox * z - oz * x);
        let radius = m.b >= 0 ? 1.03 : m.k === 0 ? 0.43 : 0.5;
        if (along < 0 || lateral > radius || along > reach + radius) continue;
        impacts.push({ m, along });
      }
      impacts.sort((a, b) => a.along - b.along);
      for (let { m, along } of impacts) {
        let optimal = [6.2, 9.8, 3.7][k],
          falloff = cl(
            1 - (0.68 * (along - optimal)) / (reach - optimal),
            0.32,
            1,
          );
        if (k === 1 && along > 6 && along < 9) falloff *= 1.27;
        if (town(p)) falloff = 0;
        if (falloff)
          hits.set(
            m,
            (hits.get(m) || 0) +
              w.dmg * falloff * (special ? [1, 2.5, 1.86][k] : 1),
          );
        end = pos(m);
        if (!special || k !== 1) break;
      }
      if (stopped(p, end)) {
        for (let s = 0.15; s < reach; s += 0.15) {
          let point = { x: p.x + x * s, z: p.z + z * s };
          if (stopped(p, point)) {
            end = point;
            break;
          }
        }
      }
      event("line", {
        ...pos(p),
        ex: end.x,
        ez: end.z,
        c: w.type,
        p: p.id,
        k,
        muzzle: !j,
        riding: p.ride,
      });
    }
    for (let [m, n] of hits) hit(p, m, n, w);
    if (town(p) && list.length && p.shots % 4 === 1)
      tell(p, "За границей города начинается охота");
  }
  function strikeTick(p, dt) {
    let a = p.strike;
    if (!a) return;
    if (p.down || p.dash || p.ride) {
      p.strike = null;
      return;
    }
    let w = gun(p),
      k = w.k,
      prev = a.age;
    a.age += dt;
    if (prev < a.wind && a.age >= a.wind)
      event("swing", { ...pos(p), c: w.type, p: p.id, k });
    if (a.age >= a.wind && !a.contact) {
      let candidates = [];
      for (let m of mobs) {
        if (!m.hp || D(m, p) > w.range + 1.7 || stopped(p, m)) continue;
        let x = m.x - p.x,
          z = m.z - p.z,
          fore = x * Math.sin(a.angle) + z * Math.cos(a.angle);
        if (fore < 0.14) continue;
        let radius = m.b >= 0 ? 0.89 : m.k === 0 ? 0.38 : 0.4;
        for (let j = 0; j <= 5; j++) {
          let u = cl((prev + (dt * j) / 5 - a.wind) / a.span, 0, 1);
          let pose = blade(a, u),
            angle = a.angle + pose.yaw,
            dx = Math.sin(angle),
            dz = Math.cos(angle);
          let px = x + 0.38 * Math.cos(a.angle) - 0.32 * Math.sin(a.angle),
            pz = z - 0.38 * Math.sin(a.angle) - 0.32 * Math.cos(a.angle);
          let along = cl(px * dx + pz * dz, pose.start, pose.tip);
          if (Math.hypot(px - dx * along, pz - dz * along) < radius + 0.07) {
            candidates.push({ m, d: along, u });
            break;
          }
        }
      }
      let m = candidates.sort((a, b) => a.u - b.u || a.d - b.d)[0]?.m;
      if (m) {
        a.contact = true;
        let count = a.special ? [2.4, 2.3, 2.55][k - 3] : 1;
        if (k === 3) {
          if (m.lastBlade === p.id && m.bladeAt > now) m.slashes++;
          else m.slashes = 1;
          m.lastBlade = p.id;
          m.bladeAt = now + 1.13;
          if (m.slashes % 3 === 0) {
            count *= 1.66;
            event("combo", { ...pos(m), p: p.id });
          }
        }
        if (k === 4 && m.pose && !["whirl", "rush"].includes(m.pose))
          count *= 1.58;
        if (k === 5 && a.special) p.inv = Math.max(0.48, p.inv);
        hit(p, m, w.dmg * count, w);
        event("cut", { ...pos(m), p: p.id, c: w.type });
      }
    }
    if (a.age >= a.wind + a.span + 0.095) p.strike = null;
  }
  function die(p) {
    let f = p.f;
    f.deaths++;
    let ore = Math.ceil(f.ore * 0.3),
      gold = f.deaths > 1 ? Math.ceil(f.gold * 0.2) : 0;
    let w =
      f.deaths >= 3
        ? f.bag.find(
            (g) => g.id !== f.gun && !market.some((l) => l.w.id === g.id),
          )
        : null;
    if (w) f.bag.splice(f.bag.indexOf(w), 1);
    f.ore -= ore;
    f.gold -= gold;
    if (w || ore || gold)
      piles.push({ ...pos(p), ore, gold, w, ttl: 100, id: uid(), owner: p.id });
    Object.assign(p, {
      x: 0,
      z: 9,
      down: 0,
      hp: p.max,
      combat: 0,
      rev: 0,
      inv: 3,
      ride: false,
    });
    tell(
      p,
      "Смерть " +
        f.deaths +
        " • потеряно " +
        ore +
        " кр. и " +
        gold +
        " мон." +
        (w ? " · " + w.name : ""),
    );
  }
  function damage(p, n) {
    if (p.grace && !p.down) {
      p.grace = 0;
      p.counter = 2.4;
      p.ult = Math.max(0, p.ult - 2.25);
      p.roll *= 0.6;
      event("evade", { p: p.id, ...pos(p) });
    }
    if (p.inv > 0 || p.down || town(p)) return;
    p.combat = 5;
    p.hp = Math.max(0, p.hp - n);
    p.inv = 0.42;
    event("hurt", { p: p.id, ...pos(p) });
    if (!p.hp) {
      p.ride = false;
      p.pace = p.gallop = 0;
      p.down = players.some(
        (a) => a !== p && a.team && a.team === p.team && !a.down,
      )
        ? 12
        : 2;
    }
  }
  function input(p, i) {
    if (!i || typeof i !== "object") return;
    let num = (n) => (Number.isFinite(n) ? cl(n, -100, 100) : 0);
    p.i = {
      x: num(i.x),
      z: num(i.z),
      ax: num(i.ax),
      az: num(i.az),
      aim: !!i.aim,
      fire: !!i.fire,
    };
    p.last = now;
  }
  function act(p, a, id) {
    if (typeof a !== "string" || p.down) return;
    let f = p.f,
      w = gun(p),
      g = f.bag.find((b) => b.id === id),
      l = market.find((b) => b.w.id === id);
    if (p.strike && ["use", "ride", "swap"].includes(a)) return;
    if (a === "ride") {
      if (p.seat) return;
      if (p.ride) {
        p.ride = false;
        p.gallop = p.pace = 0;
        p.seat = 0.42;
        p.x = cl(p.x + Math.cos(p.horse.face) * 1.16, -42, 42);
        p.z = cl(p.z - Math.sin(p.horse.face) * 1.16, -55, 24);
        return;
      }
      if (D(p, p.horse) > 2.45)
        return tell(
          p,
          "Конь в " +
            Math.ceil(D(p, p.horse)) +
            " м · отмечен подковой на карте",
        );
      p.ride = true;
      p.face = p.horse.face;
      p.x = p.horse.x;
      p.z = p.horse.z;
      p.seat = 0.46;
      p.pace = 0;
      return;
    }
    if (a === "saddle") {
      if (D(p, p.horse) > 2.45) return tell(p, "Подойди к седлу");
      if (f.stored) {
        f.bag.push(f.stored);
        f.stored = null;
        tell(p, "Оружие возвращено");
      } else if (g && w !== g && !l) {
        f.stored = g;
        f.bag.splice(f.bag.indexOf(g), 1);
        tell(p, "Оружие в седле");
      }
      return;
    }
    if (a === "roll" && p.ride) {
      if (p.horse.stamina >= 32 && !p.gallop) {
        p.gallop = 2.4;
        p.horse.stamina -= 32;
      }
      return;
    }
    if (a === "roll" && p.roll <= 0 && p.seat <= 0) {
      let i = p.i;
      [p.dx, p.dz] =
        i.x || i.z ? unit(i.x, i.z) : [Math.sin(p.face), Math.cos(p.face)];
      p.snare = 0;
      p.roll = w.relic === 1 ? 1.03 : 1.43;
      p.inv = 0.35;
      p.grace = 0.26;
      p.dash = 0.2;
      if (p.f.outfit === 1) {
        p.inv = 0.48;
        p.grace = 0.39;
      }
      p.ride = false;
      return;
    }
    if (a === "fire" || a === "ult") return fire(p, a === "ult");
    if (a === "drink" && p.flask <= 0 && f.tonics && p.hp < p.max) {
      f.tonics--;
      p.hp = Math.min(p.max, p.hp + 50);
      p.flask = 16;
      return;
    }
    if (a === "join") {
      p.team = 1;
      return tell(p, "Ты в отряде • держись рядом с павшими для спасения");
    }
    if (a === "need" || a === "pass") {
      let r = rolls.find((b) => b.id === id);
      if (r && r.ids.includes(p.id) && !(p.id in r.votes))
        r.votes[p.id] = a === "need";
      return;
    }
    if (a === "spare" && g && g !== w && !l) {
      f.spare = g.id;
      return;
    }
    if (a === "swap" || a === "use") {
      if (p.swap) return;
      let to =
        a === "use"
          ? g
          : f.bag.find(
              (u) => u.id === f.spare && !market.some((v) => v.w.id === u.id),
            ) ||
            f.bag.find((u) => u !== w && !market.some((v) => v.w.id === u.id));
      if (!to || to === w || market.some((v) => v.w.id === to.id))
        return tell(p, "Нет свободного оружия");
      f.spare = w.id;
      f.gun = to.id;
      p.swap = 0.55;
      p.cd = 0.16;
      return;
    }
    if (a === "craft") {
      let n = Number(id);
      if (![1, 2, 3].includes(n)) return;
      if (!f.styles.includes(n)) {
        if (!town(p)) return tell(p, "Загляни в лавку в Перекрёстке");
        if (f.parts[n - 1] === 0 || f.ore < 4)
          return tell(p, "Нужен трофей и 4 руды");
        f.parts[n - 1]--;
        f.ore -= 4;
        f.styles.push(n);
      }
      f.outfit = f.outfit === n ? 0 : n;
      return;
    }

    if (a === "heart" || a === "focus") {
      if (f.skill > 0) {
        f.skill--;
        f[a] = (f[a] || 0) + 1;
        if (a === "heart") {
          p.max += 15;
          p.hp += 15;
        }
      }
      return;
    }
    if (!town(p)) return tell(p, "Доступно у костра в Перекрёстке");
    if (a === "retire" && g && !l && w !== g) {
      f.gold += 12 + g.q * 8;
      f.bag.splice(f.bag.indexOf(g), 1);
    }
    if (a === "sell" && g && g !== w && !l)
      market.push({
        owner: p.id,
        name: p.name,
        w: g,
        cost: 30 + g.q * 15 + (g.type >= 4 ? 25 : 0),
      });
    if (a === "cancel" && l?.owner === p.id)
      market.splice(market.indexOf(l), 1);
    if (a === "buy" && l && l.owner !== p.id) {
      let s = find(l.owner);
      if (!s || !s.f.bag.includes(l.w)) return;
      if (f.gold < l.cost) return tell(p, "Не хватает монет");
      f.gold -= l.cost;
      s.f.gold += l.cost;
      s.f.bag.splice(s.f.bag.indexOf(l.w), 1);
      market.splice(market.indexOf(l), 1);
      award(p, l.w);
      tell(s, "Продано • " + l.w.name);
    }
    if (a === "brew" || a === "charm" || a === "clean" || a === "order") {
      let [o, c] = {
        brew: [2, 0],
        charm: [5, 15],
        clean: [3, 0],
        order: [0, 50],
      }[a];
      if (f.ore < o || f.gold < c) return tell(p, "Не хватает ресурсов");
      f.ore -= o;
      f.gold -= c;
      if (a === "order") award(p, forge(0));
      if (a === "brew") f.tonics++;
      if (a === "clean") f.deaths = 0;
      if (a === "charm") {
        w.type = forge().type;
        tell(p, "Новые чары • " + mods[w.type]);
      }
    }
  }
  function shot(m, angle, speed, r, n, kind) {
    hazards.push({
      id: uid(),
      src: m.id,
      x: m.x,
      z: m.z,
      dx: Math.sin(angle) * speed,
      dz: Math.cos(angle) * speed,
      n,
      r,
      kind,
      left: 1.6,
    });
  }
  function updateMob(m, dt) {
    if (m.dead > 0) {
      m.dead = Math.max(0, m.dead - dt);
      if (!m.dead)
        Object.assign(m, {
          hp: m.base,
          max: m.base,
          x: m.sx,
          z: m.sz,
          who: [],
          turn: 0,
          cd: 1,
          pose: "",
          chain: 0,
        });
      return;
    }
    m.slow -= dt;
    m.moving = false;
    let big = m.b >= 0,
      origin = { x: m.sx, z: m.sz },
      berserk = m.hp < m.max * 0.46;
    let near = players
      .filter(
        (p) =>
          !p.down &&
          !town(p) &&
          D(p, origin) < (big ? 22 : 16) &&
          D(p, m) < (m.who.includes(p.id) ? 23 : big ? 13 : 9),
      )
      .sort((a, b) => D(m, a) - D(m, b));
    let t = near[0];
    function advance(angle, speed) {
      m.x = cl(m.x + Math.sin(angle) * speed * dt, -42, 42);
      m.z = cl(m.z + Math.cos(angle) * speed * dt, -55, 24);
      m.moving = true;
      for (let [x, z, r] of walls)
        if (Math.hypot(m.x - x, m.z - z) < r + 0.45) {
          let [ux, uz] = unit(m.x - x, m.z - z);
          m.x = x + ux * (r + 0.45);
          m.z = z + uz * (r + 0.45);
        }
    }
    if (m.pose) {
      m.remain -= dt;
      let u = 1 - m.remain / m.duration;
      if (m.pose === "coil" && big && t && u < 0.51) {
        let [vx, vz] = unit(t.i.x || 0, t.i.z || 0),
          lead = (m.duration * 0.49 + 0.14) * 5.3;
        m.rot = Math.atan2(t.x + vx * lead - m.x, t.z + vz * lead - m.z);
        m.span = cl(D(t, m) + 3, 5.6, 17);
      }
      if (m.pose === "rush") {
        advance(m.rot, m.speed);
        for (let p of players)
          if (!m.struck.includes(p.id) && D(m, p) < (big ? 2.2 : 1.23)) {
            m.struck.push(p.id);
            damage(p, big ? 37 : 20);
          }
      }
      if (m.pose === "whirl") {
        m.rot += dt * 9;
        for (let p of players)
          if (D(m, p) < 4.2 && !m.struck.includes(p.id)) {
            m.struck.push(p.id);
            damage(p, 34);
          }
      }
      if (m.remain > 0) return;
      let pose = m.pose;
      m.pose = "";
      if (pose === "coil") {
        m.pose = "rush";
        m.duration = m.remain = 0.36;
        m.speed = m.span / 0.36;
        m.struck = [];
        event("impact", { ...pos(m), kind: "rush" });
        return;
      }
      if (pose === "twist") {
        m.pose = "whirl";
        m.duration = m.remain = 0.7;
        m.struck = [];
        event("impact", { ...pos(m), kind: "sweep" });
        return;
      }
      if (pose === "summon" || pose === "draw") {
        let count = big ? (berserk ? 12 : 8) : 1;
        for (let j = 0; j < count; j++)
          shot(
            m,
            m.rot + (j * 2 * Math.PI) / count,
            big ? 8 : 10,
            0.65,
            big ? 25 : 17,
            "soul",
          );
        if (big)
          for (let a of near.slice(0, 8))
            shot(
              m,
              Math.atan2(a.x - m.x, a.z - m.z) + 0.19,
              11,
              0.54,
              21,
              "soul",
            );
        event("impact", { ...pos(m), kind: "spell" });
      }
      if (pose === "slam" || pose === "bite") {
        let reach = big ? 5.25 : 2.75;
        for (let a of players) {
          let forward =
            (a.x - m.x) * Math.sin(m.rot) + (a.z - m.z) * Math.cos(m.rot);
          if (
            D(a, m) < reach &&
            !stopped(a, m) &&
            (pose === "slam" || forward > -0.3)
          ) {
            damage(a, big ? 38 : 22);
            if (!big && a.inv === 0.42) a.snare = 1.25;
          }
        }
        if (pose === "slam") {
          for (let j = 0; j < 12; j++)
            shot(m, m.rot + (j * Math.PI) / 6, 9, 0.72, 26, "stone");
          if (t && berserk)
            shot(m, Math.atan2(t.x - m.x, t.z - m.z), 13, 0.84, 29, "stone");
        }
        event("impact", { ...pos(m), kind: pose });
      }
      if (pose === "vanish" && t) {
        m.x = cl(t.x - Math.sin(t.face) * 3, -40, 40);
        m.z = cl(t.z - Math.cos(t.face) * 3, -54, 23);
        m.rot = Math.atan2(t.x - m.x, t.z - m.z);
        m.pose = "twist";
        m.duration = m.remain = 0.77;
        event("impact", { ...pos(m), kind: "spell" });
        return;
      }
      m.cd = big ? (berserk ? 0.43 : 0.72) : 0.94;
      if (big && m.k === 0 && pose === "rush" && berserk && m.chain < 1) {
        m.cd = 0.11;
        m.chain++;
      } else m.chain = 0;
      m.recovery = m.cd * 0.73;
      return;
    }
    m.cd -= dt;
    m.recovery = Math.max(0, (m.recovery || 0) - dt);
    if (!t) {
      m.idle = (m.idle || 0) + dt;
      if (m.idle > 4) {
        m.hp = m.max = m.base;
        m.who = [];
        m.turn = 0;
        if (D(m, origin) > 0.25) {
          m.rot = Math.atan2(m.sx - m.x, m.sz - m.z);
          advance(m.rot, 4);
        }
      }
      return;
    }
    m.idle = 0;
    if (m.recovery > 0) return;
    let d = D(t, m),
      angle = Math.atan2(t.x - m.x, t.z - m.z),
      slow = m.slow > 0 ? 0.58 : 1;
    m.rot = angle;
    if (m.who.length && d > 6.4 && !big && m.k !== 2 && m.cd > 0) {
      advance(
        angle + (m.id % 2 ? 1 : -1) * Math.sin(now * 6) * 0.33,
        7.8 * slow,
      );
      return;
    }
    if (!big && m.k === 1 && d > 4.4 && m.cd <= 0) {
      m.pose = "coil";
      m.duration = m.remain = 0.52;
      m.span = cl(d + 0.8, 4, 10);
      event("voice", { ...pos(m), k: 1, big });
      return;
    }
    if (big && d > 8 && m.k === 1 && m.cd <= 0) {
      m.pose = "coil";
      m.duration = m.remain = 0.68;
      m.span = d + 1;
      event("voice", { ...pos(m), k: 1, big });
      return;
    }
    let kind = "",
      span = 0,
      wind = 0.83;
    if (!big) {
      if (m.k === 0) {
        if (m.cd > 0 || d > 10) {
          advance(
            angle + (d < 5 ? 1.12 : 0.38) * (m.id % 2 ? 1 : -1),
            5.3 * slow,
          );
          return;
        }
        kind = "coil";
        wind = 0.55;
        span = Math.max(4, d + 1.4);
      }
      if (m.k === 1) {
        if (d > 2.25 || m.cd > 0) {
          if (d > 1) advance(angle, (m.hp < m.max * 0.65 ? 7.3 : 4.2) * slow);
          return;
        }
        kind = "bite";
        wind = 0.56;
      }
      if (m.k === 2) {
        if (d > 12.5 || m.cd > 0) {
          advance(angle + (d < 5 ? 2.3 : 0.2), 3.4 * slow);
          return;
        }
        kind = "draw";
        wind = 0.8;
      }
    } else {
      if (m.cd > 0) {
        if (d > 2.45) advance(angle, 4.7 * slow);
        return;
      }
      let prev = m.turn;
      if (m.k === 0) {
        if (d < 3.7 && m.turn % 2) {
          kind = "bite";
          wind = 0.57;
        } else {
          kind = "coil";
          span = cl(d + 3, 6, 17);
          wind = berserk ? 0.58 : 0.82;
        }
      }
      if (m.k === 1) {
        if (d > 7 && m.turn % 2) {
          kind = "coil";
          span = d + 1.1;
          wind = 0.82;
        } else if (d < 4.6 && m.turn % 3 !== 0) {
          kind = "twist";
          wind = 0.79;
        } else {
          kind = "slam";
          wind = 1.07;
        }
      }
      if (m.k === 2) {
        kind =
          m.turn % 3 === 1
            ? "vanish"
            : d < 4 && m.turn % 2 === 0
              ? "twist"
              : "summon";
        wind = kind === "vanish" ? 0.61 : 0.86;
      }
      m.turn++;
      if (near.length > 1 && prev % 2 === 1)
        for (let a of near.filter((p) => m.who.includes(p.id))) {
          let b = Math.atan2(a.x - m.x, a.z - m.z);
          shot(m, b, 7, 0.64, 18, m.k === 1 ? "stone" : "soul");
        }
    }
    if (kind === "coil" && (big || m.turn++ % 2)) {
      let [x, z] = unit(t.i.x || 0, t.i.z || 0);
      m.rot = Math.atan2(t.x + x * 3.8 - m.x, t.z + z * 3.8 - m.z);
    }
    m.pose = kind;
    m.span = span;
    m.duration = m.remain = wind;
    event("voice", { ...pos(m), k: m.k, big, kind });
  }
  function tick(dt) {
    now += dt;
    clock++;
    for (let n of nodes) n.cd = Math.max(0, n.cd - dt);
    for (let p of players) {
      if (now - p.last > 0.55) p.i = {};
      for (let [key, end] of Object.entries(p.reload))
        if (end <= now) {
          delete p.reload[key];
          delete p.rounds[key];
          if (p.f.gun === key) event("loaded", { to: p.id });
        }
      if (
        p.f.spare &&
        !p.f.bag.some(
          (w) => w.id === p.f.spare && !market.some((l) => l.w.id === w.id),
        )
      )
        p.f.spare =
          p.f.bag.find(
            (w) => w.id !== p.f.gun && !market.some((l) => l.w.id === w.id),
          )?.id || "";

      for (let k of [
        "cd",
        "dash",
        "inv",
        "ult",
        "roll",
        "combat",
        "flask",
        "grace",
        "swap",
        "counter",
        "gallop",
        "seat",
      ])
        p[k] = Math.max(0, p[k] - dt);
      if (p.down) {
        p.strike = null;
        let ally = players.find(
          (a) =>
            a !== p && a.team && a.team === p.team && !a.down && D(a, p) < 2.8,
        );
        p.rev = ally ? p.rev + dt : 0;
        if (p.rev >= 1.45) {
          p.down = p.rev = 0;
          p.hp = Math.ceil(p.max * 0.5);
          p.inv = 2;
          tell(ally, "Союзник спасён");
        } else if ((p.down -= dt) <= 0) die(p);
        continue;
      }
      let i = p.i,
        [x, z] = unit(i.x || 0, i.z || 0);
      if (p.dash) {
        x = p.dx;
        z = p.dz;
      }
      p.moving = !!(x || z);
      let h = p.horse;
      if (!p.gallop)
        h.stamina = Math.min(100, h.stamina + dt * (p.ride ? 6 : 12));
      if (p.ride) {
        if (p.moving) {
          let angle = Math.atan2(x, z) - h.face,
            delta = Math.atan2(Math.sin(angle), Math.cos(angle));
          h.face += cl(
            delta,
            -dt * (p.gallop ? 3.8 : 6.6),
            dt * (p.gallop ? 3.8 : 6.6),
          );
          p.pace = Math.min(p.gallop ? 14.1 : 9.6, p.pace + dt * 19);
          if (Math.abs(delta) > 1.45) p.pace *= 0.48;
        } else p.pace = Math.max(0, p.pace - 35 * dt);
        x = Math.sin(h.face);
        z = Math.cos(h.face);
        p.moving = p.pace > 0.2;
        if (p.cd <= 0.12) p.face = h.face;
      } else if (p.moving && p.cd < 0.12) p.face = Math.atan2(x, z);
      p.snare = Math.max(0, (p.snare || 0) - dt);
      let speed = p.dash ? 23 : p.ride ? p.pace : p.snare ? 2.7 : 5.7;
      if (!p.ride && !p.dash && p.strike) {
        let a = p.strike;
        p.face = a.angle;
        speed *= a.k === 3 ? 0.48 : 0.24;
        if (a.special && a.k === 3 && a.age < a.wind) {
          speed = 2.4;
          x = Math.sin(a.angle);
          z = Math.cos(a.angle);
        }
      }
      if (!p.ride && !p.dash && p.cd > 0 && gun(p).k < 3) speed *= 0.73;
      p.x = cl(p.x + x * speed * dt, -42, 42);
      p.z = cl(p.z + z * speed * dt, -55, 24);
      for (let [a, b, r] of walls) {
        let d = Math.hypot(p.x - a, p.z - b);
        if (d < r + 0.5) {
          let [u, v] = unit(p.x - a, p.z - b);
          p.x = a + u * (r + 0.5);
          p.z = b + v * (r + 0.5);
        }
      }
      if (p.ride) {
        h.x = p.x;
        h.z = p.z;
      }
      if (i.fire && gun(p).k < 3) fire(p);
      strikeTick(p, dt);
      if (!p.combat && clock % 5 === 0)
        p.hp = Math.min(p.max, p.hp + (town(p) ? 5 : 1));
      for (let n of nodes)
        if (!n.cd && D(n, p) < 1.6) {
          n.cd = 34;
          p.f.ore += 2;
          tell(p, "+2 лунной руды");
        }
      for (let pile of piles)
        if (pile.ttl > 0 && D(p, pile) < 1.65) {
          p.f.gold += pile.gold;
          p.f.ore += pile.ore;
          if (pile.w) award(p, pile.w);
          pile.ttl = 0;
          tell(p, "Подобрана сумка");
        }
    }
    for (let m of mobs) updateMob(m, dt);
    for (let h of hazards) {
      h.left -= dt;
      h.x += h.dx * dt;
      h.z += h.dz * dt;
      if (walls.some(([x, z, r]) => Math.hypot(h.x - x, h.z - z) < r)) {
        h.left = 0;
        continue;
      }
      for (let p of players)
        if (!p.down && !town(p) && D(p, h) < h.r + 0.4) {
          damage(p, h.n);
          h.left = 0;
          break;
        }
    }
    hazards = hazards.filter((h) => h.left > 0);
    piles = piles.filter((b) => (b.ttl -= dt) > 0);
    rolls = rolls.filter((r) => {
      if (
        (r.left -= dt) > 0 &&
        !r.ids.every((id) => id in r.votes || !find(id))
      )
        return true;
      let pool = r.ids.filter((id) => find(id) && r.votes[id]),
        winner = find(
          choose(
            pool.length
              ? pool
              : r.ids.filter((id) => find(id) && !(id in r.votes)),
          ),
        );
      if (winner) {
        award(winner, r.w);
        for (let id of r.ids)
          if (find(id) && id !== winner.id)
            tell(find(id), winner.name + " получает " + r.w.name);
      }
      return false;
    });
  }
  function snapshot(self) {
    return {
      now,
      self: self.id,
      players: players.map(({ f, i, last, rounds, reload, ...p }) => ({
        ...p,
        w: gun({ f }),
        ammo: rounds[f.gun] ?? [6, 4, 2][gun({ f }).k],
        load: Math.max(0, (reload[f.gun] || 0) - now),
        lv: f.lv,
        outfit: f.outfit,
      })),
      mobs,
      hazards,
      nodes,
      market,
      rolls,
      piles,
      f: self.f,
      events: events.filter((e) => !e.to || e.to === self.id),
    };
  }
  return {
    add,
    remove,
    tick,
    act,
    input,
    snapshot,
    clear: () => (events = []),
    players: () => players,
  };
}
