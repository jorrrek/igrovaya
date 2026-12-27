import { realm } from "./realm.mjs";
import assert from "node:assert/strict";
let w = realm(),
  a = w.add("a"),
  z = w.add("z"),
  run = (n) => {
    while (n--) {
      w.tick(1 / 30);
      w.clear();
    }
  };
w.act(a, "ride");
assert(!a.ride);
let sabre = a.f.spare;
w.act(a, "saddle", sabre);
assert(!a.f.stored);
a.x = -3;
a.z = 11;
w.act(a, "saddle", sabre);
assert.equal(a.f.stored.id, sabre);
w.act(a, "ride");
assert(a.ride);
w.act(a, "roll");
for (let i = 0; i < 60; i++) {
  w.input(a, { x: 0, z: -1 });
  run(1);
}
assert(a.horse.stamina < 100);
assert(a.ride);
assert.equal(a.horse.x, a.x);
w.act(a, "fire");
assert(a.ride);
w.act(a, "ride");
assert(!a.ride);
let { x, z: Z } = a.horse;
a.down = 0.01;
run(1);
assert.equal(a.horse.x, x);
assert.equal(a.horse.z, Z);
assert.equal(a.x, 0);
let f = JSON.parse(JSON.stringify(a.f));
w.remove(a);
a = w.add("b", f);
assert.equal(a.horse.x, x);
assert.equal(a.horse.z, Z);
w.act(a, "saddle");
assert(a.f.stored);
a.x = x;
a.z = Z;
w.act(a, "saddle");
assert(!a.f.stored);
assert(a.f.bag.some((s) => s.id === sabre));
console.log("horse survival, gallop, reload, storage, recovery OK");
