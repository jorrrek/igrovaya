import { realm, forge } from "./realm.mjs";
import assert from "node:assert/strict";
for (let k of [3, 4, 5])
  for (let special of [false, true])
    for (let [x, z, expect] of [
      [0, 1.55, true],
      [1.55, 0, false],
      [0, -1, false],
      [0, 4, false],
      [1.3, 1.2, false],
      [-1.6, 1, false],
      [0, 1.35, "leave"],
      [0, 1.5, "cancel"],
    ]) {
      let w = realm(),
        p = w.add("a"),
        g = forge(0, k, 0);
      p.f.bag = [g];
      p.f.gun = g.id;
      let m = w.snapshot(p).mobs[4];
      p.x = 14;
      p.z = -6;
      m.x = p.x + x;
      m.z = p.z + z;
      m.pose = "draw";
      m.remain = 3;
      m.duration = 3;
      w.input(p, { aim: true, ax: 0, az: 1 });
      w.act(p, special ? "ult" : "fire");
      assert.equal(m.hp, m.max);
      if (expect === "leave") m.z += 3;
      if (expect === "cancel") w.act(p, "roll");
      for (let i = 0; i < 24; i++) w.tick(1 / 30);
      assert.equal(
        m.hp < m.max,
        expect === true,
        [k, special, x, z, expect].join(","),
      );
    }
console.log("48 blade contacts, misses, cancellations OK");
let w = realm(),
  a = w.add("a");
a.x = 12;
a.z = -7;
let ms = w.snapshot(a).mobs.slice(3, 6);
for (let m of ms) {
  m.x = a.x;
  m.z = a.z + 1.3;
  m.pose = "draw";
  m.remain = m.duration = 2;
}
w.act(a, "swap");
for (let i = 0; i < 16; i++) w.tick(1 / 30);
w.input(a, { aim: true, ax: 0, az: 1, fire: true });
w.act(a, "ult");
for (let i = 0; i < 32; i++) w.tick(1 / 30);
assert.equal(ms.filter((m) => m.hp < m.max).length, 1);
console.log("one hit only with three overlapping targets and held input");
