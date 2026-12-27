import { realm, fresh, forge, sites } from "./realm.mjs";
import assert from "node:assert/strict";
const tick = (w, n = 1) => {
  for (let i = 0; i < n; i++) {
    w.tick(1 / 30);
    w.clear();
  }
};
let w = realm(),
  a = w.add("a"),
  b = w.add("b"),
  c = w.add("c");
let id = a.f.bag[1].id;
w.act(a, "sell", id);
w.act(a, "use", id);
assert.notEqual(a.f.gun, id);
w.act(b, "buy", id);
w.act(c, "buy", id);
assert.equal(b.f.bag.length, 4);
assert.equal(c.f.bag.length, 3);
assert.equal(a.f.bag.length, 2);
assert.equal(a.f.gold + b.f.gold, 160);
w.act(b, "use", id);
assert.equal(b.f.gun, id);
w.act(a, "join");
w.act(b, "join");
a.down = 10;
a.hp = 0;
tick(w, 46);
assert.ok(a.hp >= 50);
for (let i = 0; i < 3; i++) {
  a.x = 16;
  a.z = 17;
  a.down = 0.03;
  tick(w);
  assert.equal(a.f.deaths, i + 1);
}
assert.equal(a.f.bag.length, 1);
assert.equal(w.snapshot(a).piles.length, 3);
assert.ok(w.snapshot(a).piles[2].w);
console.log("trade, gear lock, revive, death risk OK");
for (let n of [1, 2, 5, 20, 30]) {
  let w = realm(),
    players = Array.from({ length: n }, (_, i) => w.add("p" + i)),
    p = players[0],
    m = w.snapshot(p).mobs[0];
  for (let a of players) {
    a.x = -27;
    a.z = -13;
    a.inv = 3;
    w.act(a, "fire");
  }
  console.log(n, "players hp", m.max, "remaining", m.hp);
  assert.equal(m.who.length, n);
  for (let i = 0; i < 1200 && m.hp; i++) {
    for (let a of players) {
      a.inv = 2;
      w.input(a, { fire: true });
    }
    tick(w);
  }
  assert.equal(m.hp, 0);
  if (n > 1) {
    let [r] = w.snapshot(p).rolls;
    assert.equal(r.ids.length, n);
    for (let a of players) w.act(a, a === p ? "need" : "pass", r.id);
    tick(w);
    assert.ok(p.f.bag.find((b) => b.id === r.w.id));
    assert.equal(
      players.filter((u) => u.f.bag.find((g) => g.id === r.w.id)).length,
      1,
    );
  }
  tick(w, 1442);
  assert.ok(m.hp > 0);
}
console.log("shared loot, scale and respawn OK");
for (let j = 0; j < 3; j++)
  for (let mode of ["idle", "dodge"]) {
    let w = realm(),
      p = w.add("a"),
      m = w.snapshot(p).mobs[j];
    p.x = m.x + 4;
    p.z = m.z;
    let i = 0;
    for (; i < 1100 && m.hp && !p.down; i++) {
      let { hazards } = w.snapshot(p);
      let d = Math.hypot(m.x - p.x, m.z - p.z) || 1,
        x = (m.x - p.x) / d,
        z = (m.z - p.z) / d;
      if (mode === "dodge") {
        w.input(p, {
          x: -z + x * (d - 5) * 0.32,
          z: x + z * (d - 5) * 0.32,
          fire: true,
        });
        if (hazards.some((h) => h.src === j && h.left < 0.15) && !p.roll)
          w.act(p, "roll");
        if (p.hp < 45) w.act(p, "drink");
      } else w.input(p, { fire: true });
      if (!p.ult) w.act(p, "ult");
      tick(w);
    }
    console.log("boss", j, mode, i / 30, p.hp, m.hp, p.f.deaths);
  }
