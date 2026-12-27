import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  M = {},
  A = {},
  V = T.Vector3,
  box = (o) => new T.Box3().setFromObject(o),
  size = (o) => box(o).getSize(new V()),
  pi = Math.PI;
async function init() {
  await Promise.all(
    Object.entries(assets).map(async ([k, v]) => {
      let g = await loader.parseAsync(
        Uint8Array.from(atob(v), (x) => x.charCodeAt(0)).buffer,
        "",
      );
      M[k] = g.scene;
      A[k] = g.animations;
    }),
  );
  await loadScans();
  start();
}
init().catch((e) => {
  console.error(e.stack);
  document.body.append(e.message);
});
const $ = (q) => document.querySelector(q),
  ui = (id) => $("#" + id),
  rnd = Math.random,
  R = (n) => rnd() * n,
  pick = (a) => a[Math.floor(R(a.length))],
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  pt = (x, z, y = 0) => new V(x, y, z),
  clamp = (n, a, b) => Math.min(b, Math.max(a, n));
let s = new T.Scene(),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 115),
  r = new T.WebGLRenderer({ antialias: true, alpha: true }),
  sun = new T.DirectionalLight(0xa9c2d2, 1.42),
  sky = new T.HemisphereLight(0x71859a, 0x534f50, 0.87);
const terrain = new T.Group(),
  props = new T.Group(),
  things = [],
  solid = [],
  enemies = [],
  loot = [],
  fx = [],
  notes = [],
  keys = {},
  mixers = [];
s.add(terrain, props, sky, sun, sun.target);
function mesh(geo, color, lit = false) {
  return new T.Mesh(
    geo,
    lit
      ? new T.MeshStandardMaterial({ color })
      : new T.MeshBasicMaterial({
          color,
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
        }),
  );
}
function model(k, h, name) {
  let o = (name ? M[k].getObjectByName(name) : M[k]).clone();
  o.position.set(0, 0, 0);
  let g = new T.Group();
  g.add(o);
  let bb = box(g);
  o.position.sub(bb.getCenter(new V()));
  o.position.y = -bb.min.y;
  g.scale.setScalar(h / size(g).y);
  g.traverse((m) => {
    if (m.isMesh) {
      m.castShadow = m.receiveShadow = true;
      if (
        k === "cowboy" ||
        k === 4 ||
        k === "low-poly-orc-brute" ||
        k === "cartoon-zombie-trio" ||
        k === "skeleton-enemy-trio" ||
        k === "mana-crystal-nodes"
      ) {
        m.material = m.material.clone();
        m.material.color.lerp(
          new T.Color().setScalar(
            0.26 *
              (m.material.color.r + m.material.color.g + m.material.color.b),
          ),
          0.88,
        );
        if (k === "cowboy") {
          m.material.color.setScalar(0.38);
          m.material.roughness = 0.83;
        }
        if (k === "mana-crystal-nodes") m.material.emissive.set(0x38342b);
        if (k === 4) {
          let geo = m.geometry.index
            ? m.geometry.toNonIndexed()
            : m.geometry.clone();
          m.geometry = geo;
          projectUV(geo, 4);
          m.material = surface(
            /Iron/.test(m.material.name) ? "rusty_metal_03" : "brown_leather",
            new T.Color().setScalar(
              /Mane|Dark/.test(m.material.name) ? 0.45 : 1.67,
            ),
          );
        }
      }
    }
  });
  return g;
}
function place(k, h, x, z, ang = 0, name, rad = 0) {
  let g = model(k, h, name);
  g.position.set(x, 0, z);
  g.rotation.y = ang;
  props.add(g);
  if (rad) solid.push({ x, z, rad });
  return g;
}
function batch() {
  props.updateMatrixWorld();
  let batches = new Map();
  props.traverse((o) => {
    if (!o.isMesh) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    if (!geo.attributes.uv)
      geo.setAttribute(
        "uv",
        new T.BufferAttribute(
          new Float32Array(2 * geo.attributes.position.count),
          2,
        ),
      );
    geo.applyMatrix4(o.matrixWorld);
    if (Array.isArray(o.material)) return;
    let key = age(geo, o.material);
    let pos = new V().setFromMatrixPosition(o.matrixWorld),
      chunk = Math.floor(pos.x / 14) + "," + Math.floor(pos.z / 14);
    let id = chunk + "-" + key.uuid;
    if (!batches.has(id)) batches.set(id, { key, a: [], center: pos });
    batches.get(id).a.push(geo);
  });
  for (let { key: m, a } of batches.values()) {
    let g = mergeGeometries(a);
    if (g) {
      g.computeBoundingSphere();
      let o = new T.Mesh(g, m);
      o.castShadow = o.receiveShadow = true;
      terrain.add(o);
    }
  }
  props.clear();
}
import {
  blade,
  realm,
  base,
  mods,
  tiers,
  colors,
  desc,
  skills,
  sites,
  walls,
  town,
} from "./realm.mjs";
let seed = 3654;
const random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
let fires = [],
  lamps = [],
  ornaments = [],
  vendors = [];
const scans = {},
  loaderT = new T.TextureLoader(),
  materials = new Map();
async function loadScans() {
  await Promise.all(
    Object.entries(textures).map(async ([key, data]) => {
      let t = await loaderT.loadAsync("data:image/webp;base64," + data);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 4;
      if (key.endsWith("Diffuse")) t.colorSpace = T.SRGBColorSpace;
      scans[key] = t;
    }),
  );
}
function projectUV(geo, scale) {
  const a = geo.getAttribute("position"),
    n = geo.getAttribute("normal"),
    uv = new Float32Array(a.count * 2);
  for (let i = 0; i < a.count; i += 3) {
    let x = Math.abs(n.getX(i)),
      y = Math.abs(n.getY(i)),
      z = Math.abs(n.getZ(i)),
      side = x > z && x > y,
      top = y > x && y > z;
    for (let j = i; j < i + 3; j++) {
      uv[j * 2] = (side ? a.getZ(j) : a.getX(j)) / scale;
      uv[j * 2 + 1] = (top ? a.getZ(j) : a.getY(j)) / scale;
    }
  }
  geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
  geo.deleteAttribute("tangent");
}
function surface(key, color) {
  let id = key + Math.round(color.r * 2);
  if (materials.has(id)) return materials.get(id);
  let m = new T.MeshStandardMaterial({
    color,
    map: scans[key + "_Diffuse"],
    normalMap: scans[key + "_nor_gl"],
    roughnessMap: scans[key + "_Rough"],
    normalScale: new T.Vector2(0.8, 0.8),
    roughness: key === "rusty_metal_03" ? 0.54 : 0.84,
    side: T.DoubleSide,
  });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
float grainY=dot(diffuseColor.rgb,vec3(.24,.61,.15));
diffuseColor.rgb=mix(vec3(grainY),diffuseColor.rgb,.35);`,
    );
  };
  materials.set(id, m);
  return m;
}
function age(geo, m) {
  let name = m.name || "";
  if (/Glow|Light|Fire|Glass|Window|Ember/.test(name)) {
    let g = m.clone();
    g.emissive.set(0xff9655);
    g.emissiveIntensity = 0.86;
    return g;
  }
  let key = /Iron|Metal|Gold|Rubber|Steel|Chain/.test(name)
    ? "rusty_metal_03"
    : /Stone|Slate|Sandstone|Soil|Dirt|Rock|Crystal|Ground|Brick/.test(name)
      ? "rock_face_03"
      : /Bark|Shrub|Foliage|Grass|Green|Bush|Leaf|Flower|Tree/.test(name)
        ? "pine_bark"
        : /Leather|Cream|Cloth|Horse/.test(name)
          ? "brown_leather"
          : "worn_planks";
  let lum = m.color.r * 0.25 + m.color.g * 0.6 + m.color.b * 0.15;
  let col = new T.Color().setScalar(0.32 + Math.min(1.6, lum * 2.5));
  if (key === "brown_leather") col.multiplyScalar(2.8);
  if (key === "pine_bark") col.multiplyScalar(0.57);
  projectUV(geo, key === "pine_bark" ? 1.75 : key === "worn_planks" ? 2.7 : 2);
  return surface(key, col);
}
function roads() {
  let g = new T.PlaneGeometry(128, 128, 82, 82);
  g.rotateX(-pi / 2);
  let a = g.attributes.position;
  for (let i = 0; i < a.count; i++) a.setY(i, -0.065 + random() * 0.065);
  g.computeVertexNormals();
  let m = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: scans.muddy_tracks_Diffuse,
    normalMap: scans.muddy_tracks_nor_gl,
    normalScale: new T.Vector2(1.24, 1.24),
    roughnessMap: scans.muddy_tracks_Rough,
    roughness: 0.56,
  });
  m.onBeforeCompile = (sh) => {
    for (let [key, t] of Object.entries({
      grit: scans.brown_mud_rocks_01_Diffuse,
      stoneNorm: scans.brown_mud_rocks_01_nor_gl,
      leaves: scans.forest_ground_05_Diffuse,
      soil: scans.forest_ground_05_Rough,
    })) {
      sh.uniforms[key] = { value: t };
      sh.fragmentShader =
        "uniform sampler2D " + key + ";\n" + sh.fragmentShader;
    }
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <map_fragment>",
        `
vec2 land=(vMapUv-.5)*128.;
vec2 coord=vec2(land.x,-land.y-16.);
float gr=clamp(texture2D(grit,land*.032).g*3.7,.0,1.);
float distRoad=min(abs(coord.x),min(abs(coord.y-9.+abs(coord.x)*.76),abs(coord.y+43.-abs(coord.x)*1.03)));
float border=smoothstep(1.,4.7,distRoad+gr*1.3);
vec2 tc=land/12.;
vec3 mud=texture2D(map,tc).rgb;
vec3 stones=texture2D(grit,land/8.5).rgb;
vec3 woods=texture2D(leaves,land/8.).rgb;
vec3 albedo=mix(mud,stones,.29+.32*border);
albedo=mix(albedo,woods,border*smoothstep(.12,.5,gr)*.87);
float y=dot(albedo,vec3(.3,.6,.1));
diffuseColor.rgb=mix(vec3(y),albedo,.32)*1.68;
`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `
float puddles=(1.-border*.85)*smoothstep(.09,.21,texture2D(grit,land/26.).r);
float roughnessFactor=mix(.37+texture2D(roughnessMap,tc).g*.56,.21,puddles);
`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `
vec3 mapN=mix(texture2D(normalMap,tc).xyz,texture2D(stoneNorm,land/8.5).xyz,border*.7)*2.-1.;
mapN.xy*=1.08-.88*puddles;
normal=normalize(tbn*mapN);
`,
      )
      .replace(
        "#include <opaque_fragment>",
        `
outgoingLight+=vec3(.071,.095,.12)*puddles*pow(max(0.,dot(normal,normalize(vec3(.18,.56,.82)))),7.);
#include <opaque_fragment>`,
      );
  };
  let o = new T.Mesh(g, m);
  o.position.z = -16;
  o.receiveShadow = true;
  s.add(o);
}
let rain,
  mist = [],
  storm,
  torch;
function weather() {
  let c = new T.BufferGeometry(),
    ps = [];
  for (let i = 0; i < 730; i++) {
    let x = R(44) - 22,
      y = R(14),
      z = R(42) - 20;
    ps.push(x, y, z, x + 0.08, y - 0.43, z + 0.04);
  }
  c.setAttribute("position", new T.Float32BufferAttribute(ps, 3));
  rain = new T.LineSegments(
    c,
    new T.LineBasicMaterial({
      color: 0xbdcbd1,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
    }),
  );
  s.add(rain);
  let canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  let a = canvas.getContext("2d");
  for (let i = 0; i < 480; i++) {
    let x = R(400) + 56,
      y = R(45) + 42,
      r = R(40) + 4,
      g = a.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "#c7d5df18");
    g.addColorStop(1, "#bec8d300");
    a.fillStyle = g;
    a.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  let tex = new T.CanvasTexture(canvas);
  for (let i = 0; i < 8; i++) {
    let o = new T.Mesh(
      new T.PlaneGeometry(25, 9),
      new T.MeshBasicMaterial({
        map: tex,
        opacity: 0.095,
        transparent: true,
        depthWrite: false,
      }),
    );
    o.rotation.x = -pi / 2;
    o.position.set(R(34) - 17, 0.69, R(24) - 14);
    s.add(o);
    mist.push(o);
  }
  torch = new T.PointLight(0xb1d0ee, 6, 7);
  s.add(torch);
  storm = new T.DirectionalLight(0xb4cee5, 0);
  storm.position.set(8, 18, -13);
  s.add(storm);
}
function atmosphere(dt) {
  rain.position.set(p.x + Math.sin(time * 2) * 0.29, -((time * 11) % 7), p.z);
  torch.position.set(p.x, 2.6, p.z + 1.3);
  storm.intensity =
    Math.max(0, Math.sin(time * 0.64) - 0.991) *
    135 *
    (0.8 + 0.7 * Math.sin(time * 49));
  mist.forEach((m, i) =>
    m.position.set(
      p.x + ((time * 0.74 + i * 13) % 46) - 23,
      0.65,
      p.z + ((i * 7.31) % 25) - 16,
    ),
  );
}
function outfit(o) {
  let h = size(o).y,
    coat = new T.Group(),
    waist = new T.BufferGeometry(),
    coords = [],
    uv = [],
    idx = [];
  for (let j = 0; j <= 4; j++)
    for (let i = 0; i <= 24; i++) {
      let a = 0.38 + (i / 24) * (2 * pi - 0.76),
        rw = [0.45, 0.33, 0.29, 0.42, 0.28][j],
        y = [0.36, 0.78, 1.02, 1.44, 1.57][j];
      coords.push(
        Math.sin(a) * rw,
        y + (j === 0 ? 0.075 * Math.sin(i * 18) : 0),
        Math.cos(a) * rw * 0.72 - 0.06 - (j === 0 ? 0.16 : 0),
      );
      uv.push(i / 24, j / 4);
      if (j && i) {
        let k = j * 25 + i;
        idx.push(k - 26, k - 1, k, k - 26, k, k - 25);
      }
    }
  waist.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  waist.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  waist.setIndex(idx);
  waist.computeVertexNormals();
  let leather = surface("brown_leather", new T.Color(1.18, 1.16, 1.17));
  let jacket = new T.Mesh(waist, leather);
  jacket.castShadow = true;
  coat.add(jacket);
  let cape = new T.Mesh(
    new T.CylinderGeometry(0.24, 0.49, 0.29, 16, 1, true, 0.47, 5.4),
    leather,
  );
  cape.position.set(0, 1.47, -0.02);
  cape.scale.z = 0.76;
  coat.add(cape);
  let beard = mesh(new T.IcosahedronGeometry(0.16, 1), 0x332d2a, true);
  beard.position.set(0, 1.62, 0.117);
  beard.scale.set(1, 0.94, 0.79);
  coat.add(beard);
  let brim = mesh(
    new T.CylinderGeometry(0.47, 0.48, 0.043, 22),
    0x1e1b19,
    true,
  );
  brim.position.set(0, 1.914, 0);
  brim.rotation.x = 0.1;
  coat.add(brim);
  let hat = new T.Mesh(
    new T.CylinderGeometry(0.205, 0.237, 0.265, 17),
    leather,
  );
  hat.position.set(0, 2.018, 0);
  hat.rotation.x = 0.1;
  coat.add(hat);
  let belt = new T.Mesh(
    new T.CylinderGeometry(0.331, 0.34, 0.107, 15),
    leather,
  );
  belt.position.set(0, 0.997, -0.025);
  belt.scale.z = 0.83;
  coat.add(belt);
  for (let i = 0; i < 9; i++) {
    let b = mesh(
      new T.CylinderGeometry(0.019, 0.021, 0.123, 5),
      0x927454,
      true,
    );
    b.position.set(
      (i - 4) * 0.066,
      1.25 + i * 0.035,
      -0.339 + 0.006 * (i - 4) ** 2,
    );
    b.rotation.z = 0.46;
    coat.add(b);
  }
  coat.scale.setScalar(h / 2.15);
  o.add(coat);
  o.userData.coat = coat;
}
const samples = {},
  playing = {};
let steps = 0,
  ambient;
function wind() {
  if (!ambient && samples.rain) {
    ambient = audio.createBufferSource();
    ambient.buffer = samples.rain;
    ambient.loop = true;
    let v = audio.createGain();
    ambient.connect(v);
    v.connect(audio.destination);
    ambient.v = v;
    ambient.start();
  }
  if (ambient) ambient.v.gain.value = muted || document.hidden ? 0 : 0.22;
}
document.addEventListener("visibilitychange", wind);

function samplesReady() {
  if (!audio || samples.started) return;
  samples.started = true;
  for (let [k, d] of Object.entries(sounds))
    audio
      .decodeAudioData(Uint8Array.from(atob(d), (c) => c.charCodeAt(0)).buffer)
      .then((b) => (samples[k] = b))
      .catch(() => {});
}
function play(name, gain = 0.32, rate = 1) {
  if (!audio || muted || !samples[name] || time - playing[name] < 0.075) return;
  playing[name] = time;
  let o = audio.createBufferSource(),
    v = audio.createGain();
  o.buffer = samples[name];
  o.playbackRate.value = rate;
  v.gain.value = gain;
  o.connect(v);
  v.connect(audio.destination);
  o.start();
}
function flame(x, z, h = 1, c = "#ff8229") {
  let a = glow(c, 2.6);
  a.position.set(x, h, z);
  s.add(a);
  fires.push(a);
  let b = glow("#ffc988", 0.82);
  b.position.set(x, h, z);
  s.add(b);
}
function scene() {
  roads();
  s.fog = new T.FogExp2(0x18212a, 0.0086);
  place(0, 5.9, -7.6, 5, 0.45);
  place("wild-west-blacksmith", 4.3, 7.9, 5, -0.42);
  place("chuck-wagon-campfire", 3, -9, 14, 1);
  place(12, 3.6, 10, 14, -0.8);
  place("low-poly-campfire", 1.45, 0, 15);
  place(21, 6, 12, 2, -0.3);
  place("village-chapel", 8, 0, -54);
  place(3, 7, 30, -25);
  place("enemy-spawn-portal", 5, -31, -24);
  for (let [x, z] of [
    [-4, 7.6],
    [4.5, 7.8],
    [-3, 14],
    [4, 13],
    [10, 8],
    [-10, 10],
    [4, -51],
    [-4, -51],
    [26, -19],
    [32, -18],
  ]) {
    place(18, 1.04, x, z, 0.3, "Barrel");
    place(18, 1.28, x + 1, z - 0.34, -0.25, "Crate_Stack");
    flame(x, z, 1.22);
  }
  flame(0, 15, 1.28);
  for (let [x, z] of [
    [-3, 2],
    [3, 2],
    [-10, -2],
    [10, -2],
    [0, -32],
    [-37, -12],
    [38, -12],
  ]) {
    place("spooky-dead-trees", 3.8, x, z, random() * 5, "DeadTree_Bent");
    flame(x, z, 2.25, "#ff7317");
  }
  for (let i = 0; i < 130; i++) {
    let x = random() * 104 - 52,
      z = (i % 2 ? 30 : -62) + random() * 3;
    if (i >= 75) {
      x = (i % 2 ? 49 : -49) + random() * 3;
      z = random() * 98 - 64;
    }
    place(
      20,
      3 + random() * 8,
      x,
      z,
      random() * 6,
      i % 2 ? "Boulder_Cluster" : "Butte_Red",
    );
  }
  for (let i = 0; i < 720; i++) {
    let x = random() * 94 - 47,
      z = random() * 88 - 59;
    if (
      Math.abs(x) < 3 ||
      Math.hypot(x, z - 9) < 12 ||
      Math.abs(z - 9 + Math.abs(x) * 0.78) < 2 ||
      sites.some(([a, b]) => Math.hypot(a - x, b - z) < 9)
    )
      continue;
    let a = random(),
      turn = random() * 6;
    if (a < 0.2) {
      if (z < -26)
        place(
          "low-poly-graveyard-tombstones",
          0.7 + random() * 1.65,
          x,
          z,
          turn,
          ["Cross_Tall", "Headstone_Rounded", "Slab_Cracked"][i % 3],
        );
      else if (x < 0)
        place(
          "low-poly-pine-set",
          1.7 + random() * 3.1,
          x,
          z,
          turn,
          "Pine_Bushy",
        );
      else place(23, 1.4 + random() * 2.1, x, z, turn, "Saguaro_Tall");
    } else if (a < 0.27)
      place(
        "spooky-dead-trees",
        2 + random() * 2.5,
        x,
        z,
        turn,
        "DeadTree_Tall",
      );
    else if (a < 0.52)
      place(20, 0.15 + random() * 1.3, x, z, turn, "Boulder_Small");
    else if (a < 0.72)
      place(8, 0.34 + random() * 0.52, x, z, turn, "Yucca_Small");
    else place(8, 0.38 + random() * 0.48, x, z, turn, "DryGrass_Tall");
  }
  for (let i = 0; i < 90; i++) {
    let a = random() * 6.28,
      x = Math.sin(a) * (4 + random() * 8),
      z = 9 + Math.cos(a) * (4 + random() * 8);
    if (i % 4 === 0) place(8, 0.4, x, z, a, "Yucca_Small");
    else place(20, 0.05 + random() * 0.15, x, z, a, "Boulder_Small");
  }
  for (let i = 0; i < 180; i++) {
    let x = random() * 78 - 39,
      z = random() * 74 - 54;
    if (Math.hypot(x, z - 9) < 6) continue;
    place(
      8,
      0.28 + random() * 0.54,
      x,
      z,
      random() * 6,
      i % 2 ? "DryGrass_Tall" : "DeadShrub_Gnarled",
    );
  }
  for (let [x, z] of [
    [-10, -4],
    [17, -4],
    [-21, -14],
    [22, -12],
    [2, -36],
    [-3, -16],
    [2, -48],
    [-26, -21],
    [12, -31],
    [-1, 6],
  ]) {
    place(23, 0.43, x, z, random() * 5, "CowSkull");
    place("spooky-dead-trees", 1.12, x + 0.8, z - 0.4, 0.28, "DeadTree_Stump");
  }
  for (let i = 0; i < 27; i++) {
    let a = (pi * 2 * i) / 27,
      x = 11 * Math.sin(a),
      z = -43 + 10 * Math.cos(a);
    place(
      "low-poly-graveyard-tombstones",
      1.6 + random(),
      x,
      z,
      random() * 1.2,
      i % 2 ? "Cross_Tall" : "Headstone_Rounded",
    );
  }
  for (let [x, z] of sites)
    for (let i = 0; i < 5; i++) {
      let a = (i * pi) / 2.5,
        b = x + 9 * Math.cos(a),
        d = z + 9 * Math.sin(a);
      place(20, 0.9, b, d, a, "Boulder_Small");
      i % 2 === 0 && flame(b, d, 1.13, "#99836c");
    }
  for (let i = 0; i < 3; i++) {
    let o = new T.PointLight(0xff8031, 40, 8, 1.7);
    s.add(o);
    lamps.push(o);
  }
  batch();
  let c = new T.BufferGeometry(),
    ps = [];
  for (let i = 0; i < 1100; i++) ps.push(R(90) - 45, R(5), R(88) - 60);
  c.setAttribute("position", new T.Float32BufferAttribute(ps, 3));
  let embers = new T.Points(
    c,
    new T.PointsMaterial({
      color: 0x9b9b9b,
      size: 0.042,
      transparent: true,
      opacity: 0.39,
    }),
  );
  ornaments.push(embers);
  s.add(embers);
}
function ring(p, rad, color, th = 0.05) {
  let o = mesh(new T.RingGeometry(rad - th, rad, 64), color);
  o.rotation.x = -pi / 2;
  o.position.copy(p);
  o.position.y = 0.045;
  s.add(o);
  return o;
}
function glow(col, scale) {
  let c = document.createElement("canvas");
  c.width = c.height = 64;
  let a = c.getContext("2d"),
    g = a.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "white");
  g.addColorStop(0.3, "#ffffff70");
  g.addColorStop(1, "#ffffff00");
  a.fillStyle = g;
  a.fillRect(0, 0, 64, 64);
  let o = new T.Sprite(
    new T.SpriteMaterial({
      map: (glow.map ??= new T.CanvasTexture(c)),
      color: col,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  o.scale.setScalar(scale);
  return o;
}
function label(content, cls = "tag") {
  let e = document.createElement("div");
  e.className = cls;
  e.innerHTML = content;
  ui("marks").append(e);
  return e;
}
function project(e, v, y = 0, edge = false) {
  let p = v.clone();
  p.y += y;
  p.project(cam);
  let x = ((p.x + 1) * W) / 2,
    z = ((1 - p.y) * H) / 2;
  if (edge) {
    x = clamp(x, 78, W - 78);
    z = clamp(z, Math.min(H * 0.49, W < 850 ? 201 : 268), H - 130);
    if (x < 165 && z > H - 198) z = H - 198;
    if (H < 500 && x < 160) {
      x = 190;
      z = H - 136;
    }
  }
  e.style.left = x + "px";
  e.style.top = z + "px";
}
function displayModel(o, el, face = false) {
  let scene = new T.Scene(),
    c = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 40);
  scene.add(sky.clone(), o);
  let light = new T.DirectionalLight(0xffe0aa, 2.5);
  light.position.set(3, 3, 4);
  scene.add(light);
  if (face) {
    c.position.set(0.35, 1.48, 2);
    c.lookAt(0, 1.58, 0);
    c.zoom = 2.32;
  } else {
    c.position.set(0, 7, 1.5);
    c.lookAt(0, 0, 0);
    c.left = -3;
    c.right = 3;
    c.zoom = 4.2 / Math.max(size(o).x, size(o).z);
  }
  c.updateProjectionMatrix();
  let cvs = document.createElement("canvas");
  cvs.width = face ? 180 : 600;
  cvs.height = face ? 180 : 200;
  r.setSize(cvs.width, cvs.height);
  r.render(scene, c);
  cvs.getContext("2d").drawImage(r.domElement, 0, 0);
  el.append(cvs);
  scene.remove(o);
  remove(o);
  resize();
}
function resize() {
  W = innerWidth;
  H = innerHeight;
  zoom = Math.min(W / 17, H / 17);
  cam.left = -W / zoom / 2;
  cam.right = -cam.left;
  cam.top = H / zoom / 2;
  cam.bottom = -cam.top;
  cam.updateProjectionMatrix();
  r.setSize(W, H);
  r.setPixelRatio(Math.min(devicePixelRatio, innerHeight < 550 ? 1.3 : 1.6));
}
const saddle = label("", "saddle");
saddle.onclick = () => command("horse");
function rigHorse(h) {
  h.updateMatrixWorld(true);
  let root = h.getObjectByName("Horse") || h.children[0],
    joints = [];
  for (let side of ["L", "R"])
    for (let front of [true, false]) {
      let group = new T.Group(),
        leg = new T.Group();
      let bones = (
        front
          ? ["Forearm", "FrontCannon", "FrontFetlock", "FrontHoof"]
          : ["Thigh", "Gaskin", "HindCannon", "HindFetlock", "HindHoof"]
      )
        .map((n) => h.getObjectByName(n + "_" + side))
        .filter(Boolean);
      if (bones.length < 3) continue;
      let top = box(bones[0]).getCenter(new V()),
        knee = box(bones[1]).getCenter(new V());
      root.add(group);
      group.position.copy(root.worldToLocal(top));
      group.updateMatrixWorld(true);
      group.add(leg);
      leg.position.copy(group.worldToLocal(knee));
      leg.updateMatrixWorld(true);
      group.attach(bones[0]);
      for (let b of bones.slice(1)) leg.attach(b);
      joints.push({ group, leg, side, front });
    }
  h.userData.joints = joints;
}
function strideHorse(h, u) {
  for (let b of h.userData.joints) {
    let cycle =
      time * (u.gallop ? 15 : 10) +
      (b.front ? 0 : Math.PI) +
      (b.side === "L" ? Math.PI : 0);
    let mag = u.ride && u.moving ? (u.gallop ? 0.58 : 0.38) : 0;
    b.group.rotation.x = Math.sin(cycle) * mag;
    b.leg.rotation.x =
      (b.front ? 1 : -1) * Math.max(0, Math.cos(cycle)) * mag * 0.86;
  }
}
let gait = { value: 0 },
  walk = { value: 0 },
  mounted = { value: 0 };
function character() {
  hero = new T.Group();
  body = model("cowboy", 2.15);
  mount = model(4, 2.42);
  hero.add(body);
  s.add(hero, mount);
  mount.position.set(-3.3, 0, 11.4);
  rigHorse(mount);
  body.traverse((m) => {
    if (!m.isMesh) return;
    m.material = m.material.clone();
    let bb = m.geometry.boundingBox,
      mid = (bb.min.x + bb.max.x) * 0.5;
    m.material.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
float y=dot(diffuseColor.rgb,vec3(.3,.6,.1));
diffuseColor.rgb=mix(vec3(y),diffuseColor.rgb,.19);`,
      );
      sh.uniforms.mounted = mounted;
      sh.uniforms.gait = gait;
      sh.uniforms.walk = walk;
      sh.vertexShader =
        "uniform float mounted;uniform float gait;uniform float walk;\n" +
        sh.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
float ht=(position.y - ${bb.min.y.toFixed(5)})/${(bb.max.y - bb.min.y).toFixed(5)};
float sx=position.x - ${mid.toFixed(5)};
transformed.x+=mounted*sign(sx)*max(0.,1.-ht*2.4)*.28;
transformed.z+=mounted*.17*sin(3.14*clamp(ht*2.3,0.,1.));
transformed.z+=sign(sx)*sin(gait)*walk*0.32*max(0.,1.-ht*2.3);
transformed.y+=abs(sin(gait))*walk*.08*max(0.,1.-ht*3.);
if(sx<-.25 && ht>.4 && ht<.74){transformed.z+=max(0.,.70-ht)*1.55;transformed.y+=max(0.,.65-ht)*.72;}`,
        );
    };
  });
  halo = ring(p, 0.67, 0xeee3cf, 0.019);
  halo.material.opacity = 0.38;
}
function notify(t) {
  ui("toast").textContent = t;
  toastTime = 2.3;
}
function sound(freq = 220, len = 0.1, vol = 0.08, noise = false) {
  if (muted || !audio) return;
  let a = audio,
    n = a.currentTime,
    g = a.createGain(),
    o;
  if (noise) {
    o = a.createBufferSource();
    let b = a.createBuffer(1, Math.floor(len * a.sampleRate), a.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
    o.buffer = b;
    let f = a.createBiquadFilter();
    f.frequency.value = freq;
    o.connect(f);
    f.connect(g);
  } else {
    o = a.createOscillator();
    o.frequency.setValueAtTime(freq, n);
    o.frequency.exponentialRampToValueAtTime(freq * 0.5, n + len);
    o.connect(g);
  }
  g.gain.setValueAtTime(vol, n);
  g.gain.exponentialRampToValueAtTime(0.0001, n + len);
  g.connect(a.destination);
  o.start(n);
  o.stop(n + len);
}
function effect(o, life, fn) {
  s.add(o);
  fx.push({ o, t: life, life, fn });
}
function burst(pos, col, n = 10) {
  for (let i = 0; i < n; i++) {
    let o = mesh(new T.OctahedronGeometry(0.045 + R(0.09)), col),
      v = pt(R(4) - 2, R(4) - 2, 1 + R(2));
    o.position.copy(pos);
    effect(o, 0.35 + R(0.26), (u, dt) => {
      o.position.addScaledVector(v, dt);
      v.y -= dt * 9;
      o.scale.setScalar(1 - u);
    });
  }
}
function trace(a, b, col) {
  let o = mesh(new T.CylinderGeometry(0.033, 0.055, a.distanceTo(b), 6), col);
  o.position.lerpVectors(a, b, 0.5);
  o.quaternion.setFromUnitVectors(pt(0, 0, 1), b.clone().sub(a).normalize());
  effect(o, 0.16, (u) => (o.material.opacity = 1 - u));
}
function wave(v, rad, col) {
  effect(ring(v, rad, col, 0.22), 0.34, (u, dt, o) => {
    o.scale.setScalar(0.2 + u);
    o.material.opacity = 1 - u;
  });
}
let W,
  H,
  zoom,
  hero,
  body,
  mount,
  halo,
  time = 0,
  audio,
  muted = false,
  held = false,
  aim = null,
  joy = null,
  p = pt(0, 9),
  toastTime = 0;
const onPages = location.hostname === "jorrrek.github.io";
const endpoint = onPages
  ? "wss://igrovaya.tailcedbea.ts.net/play"
  : (location.protocol === "https:" ? "wss://" : "ws://") +
    location.host +
    "/play";
const modeLabel = document.createElement("button");
function mode(text) {
  modeLabel.textContent = text;
}
let offline = location.protocol === "file:" || location.search.includes("solo"),
  socket,
  sim,
  local,
  st,
  my,
  who,
  selected = 0,
  menu = "",
  pending = [],
  lastInput = "",
  lastSent = 0,
  lastSave = "",
  ticker = 0,
  prev = 0;
const other = new Map(),
  warn = new Map(),
  piles = new Map(),
  wp = label(""),
  parts = [],
  villagers = [],
  isTouch = matchMedia("(pointer:coarse)").matches;
function send(data) {
  if (socket?.readyState === 1) socket.send(JSON.stringify(data));
}
function sync(v) {
  st = v;
  my = st.players.find((o) => o.id === st.self);
  pending.push(...st.events);
}
let retries = 0,
  backoff,
  watch;
function connect() {
  if (offline) {
    mode("Соло · Отряд");
    sim = realm();
    let f;
    try {
      f = JSON.parse(localStorage.nfall2 || "null") || undefined;
    } catch {}
    local = sim.add("me", f);
    sync(sim.snapshot(local));
  } else {
    mode("Подключение…");
    const ws = (socket = new WebSocket(endpoint));
    const initial = setTimeout(() => {
      if (!my) lost();
    }, 5000);
    let last = Date.now();
    function lost() {
      if (socket !== ws) return;
      socket = null;
      clearInterval(watch);
      clearTimeout(initial);
      ws.close();
      if (onPages && !my) {
        offline = true;
        connect();
        notify("Сервер недоступен. Играешь соло. Повторить — Отряд");
        return;
      }
      mode("Нет связи");
      const sec = Math.min(10, 2 ** Math.min(4, retries++));
      menu = "lost";
      modal(
        "Восстанавливаю связь",
        "<p>Повторное подключение через " +
          sec +
          " с. Сервер хранит место в отряде 30 секунд. Мир продолжает жить.</p>" +
          btn("Перезагрузить", "reconnect") +
          btn("Одиночная игра", "solo"),
      );
      clearTimeout(backoff);
      backoff = setTimeout(connect, sec * 1000);
    }
    watch = setInterval(() => {
      if (Date.now() - last > 12000) lost();
    }, 2000);
    ws.onopen = () => {
      if (socket === ws) send({ key: sessionStorage.nightSession });
    };
    ws.onmessage = (e) => {
      if (socket !== ws) return;
      last = Date.now();
      let v = JSON.parse(e.data);
      if (v.key) {
        sessionStorage.nightSession = v.key;
        return;
      }
      clearTimeout(initial);
      if (!my || retries) mode("В сети · Отряд");
      if (retries) {
        close();
        lastInput = "";
        retries = 0;
        notify("Соединение восстановлено");
      }
      sync(v);
    };
    ws.onclose = lost;
  }
}
function cmd(a, id) {
  if (!my) return;
  if (offline) {
    sim.act(local, a, id);
    sync(sim.snapshot(local));
    sim.clear();
    persist();
    if (menu) showEvents();
  } else send({ a, id });
}
function persist() {
  let b = JSON.stringify(local.f);
  if (b !== lastSave) {
    try {
      localStorage.nfall2 = b;
      lastSave = b;
    } catch {}
  }
}
function start() {
  document.body.prepend(r.domElement);
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  sun.castShadow = true;
  let n = isTouch ? 1024 : 2048;
  sun.shadow.mapSize.set(n, n);
  Object.assign(sun.shadow.camera, {
    left: -19,
    right: 19,
    top: 19,
    bottom: -19,
    near: 1,
    far: 80,
  });
  sun.shadow.normalBias = 0.027;
  sun.shadow.bias = -0.00024;
  scene();
  character();
  outfit(body);
  weather();
  resize();
  ui("portrait").style.backgroundImage =
    "url(data:image/webp;base64," + portraitData + ")";
  document
    .querySelectorAll("[data-i]")
    .forEach((e) => (e.innerHTML = icons[e.dataset.i]));
  ui("drink").append(document.createElement("b"));
  ui("loading").remove();
  $("main").hidden = false;
  onresize = resize;
  inputs();
  if (onPages) {
    modeLabel.id = "netmode";
    ui("stats").append(modeLabel);
    modeLabel.onclick = () => {
      if (my) command("party");
    };
  }
  connect();
  requestAnimationFrame(frame);
}
function weaponModel(w, preview = false) {
  let k = w.k,
    o = model(
      k > 2 ? "blades" : 15,
      1,
      [
        "Revolver",
        "Rifle_Lever",
        "Shotgun_DoubleBarrel",
        "Sword_1",
        "BattleAxe",
        "Sword_3",
      ][k],
    ),
    g = new T.Group();
  g.add(o);
  if (k > 2) {
    o.rotation.z = k === 4 ? -pi / 2 : pi / 2;
    o.rotation.x = -pi / 2;
  } else o.rotation.x = pi;
  let b = box(g);
  o.position.sub(b.getCenter(new V()));
  let wide = size(g).x,
    scale = [1.03, 1.7, 1.55, 1.65, 1.92, 2.38][k] / wide;
  g.scale.setScalar(scale);
  g.traverse((m) => {
    if (m.isMesh) {
      let n = m.material.name;
      m.geometry = m.geometry.index
        ? m.geometry.toNonIndexed()
        : m.geometry.clone();
      projectUV(m.geometry, k > 2 ? 2 : 1.6);
      m.material = surface(
        /Wood|Leather/.test(n) ? "brown_leather" : "rusty_metal_03",
        new T.Color().setScalar(/Gold|Cream/.test(n) ? 3.9 : 1.6),
      ).clone();
      if (m.material.emissive)
        m.material.emissive
          .set(colors[w.type])
          .multiplyScalar(w.type ? 0.19 : 0.04);
      m.material.metalness = 0.25;
    }
  });
  if (w.type) {
    let d = size(g).z / scale;
    for (let i = 0; i < 2 + w.q; i++) {
      let j = mesh(
        new T.TorusGeometry(
          wide * (k === 0 ? 0.04 : 0.027),
          wide * 0.007,
          5,
          15,
        ),
        colors[w.type],
      );
      j.rotation.y = pi / 2;
      j.position.set(wide * (0.33 - i * 0.055), 0, k < 3 ? -d * 0.2 : 0);
      g.add(j);
    }
    let a = glow(colors[w.type], wide * 0.57);
    a.position.set(wide * 0.34, 0, k < 3 ? -d * 0.23 : 0);
    g.add(a);
  }
  return g;
}
function wear(o, w) {
  let key = w.id + w.type;
  if (o.userData.key === key) return;
  if (o.userData.weapon) {
    o.remove(o.userData.weapon);
    remove(o.userData.weapon);
  }
  let g = weaponModel(w),
    pivot = new T.Group();
  pivot.add(g);
  g.rotation.set(pi / 2, -pi / 2, 0, "YXZ");
  g.position.z = [0.35, 0.46, 0.52, 0.61, 0.68, 0.82][w.k];
  pivot.position.set(-0.38, 1.13, 0.32);
  o.add(pivot);
  o.userData.weapon = pivot;
  o.userData.key = key;
}
function mob(m) {
  let big = m.b >= 0,
    h = (big ? [3.2, 4.4, 4.8] : [1.24, 1.98, 2])[m.k],
    o,
    mixer;
  if (!m.k) {
    o = clone(M.wolf);
    o.scale.multiplyScalar(h / size(o).y);
    mixer = new T.AnimationMixer(o);
    mixer.clipAction(A.Gallop[0]).play();
  } else if (m.k === 1)
    o = big
      ? model("low-poly-orc-brute", h)
      : model("cartoon-zombie-trio", h, "Zombie_Runner");
  else
    o = model(
      "skeleton-enemy-trio",
      h,
      big ? "Skeleton_Knight" : "Skeleton_Warrior",
    );
  if (m.k) {
    o.traverse((n) => {
      if (!n.isMesh) return;
      let key = n.material.name;
      if (
        /Iron|Orc|Bone|Skin|Rubber|Cream|Zombie|Paint|Steel|Cloth|Metal/.test(
          key,
        )
      ) {
        let geo = n.geometry.index
          ? n.geometry.toNonIndexed()
          : n.geometry.clone();
        n.geometry = geo;
        projectUV(geo, 2.75);
        let cloth = /Iron|Steel|Metal/.test(key)
          ? "rusty_metal_03"
          : "brown_leather";
        let gain = /Bone|Cream/.test(key) ? 6 : /Skin/.test(key) ? 3.4 : 1.12;
        n.material = surface(cloth, new T.Color().setScalar(gain)).clone();
        n.material.onBeforeCompile = () => {};
      }
    });
  }
  let c = ["#a6b3bd", "#ad6b4d", "#888098"][m.k];
  o.traverse((a) => {
    if (a.isMesh) {
      a.castShadow = true;
      a.material = a.material.clone();
      if (a.material.emissive && big) {
        a.material.emissive.set(c).multiplyScalar(0.047);
        a.material.color.multiplyScalar(0.72);
      }
    }
  });
  let g = new T.Group();
  g.add(o);
  s.add(g);
  if (big) {
    let a = glow(c, 0.58);
    a.position.set(0, h * 0.73, m.k === 0 ? 2.1 : 0.83);
    g.add(a);
    if (!m.k)
      for (let i of [-1, 1]) {
        let path = new T.CatmullRomCurve3([
          pt(i * 0.27, 1.45, 2.24),
          pt(i * 0.55, 1.18, 2.88),
          pt(i * 0.78, 0.79, 3.28),
          pt(i * 0.66, 0.39, 3.55),
        ]);
        for (let n = 0; n < 5; n++) {
          let a = path.getPoint(n / 5),
            b = path.getPoint((n + 1) / 5),
            d = b.clone().sub(a);
          let horn = mesh(
            new T.CylinderGeometry(
              0.15 - 0.029 * (n + 1),
              0.15 - 0.029 * n,
              d.length() + 0.04,
              7,
            ),
            0xbaa88a,
            true,
          );
          horn.position.lerpVectors(a, b, 0.5);
          horn.quaternion.setFromUnitVectors(pt(0, 0, 1), d.normalize());
          g.add(horn);
        }
      }
  }
  let el = label("", "enemy");
  el.hidden = true;
  return { g, o, h, mixer, el };
}
function projectile(h) {
  let g = new T.Group(),
    col = h.kind === "stone" ? "#ff8b34" : "#b17cff";
  let ball = mesh(new T.IcosahedronGeometry(0.34, 0), col),
    a = glow(col, 1.83);
  g.add(ball, a);
  s.add(g);
  return { g };
}
function remove(o) {
  s.remove(o);
  o.traverse((a) => {
    a.geometry?.dispose();
    a.material?.dispose();
  });
}
let newest = null,
  lastLoot = 0;
const garmentNames = ["Плащ следопыта", "Плащ палача", "Плащ медиума"],
  materialsNames = ["Лунный клык", "Железная кость", "Погребальная печать"],
  benefits = [
    "Дольше защищает рывок",
    "Сильнее связка двух оружий",
    "Приём каждые 4,4 секунды",
  ];
function showEvents() {
  for (let e of pending.splice(0)) {
    if (e.t === "trophy") {
      newest = e.w;
      lastLoot = time;
      ui("found").innerHTML =
        icons[art[e.w.k]] +
        "<div><small>" +
        (e.w.relic ? "РЕЛИКВИЯ" : "НАХОДКА") +
        '</small><b style="color:' +
        colors[e.w.type] +
        '">' +
        e.w.name +
        "</b><br>" +
        base[e.w.k] +
        " · " +
        e.w.dmg +
        " урона</div>";
      sound(530, 0.21);
      setTimeout(() => sound(790, 0.46), 135);
      continue;
    }
    if (e.t === "bounty") {
      notify("Округ зачищен · +120 монет · +10 руды · +1 талант");
      toastTime = 6;
      continue;
    }
    if (e.t === "loaded") {
      play("drawKnife1", 0.23, 1.27);
      continue;
    }
    if (e.t === "evade" && e.p === my.id) {
      play("swish_3", 0.46, 0.54);
      burst(p, colors[my.w.type], 9);
      continue;
    }
    if (e.t === "combo") {
      play("impactMetal_heavy_001", 0.33, 0.59);
      burst(pt(e.x, e.z, 1), colors[my.w.type], 14);
      continue;
    }
    if (e.t === "note") {
      if (menu) {
        ui("toast").style.opacity = 1;
        setTimeout(() => (ui("toast").style.opacity = 0), 1700);
      }
      notify(e.text);
      sound(680, 0.25);
      continue;
    }
    if (dist(e, p) > 24) continue;
    let a = pt(e.x, e.z, 1),
      c = colors[e.c],
      self = e.p === my.id;
    if (e.t === "cut") {
      play("chop", 0.58, 0.8 + R(0.28));
      burst(a, c, 12);
      if (self) {
        kick = 0.102;
        freeze = 0.055;
      }
    }
    if (e.t === "hit") {
      burst(a, c, 4);
      let t = label(e.n, "dmg");
      t.style.cssText = "font:22px s;color:" + c;
      let m = new T.Group();
      a.x += R(0.9) - 0.45;
      effect(m, 0.62, (u) => {
        project(t, a, 1 + u * 1.5);
        t.style.opacity = 1 - u * u;
        if (u >= 1) t.remove();
      });
      if (e.c === 4) wave(a, 3.6, c);
    }
    if (e.t === "line") {
      let b = pt(e.ex, e.ez, 1);
      a.y = e.riding ? 2 : 1.15;
      trace(a, b, c);
      if (e.p && e.muzzle) {
        sound(170, 0.18, self ? 0.21 : 0.055);
        sound(1800, 0.23, self ? 0.27 : 0.06, true);
        if (self) kick = 0.04;
      }
    }
    if (e.t === "swing") play("swish_3", 0.63, 0.92 + R(0.22));
    if (e.t === "block") {
      play("impactMetal_heavy_001");
      burst(a, 0xffffbb, 7);
      sound(1090, 0.12);
    }
    if (e.t === "voice")
      play(
        ["wolfman", "ogre1", "shade2"][e.k],
        e.big ? 0.55 : 0.29,
        e.big ? 0.67 : 0.97,
      );
    if (e.t === "impact") {
      play(
        e.kind === "bite"
          ? "bite-small"
          : e.kind === "slam"
            ? "giant1"
            : "swish_3",
        0.43,
        0.79,
      );
      sound(e.kind === "spell" ? 300 : 90, 0.3, 0.2);
      sound(680, 0.3, 0.22, true);
      if (e.kind === "slam") burst(a, "#f6a66d", 22);
      if (e.kind === "spell") burst(a, "#b97aff", 12);
    }

    if (e.t === "kill") {
      burst(a, 0xbc977a, 18);
      if (e.b >= 0) {
        if (toastTime < 4) notify(sites[e.b][2] + " повержен");
        sound(1060, 0.61, 0.15);
        if (selected === e.b)
          selected =
            st.mobs.slice(0, 3).find((i) => !i.dead && !st.f.marks[i.b])?.b ??
            3;
      }
    }
    if (e.t === "hurt" && self) {
      play("chop", 0.6, 0.83);
      sound(96, 0.36, 0.22);
      $("main").animate(
        [{ boxShadow: "inset 0 0 95px #f32421aa" }, { boxShadow: "none" }],
        350,
      );
    }
  }
}
let kick = 0,
  freeze = 0;
function swing(o, u) {
  let v = o.userData.weapon,
    w = u.w,
    a = u.strike;
  let melee = w.k > 2;
  v.rotation.order = "YXZ";
  v.position.z = 0.32;
  v.rotation.x = melee ? -0.54 : Math.min(0, -u.cd * 0.3);
  v.rotation.y = u.ride ? u.face - u.horse.face : 0;
  if (!a || !melee) {
    o.userData.lastTip = null;
    return;
  }
  let t = clamp((a.age - a.wind) / a.span, 0, 1),
    state = blade(a, t);
  v.rotation.y = state.yaw;
  if (a.age < a.wind) {
    let q = a.age / a.wind;
    v.rotation.x = -0.54 - 0.38 * Math.sin(q * pi);
    v.rotation.y -= a.side * 0.69 * Math.sin(q * pi);
  } else {
    v.rotation.x = t === 1 ? -0.4 : 0;
    v.position.z += state.thrust;
    let angle = u.face + state.yaw;
    let tip = pt(
      u.x -
        0.38 * Math.cos(u.face) +
        0.32 * Math.sin(u.face) +
        Math.sin(angle) * state.tip,
      u.z +
        0.38 * Math.sin(u.face) +
        0.32 * Math.cos(u.face) +
        Math.cos(angle) * state.tip,
      1.13,
    );
    if (o.userData.lastTip && t < 1)
      trace(o.userData.lastTip, tip, colors[w.type]);
    o.userData.lastTip = tip;
  }
}
function renderWorld(dt) {
  samplesReady();
  wind();
  atmosphere(dt);
  steps -= dt;
  if (my.moving && steps <= 0) {
    steps = my.ride ? 0.18 : 0.33;
    play(
      my.ride ? "footstep_wood_000" : "footstep_grass_000",
      0.23,
      0.64 + R(0.13),
    );
  }

  let alpha = 1 - Math.exp(-dt * (offline ? 55 : 18));
  p.lerp(pt(my.x, my.z), dist(p, my) > 3 ? 1 : alpha);
  cam.position.copy(p).add(pt(0, 26, 31));
  cam.lookAt(p);
  if (kick > 0) {
    cam.position.x += Math.sin(time * 156) * kick;
    cam.position.y += Math.cos(time * 121) * kick;
    kick = Math.max(0, kick - dt * 0.72);
  }
  cam.updateMatrixWorld();
  sun.position.copy(p).add(pt(-21, 9, 25));
  sun.target.position.copy(p);
  for (let u of st.players) {
    let mine = u.id === my.id,
      b = mine ? { g: hero, o: body, h: mount } : other.get(u.id);
    if (!b) {
      let g = new T.Group(),
        o = model("cowboy", 2.15),
        h = model(4, 2.42),
        el = label("", "mate");
      outfit(o);
      g.add(o);
      rigHorse(h);
      g.position.set(u.x, 0, u.z);
      s.add(g, h);
      b = { g, o, h, el };
      other.set(u.id, b);
      el.onclick = () => panel("party");
    }
    let { g, o, h, el } = b;
    g.position.lerp(pt(u.x, u.z), alpha);
    if (mine) g.position.copy(p);
    g.visible = dist(u, p) < 26;
    g.rotation.y = u.face;
    h.visible = dist(p, u.horse) < 21;
    h.position.lerp(
      pt(u.horse.x, u.horse.z),
      dist(h.position, u.horse) > 2.5 ? 1 : alpha,
    );
    if (u.ride) {
      h.position.copy(g.position);
      g.rotation.y = u.horse.face;
    }
    h.rotation.y = u.horse.face;
    if (h.visible) strideHorse(h, u);
    if (mine) {
      let gap = dist(u, u.horse);
      saddle.style.display = !u.ride && gap < 5 ? "" : "none";
      saddle.textContent =
        gap <= 2.45 ? (isTouch ? "В седло" : "E  В седло") : "Твой конь";
      project(saddle, h.position, 2.64);
    }
    o.rotation.z = u.down ? pi / 2 : 0;
    o.userData.coat.rotation.x = u.ride
      ? 0.27
      : u.moving
        ? 0.14 + 0.038 * Math.sin(time * 11)
        : 0.03;
    o.position.y = u.down
      ? 0.45
      : (u.ride ? 1 : 0) + (u.moving ? 0.1 * Math.abs(Math.sin(time * 11)) : 0);
    h.rotation.x = u.ride && u.moving ? 0.036 * Math.sin(time * 16) : 0;
    wear(o, u.w);
    if (o.userData.style !== u.outfit) {
      let cloth = o.userData.coat.children;
      for (let n of [0, 1]) {
        let obj = cloth[n];
        if (!obj.userData.base) obj.userData.base = obj.material;
        if (obj.material !== obj.userData.base) obj.material.dispose();
        obj.material = obj.userData.base;
        if (u.outfit) {
          obj.material = obj.material.clone();
          obj.material.color
            .set(["", "#50d7dc", "#d35734", "#b780ff"][u.outfit])
            .multiplyScalar(5);
          obj.material.emissive
            .set(["", "#076469", "#651609", "#41196a"][u.outfit])
            .multiplyScalar(0.48);
        }
      }
      o.userData.style = u.outfit;
    }

    swing(o, u);
    if (el) {
      el.textContent =
        u.name + " · " + (u.down ? "✚ " + Math.ceil(u.down) : u.hp + " ♥");
      el.style.display = g.visible ? "" : "none";
      project(el, g.position, u.ride ? 3.6 : 2.55);
    }
    if (u.dash > 0 && g.visible) burst(g.position, 0x75ffdf, 2);
  }
  for (let [id, b] of other)
    if (!st.players.some((u) => u.id === id)) {
      s.remove(b.g, b.h);
      b.el.remove();
      other.delete(id);
    }
  mounted.value = my.ride ? 1 : 0;
  walk.value = my.moving && !my.ride ? 1 : 0;
  gait.value = time * 13;
  halo.position.set(p.x, 0.06, p.z);
  for (let m of st.mobs) {
    let b = (enemies[m.id] ??= mob(m)),
      { g, o, h, mixer, el } = b;
    g.visible = !m.dead && dist(m, p) < 24;
    el.style.display = g.visible ? "" : "none";
    if (!g.visible) continue;
    g.position.lerp(pt(m.x, m.z), dist(m, g.position) > 4 ? 1 : alpha);
    g.rotation.y = m.rot;
    let state = m.pose || "",
      u = state ? 1 - m.remain / m.duration : 0;
    let v = Math.sin(u * pi * 0.5),
      stride = m.moving ? Math.sin(time * 10) : 0;
    o.rotation.x = (m.recovery > 0 ? 0.19 : 0) + 0.025 * Math.sin(time * 4);
    o.rotation.z = stride * 0.075;
    o.rotation.y = 0;
    o.position.set(0, Math.abs(stride) * 0.12, 0);
    if (mixer) {
      mixer.update(m.moving ? dt * (m.b >= 0 ? 0.69 : 1.2) : 0);
      for (let j = 1; j < g.children.length; j++) {
        let obj = g.children[j];
        obj.userData.anchor ??= obj.position.clone();
        obj.position
          .copy(obj.userData.anchor)
          .applyEuler(o.rotation)
          .add(o.position);
      }
    }
    if (state === "coil") {
      o.rotation.x = 0.22 * v;
      o.position.z = -0.7 * v;
      o.position.y = -0.13 * v;
    }
    if (state === "rush") {
      o.position.y = Math.sin(pi * u) * 1.14;
      o.rotation.x = -0.26 * Math.cos(pi * u);
    }
    if (state === "bite") {
      o.rotation.x = -0.39 * v;
      o.position.z = -0.36 * v;
    }
    if (state === "twist") {
      o.rotation.y = -1.48 * v;
      o.rotation.z = 0.3 * v;
    }
    if (state === "whirl") {
      o.rotation.z = -0.35;
      o.position.z = 0.65;
    }
    if (state === "slam") {
      o.rotation.x = -0.55 * v;
      o.position.y = 0.52 * v;
    }
    if (state === "summon" || state === "draw") {
      o.position.y = (state === "summon" ? 0.89 : 0.05) * v;
      o.rotation.x = -0.3 * v;
    }
    if (state === "vanish") {
      o.position.y = -h * v;
    }
    if (m.recovery > 0 && m.k === 1) o.rotation.x = (0.4 * m.recovery) / 0.55;
    if (mixer)
      for (let j = 1; j < g.children.length; j++)
        g.children[j].position
          .copy(g.children[j].userData.anchor)
          .applyEuler(o.rotation)
          .add(o.position);
  }
  for (let h of st.hazards) {
    let b = warn.get(h.id);
    if (!b) {
      b = projectile(h);
      warn.set(h.id, b);
    }
    b.g.position.set(h.x, 0.89, h.z);
    b.g.rotation.y = time * 9;
  }
  for (let [id, b] of warn)
    if (!st.hazards.some((h) => h.id === id)) {
      remove(b.g);
      warn.delete(id);
    }
  st.nodes.forEach((a, i) => {
    if (!loot[i]) {
      let o = model("mana-crystal-nodes", 1.32, "ManaNode_Blue"),
        g = glow("#dfd7c5", 0.75);
      g.position.set(a.x, 0.94, a.z);
      s.add(g, o);
      o.position.set(a.x, 0, a.z);
      loot[i] = { o, g };
    }
    let { o, g } = loot[i];
    o.visible = g.visible = !a.cd && dist(a, p) < 24;
    g.position.y = 0.88 + 0.15 * Math.sin(time * 3 + i);
  });
  for (let a of st.piles)
    if (!piles.has(a.id)) {
      let o = model(18, 1, "Sack_Grain");
      o.position.set(a.x, 0, a.z);
      let g = glow("#ffd771", 3);
      g.position.set(a.x, 1, a.z);
      s.add(g, o);
      piles.set(a.id, { o, g });
    }
  for (let [id, b] of piles)
    if (!st.piles.some((a) => a.id === id)) {
      s.remove(b.o, b.g);
      piles.delete(id);
    }
  for (let chunk of terrain.children) {
    let sphere = chunk.geometry.boundingSphere;
    chunk.visible =
      dist(p, sphere.center) <
      sphere.radius + Math.hypot(cam.right, cam.top * 1.35) + 4;
  }
  fires.sort((a, b) => dist(a.position, p) - dist(b.position, p));
  fires.forEach((a, i) => {
    a.scale.setScalar(1.7 + 0.23 * Math.sin(time * 11 + i));
    if (i < 3) {
      let l = lamps[i];
      l.position.lerp(a.position, 0.28);
      l.color.copy(a.material.color);
      l.intensity =
        (a.material.color.b > 0.3 ? 6 : 17) + Math.sin(time * 9 + i) * 1.5;
    }
  });
  ornaments[0].position.y = Math.sin(time) * 0.5;
  showEvents();
  for (let i = fx.length - 1; i >= 0; i--) {
    let f = fx[i];
    f.t -= dt;
    f.fn(Math.min(1, 1 - f.t / f.life), dt, f.o);
    if (f.t <= 0) {
      remove(f.o);
      fx.splice(i, 1);
    }
  }
}
const btn = (text, a, id = "") =>
  '<button data-a="' + a + '" data-id="' + id + '">' + text + "</button>";
function modal(title, html) {
  held = false;
  aim = null;
  clearJoy();
  ui("modal").hidden = false;
  $("article").innerHTML =
    btn(icons.xmark, "close") + "<h2>" + title + "</h2>" + html;
}
function close() {
  menu = "";
  ui("modal").hidden = true;
}
const funds = () =>
    "<small>" +
    icons.gem +
    " " +
    myFunds().ore +
    " РУДЫ　 " +
    icons.coins +
    " " +
    myFunds().gold +
    " МОНЕТ</small>",
  myFunds = () => st.f;
let inspected = "",
  art = ["fire", "carbine", "shot", "sword", "ax", "great"];
const relic = [
  "",
  "Лунный след · рывок через 1,03 с",
  "Зуб горы · +38% урона вблизи",
  "Месса · приём лечит союзников рядом",
];
function detail(g, full = false) {
  return (
    '<div><b style="color:' +
    colors[g.type] +
    '">' +
    g.name +
    "</b><small>" +
    base[g.k] +
    " · " +
    tiers[g.q] +
    " · " +
    mods[g.type] +
    "</small><span>" +
    g.dmg +
    (g.k === 2 ? " × 2–5" : "") +
    " урона　" +
    g.rate +
    " с　" +
    g.range +
    " м" +
    (full
      ? "<br>Приём — " +
        skills[g.k] +
        "<br>" +
        desc[g.type] +
        (g.relic ? "<br>✦ " + relic[g.relic] : "")
      : "") +
    "</span></div>"
  );
}
function crafting(f) {
  return (
    "<h2>Мастерская</h2>" +
    garmentNames
      .map((name, i) => {
        let have = f.styles.includes(i + 1);
        return (
          '<div class="item"><div><b>' +
          name +
          "</b><small>" +
          benefits[i] +
          "</small>" +
          (have
            ? "Изготовлен"
            : materialsNames[i] +
              " · " +
              f.parts[i] +
              "/1　Лунная руда · " +
              f.ore +
              "/4") +
          "</div>" +
          btn(
            have ? (f.outfit === i + 1 ? "Снять" : "Надеть") : "Сшить",
            "craft",
            i + 1,
          ) +
          "</div>"
        );
      })
      .join("")
  );
}
function panel(k, refresh = false) {
  if (!refresh) play("drawKnife1", 0.16, 0.78);
  if (!my) return;
  let scroll = refresh ? $("article").scrollTop : 0;
  menu = k;
  let f = st.f,
    w = my.w;
  if (k === "bag") {
    if (!refresh) inspected = "";

    let g = f.bag.find((j) => j.id === inspected) || w;
    let preview =
      g.id === w.id
        ? "В руках"
        : st.market.some((l) => l.w.id === g.id)
          ? "На рынке"
          : btn("Взять в руки", "use", g.id) +
            (g.id === f.spare ? "В запасе" : btn("В запас", "spare", g.id));
    if (
      !f.stored &&
      g.id !== w.id &&
      !st.market.some((l) => l.w.id === g.id) &&
      dist(my, my.horse) < 2.45
    )
      preview += btn("Убрать в седло", "saddle", g.id);
    modal(
      "Седельная сумка",
      funds() +
        (f.stored
          ? "<p>В седле · " +
            f.stored.name +
            " " +
            btn("Забрать", "saddle") +
            "</p>"
          : "") +
        '<div class="columns"><div class="inventory">' +
        f.bag
          .map(
            (j) =>
              '<button data-a="inspect" data-id="' +
              j.id +
              '" class="' +
              (j === g ? "chosen" : "") +
              '">' +
              icons[art[j.k]] +
              "<div>" +
              j.name +
              (j.id === w.id ? " ✓" : j.id === f.spare ? "  ·  Запас" : "") +
              "<small>" +
              base[j.k] +
              " · " +
              mods[j.type] +
              "</small></div></button>",
          )
          .join("") +
        '</div><div class="sheet"><div id="preview"></div>' +
        detail(g, true) +
        "<p>" +
        preview +
        "</p></div></div>" +
        "<p>Уровень " +
        f.lv +
        "　Опыт " +
        f.xp +
        "/100　Очки талантов " +
        f.skill +
        "<br>Здоровье " +
        my.max +
        "　Бонус урона " +
        (f.focus || 0) * 6 +
        "%　Смерти " +
        f.deaths +
        "</p>" +
        (f.skill
          ? btn("Здоровье +15", "heart") + btn("Урон +6%", "focus")
          : "") +
        btn("Торговля", "shop") +
        btn("Управление", "help") +
        crafting(f),
    );
    displayModel(weaponModel(g, true), ui("preview"));
  }
  if (k === "shop") {
    let ok = town(my);
    modal(
      "Лавка и рынок",
      funds() +
        (ok
          ? "<p>Зачарование заменит эффект оружия в руках. Можно потерять редкие чары. Урон основы останется прежним.</p>" +
            btn("Чары · 5 руды + 15 мон.", "charm") +
            btn("Тоник · 2 руды", "brew") +
            btn("Снять метки смерти · 3 руды", "clean") +
            btn("Случайное оружие · 50 мон.", "order")
          : "<p>Для сделок вернись в Перекрёсток. Звезда на карте отмечает город.</p>" +
            btn("К городу", "target", "3")) +
        "<p>Оружие в руках • " +
        w.name +
        " · " +
        mods[w.type] +
        "</p><small>ПРИЛАВОК ИГРОКОВ</small>" +
        (st.market.length
          ? st.market
              .map(
                (l) =>
                  '<div class="item">' +
                  detail(l.w, true) +
                  "<div>" +
                  l.name +
                  "<br>" +
                  (ok
                    ? btn(
                        l.owner === my.id ? "Снять" : "Купить · " + l.cost,
                        l.owner === my.id ? "cancel" : "buy",
                        l.w.id,
                      )
                    : l.cost + " мон.") +
                  "</div></div>",
              )
              .join("")
          : "<p>Лотов пока нет. " +
            (offline
              ? "Для обмена с друзьями запусти сервер."
              : "Можно выставить запасное оружие.") +
            "</p>") +
        (ok
          ? "<small>ЗАПАСНОЕ ОРУЖИЕ</small>" +
            f.bag
              .filter(
                (g) => g.id !== w.id && !st.market.some((l) => l.w.id === g.id),
              )
              .map(
                (g) =>
                  '<div class="item">' +
                  detail(g) +
                  "<div>" +
                  (offline
                    ? ""
                    : btn(
                        "На рынок · " +
                          (30 + g.q * 15 + (g.type >= 4 ? 25 : 0)),
                        "sell",
                        g.id,
                      )) +
                  btn("Сдать · " + (12 + g.q * 8), "retire", g.id) +
                  "</div></div>",
              )
              .join("")
          : "") +
        btn("Обновить", "shop") +
        crafting(f),
    );
  }
  if (k === "party") {
    modal(
      "Отряд",
      offline
        ? onPages
          ? "<p>Одиночная охота. Прогресс сохраняется в этом браузере. В общем мире у тебя отдельный герой. Если сервер недоступен, ты вернёшься в соло.</p>" +
            btn("Войти в общий мир", "online") +
            btn("Правила", "help")
          : "<p>Одиночная охота. Для совместной игры открой серверную версию из комплекта Nightfall.</p>" +
            btn("Правила", "help")
        : "<p>Все видят одних и тех же врагов. Вступившие в отряд могут спасать друг друга. Останься у павшего на 1,5 секунды. Отряд действует до отключения.</p>" +
            (my.team
              ? "<small>ТЫ В ОТРЯДЕ</small>"
              : btn("Вступить в отряд", "join")) +
            st.players
              .map(
                (u) =>
                  '<div class="item"><div>' +
                  u.name +
                  " · ур. " +
                  u.lv +
                  (u.team ? " · отряд" : "") +
                  "<br>" +
                  u.hp +
                  "/" +
                  u.max +
                  " ♥</div>" +
                  detail(u.w, true) +
                  "</div>",
              )
              .join("") +
            btn("Обновить", "party") +
            (onPages ? btn("Играть соло", "solo") : ""),
    );
  }
  if (k === "chart") {
    modal(
      "Мёртвый округ",
      "<small>БОЛЬШАЯ ОХОТА　 " +
        f.marks.filter(Boolean).length +
        "/3</small><p>Убей трёх разных вожаков. Награда — 120 монет, 10 руды и очко таланта. Завершено кругов — " +
        f.cycle +
        '.</p><canvas id="atlas" width="780" height="439"></canvas>' +
        sites
          .map(
            ([x, z, name, place, hint], i) =>
              '<div class="item"><div><b>' +
              (f.marks[i] ? "✓ " : "") +
              name +
              "</b> · " +
              place +
              "<small>" +
              materialsNames[i] +
              " → " +
              garmentNames[i] +
              "</small><span>Побед " +
              f.wins[i] +
              " · " +
              (st.mobs[i].dead
                ? "Вернётся через " + Math.ceil(st.mobs[i].dead) + " с"
                : "На охоте") +
              "</span></div>" +
              btn("Следить", "target", i) +
              "</div>",
          )
          .join("") +
        btn("Перекрёсток", "target", 3) +
        btn("Правила", "help"),
    );
    radar(true);
  }
  if (k === "help")
    modal(
      "Как играть",
      "<p>Выбери цель на карте M. Двигайся WASD или левым стиком. Подойди к коню у костра. E — сесть или спешиться. Shift в седле — галоп. Конь остаётся на месте, подкова на карте ведёт к нему. Рядом с конём можно убрать в седло запасное оружие через сумку. В сумке I уже есть сабля, револьвер и карабин.</p><p>Зажми пробел или кнопку атаки для стрельбы с автоприцелом. Нажатие на землю задаёт направление огня. Клинок — один взмах на нажатие. Направление задаётся кликом по цели, движением или оттягиванием кнопки удара на телефоне. Удар нужно довести до контакта. Рывок отменяет замах. Shift — рывок с неуязвимостью, Q — приём текущего оружия, F — тоник.</p><p>Нажми R или название оружия для быстрой смены. Выстрел и удар клинком за 3 секунды дают усиленную связку. Уклонение в момент попадания удваивает следующий удар. Перезарядка продолжается и в кобуре.</p><p>Трофеи трёх вожаков нужны для пошива плащей в лавке. Каждый меняет одно свойство героя. Новые участники усиливают босса. Он восстановится, если все покинут бой. За совместную победу разыгрывается один предмет. Выбирай «Нужно» или «Пас».</p><p>После первой смерти выпадет часть руды, со второй добавятся монеты, с третьей — запасное оружие. Любой может подобрать мешок за 100 секунд. Оружие в руках защищено. Победа снимает одну метку смерти. У торговца T можно снять все.</p><p>В одиночной игре меню ставит мир на паузу. На сервере время продолжает идти.</p><p>Иконки Lorc, Delapouite и sbed · Game-icons.net · CC BY 3.0. Изменены цвета и фон.</p>" +
        btn("На охоту", "close"),
    );
  $("article").scrollTop = scroll;
}
function act(a, id) {
  if (a === "inspect") {
    inspected = id;
    panel("bag", true);
    return;
  }
  if (a === "close") return close();
  if (a === "online") return location.replace(location.pathname + "?online");
  if (a === "reconnect") return location.reload();
  if (a === "solo") return (location.search = "solo");
  if (a === "target") {
    selected = +id;
    close();
    notify(
      selected === 3
        ? "Перекрёсток"
        : sites[selected][3] + " · " + sites[selected][2],
    );
    return;
  }
  if (["bag", "shop", "party", "chart", "help"].includes(a)) {
    if (menu === a && a !== "shop" && a !== "party") close();
    else panel(a);
    return;
  }
  cmd(a, id);
  if (menu)
    setTimeout(
      () => {
        if (menu) panel(menu, true);
      },
      offline ? 0 : 190,
    );
}
let bladeTouch, stickAim;
function movement() {
  let dx = joy
      ? joy.dx
      : +!!(keys.KeyD || keys.ArrowRight) - !!(keys.KeyA || keys.ArrowLeft),
    dz = joy
      ? joy.dy
      : +!!(keys.KeyS || keys.ArrowDown) - !!(keys.KeyW || keys.ArrowUp);
  return !ui("modal").hidden
    ? {}
    : {
        x: dx,
        z: dz,
        aim: !!(aim || stickAim),
        ax: stickAim ? stickAim.x : aim ? aim.x - p.x : 0,
        az: stickAim ? stickAim.z : aim ? aim.z - p.z : 0,
        fire: !!(held || keys.Space),
      };
}
function feed(force = false) {
  let i = movement();
  if (offline) sim.input(local, i);
  else {
    let j = JSON.stringify(i);
    if (force || lastInput !== j || time - lastSent > 0.2) {
      send({ i });
      lastInput = j;
      lastSent = time;
    }
  }
}
function command(a) {
  if (!my) return;
  if (["party", "shop", "chart", "bag", "help"].includes(a)) return act(a);
  if (!menu) {
    feed(true);
    if (a === "swap") {
      play("drawKnife1", 0.36);
      if (my.w.k < 3)
        notify(
          isTouch
            ? "Направь взмах жестом от кнопки удара"
            : "Укажи цель мышью · один клик — один взмах",
        );
    }
    if (a === "roll") play("cloth1", 0.52);
    cmd(a === "horse" ? "ride" : a);
  }
}
function shoot() {
  command("fire");
}
function clearJoy() {
  joy = null;
  ui("stick").style.cssText = "";
  $("#stick div").style.transform = "";
}
function inputs() {
  window.addEventListener(
    "pointerdown",
    () => {
      audio ??= new AudioContext();
      audio.resume();
    },
    { capture: true },
  );
  onkeydown = (e) => {
    if (e.repeat) return;
    audio ??= new AudioContext();
    keys[e.code] = 1;
    if (e.code === "Space" && ui("modal").hidden) shoot();
    if (e.code === "Escape") close();
    let a = {
      KeyR: "swap",
      KeyT: "shop",
      KeyP: "party",
      KeyM: "chart",
      KeyF: "drink",
      KeyE: "horse",
      KeyI: "bag",
      KeyQ: "ult",
      ShiftLeft: "roll",
      ShiftRight: "roll",
      KeyB: "bag",
      KeyH: "help",
    }[e.code];
    if (a === "ult" && mouse && !held && !menu) {
      point(mouse);
      command(a);
      aim = null;
    } else if (a) command(a);
  };
  onkeyup = (e) => delete keys[e.code];
  onblur = () => {
    bladeTouch = stickAim = null;
    for (let k in keys) delete keys[k];
    held = false;
    aim = null;
    clearJoy();
  };
  $("article").onclick = (e) => {
    let b = e.target.closest("button");
    if (b) act(b.dataset.a, b.dataset.id);
  };
  ui("modal").onclick = (e) => {
    if (e.target === ui("modal")) close();
  };
  for (let a of ["horse", "roll", "bag", "party", "shop", "chart", "drink"])
    ui(a).onpointerdown = (e) => command(a);
  ui("found").onclick = () => {
    if (newest) {
      inspected = newest.id;
      panel("bag", true);
    }
  };
  ui("weapon").onclick = () => command("swap");
  ui("map").onclick = () => act("chart");
  ui("quest").onclick = () => act("chart");
  ui("vote").onclick = (e) => {
    let b = e.target.closest("button");
    if (b) act(b.dataset.a, b.dataset.id);
  };
  ui("mute").onclick = () => {
    muted = !muted;
    ui("mute").innerHTML = icons[muted ? "volume-xmark" : "volume-high"];
  };
  let finger, mouse;
  for (let id of ["fire", "ult"])
    ui(id).onpointerdown = (e) => {
      if (e.pointerType !== "mouse" && my?.w.k >= 3) {
        bladeTouch = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          action: id,
        };
        return;
      }
      if (id === "ult") return command("ult");
      held = true;
      finger = e.pointerId;
      aim = null;
      shoot();
    };
  function point(e) {
    let ray = new T.Raycaster();
    ray.setFromCamera(
      { x: (2 * e.clientX) / W - 1, y: 1 - (2 * e.clientY) / H },
      cam,
    );
    aim = ray.ray.intersectPlane(new T.Plane(pt(0, 0, 1), -1.15), new V());
  }
  r.domElement.onpointerdown = (e) => {
    if (e.pointerType !== "mouse" && e.clientX < W * 0.56) {
      joy = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      ui("stick").style.cssText =
        "display:block;zoom:1;left:" +
        (joy.x - 56) +
        "px;top:" +
        (joy.y - 56) +
        "px";
    } else {
      held = true;
      finger = e.pointerId;
      point(e);
      shoot();
    }
  };
  onpointermove = (e) => {
    if (e.pointerType === "mouse") mouse = e.target === r.domElement ? e : null;
    if (bladeTouch?.id === e.pointerId) {
      let x = e.clientX - bladeTouch.x,
        z = (e.clientY - bladeTouch.y) * 1.3;
      if (Math.hypot(x, z) > 7) stickAim = { x, z };
      return;
    }
    if (joy?.id === e.pointerId) {
      joy.dx = e.clientX - joy.x;
      joy.dy = e.clientY - joy.y;
      let k = Math.max(1, Math.hypot(joy.dx, joy.dy) / 39);
      $("#stick div").style.transform =
        "translate(" + joy.dx / k + "px," + joy.dy / k + "px)";
    } else if (held && aim && finger === e.pointerId) point(e);
  };
  onpointercancel = onpointerup = (e) => {
    if (bladeTouch?.id === e.pointerId) {
      if (e.type === "pointerup") command(bladeTouch.action);
      bladeTouch = stickAim = null;
    }
    if (joy?.id === e.pointerId) clearJoy();
    if (finger === e.pointerId) {
      held = false;
      aim = null;
    }
  };
}
const atlasArt = new Image();
atlasArt.src = "data:image/webp;base64," + mapData;
function radar(full = false) {
  let canvas = ui(full ? "atlas" : "map"),
    a = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  function uv(x, z) {
    return [0.5 + x * 0.00815, 0.667 + z * 0.0108];
  }
  let [cx, cy] = uv(p.x, p.z),
    span = 0.25;
  let left = full ? 0 : cx - span / 2,
    top = full ? 0 : cy - span * 0.89,
    wide = full ? 1 : span,
    tall = full ? 1 : span * 1.78;
  function point(x, z, edge = false) {
    let [u, v] = uv(x, z),
      X = ((u - left) / wide) * w,
      Y = ((v - top) / tall) * h;
    if (!full && edge) {
      let dx = X - w * 0.5,
        dy = Y - h * 0.5,
        k = Math.min(1, 126 / (Math.hypot(dx, dy) || 1));
      X = w * 0.5 + k * dx;
      Y = h * 0.5 + k * dy;
    }
    return [X, Y];
  }
  a.fillStyle = "#362d26";
  a.fillRect(0, 0, w, h);
  if (atlasArt.complete && atlasArt.width)
    a.drawImage(
      atlasArt,
      (-left * w) / wide,
      (-top * h) / tall,
      w / wide,
      h / tall,
    );
  if (!full) {
    a.fillStyle = "#18151869";
    a.fillRect(0, 0, w, h);
  }
  function dot(x, z, c, r, edge = false) {
    let [u, v] = point(x, z, edge);
    a.fillStyle = c;
    a.strokeStyle = "#161514";
    a.lineWidth = 2;
    a.beginPath();
    a.arc(u, v, r, 0, 7);
    a.fill();
    a.stroke();
  }
  function caption(x, z, label, mark) {
    let [u, v] = point(x, z, true);
    a.font = full ? "20px s" : "26px r";
    a.textAlign = "center";
    let d = a.measureText(label).width;
    if (full) {
      a.fillStyle = mark ? "#701b10ee" : "#241d17dd";
      a.fillRect(u - d / 2 - 10, v + 11, d + 20, 32);
      a.fillStyle = "#fff5dd";
      a.fillText(label, u, v + 34);
    } else {
      a.fillStyle = mark ? "#fff6d0" : "#e3d1ab";
      a.strokeStyle = "#211711";
      a.lineWidth = 4;
      a.strokeText(label, u, v + 8);
      a.fillText(label, u, v + 8);
    }
  }
  for (let n of st.nodes)
    if (!n.cd) dot(n.x, n.z, full ? "#4c6969" : "#bde5dc", 3);
  sites.forEach(([x, z, name], i) =>
    caption(x, z, full ? name : st.mobs[i].dead ? "×" : "☠", i === selected),
  );
  caption(0, 9, full ? "Перекрёсток" : "★", selected === 3);
  for (let b of st.piles) dot(b.x, b.z, "#ff9f32", 7, true);
  if (!my.ride) {
    let [u, v] = point(my.horse.x, my.horse.z, true);
    a.save();
    a.translate(u, v);
    for (let size of [10, 5]) {
      a.lineWidth = size;
      a.strokeStyle = size === 10 ? "#231711" : "#fff7d6";
      a.beginPath();
      a.arc(0, 0, 9, -0.7, 3.84);
      a.stroke();
    }
    a.restore();
  }
  for (let u of st.players) if (u.id !== my.id) dot(u.x, u.z, "#84e8d7", 7);
  let [X, Y] = point(my.x, my.z);
  a.save();
  a.translate(X, Y);
  a.rotate(-my.face);
  a.fillStyle = "#fff";
  a.strokeStyle = "#1a1716";
  a.lineWidth = 3;
  a.beginPath();
  a.moveTo(0, 14);
  a.lineTo(-10, -11);
  a.lineTo(0, -6);
  a.lineTo(10, -11);
  a.closePath();
  a.fill();
  a.stroke();
  a.restore();
  if (!full) {
    a.fillStyle = "#fff4de";
    a.font = "bold 20px r";
    a.textAlign = "center";
    a.fillText("С", 150, 29);
    a.strokeStyle = "#ffd19066";
    a.lineWidth = 2;
    a.beginPath();
    a.arc(150, 150, 138, 0, 7);
    a.stroke();
  } else
    canvas.onclick = (e) => {
      let b = canvas.getBoundingClientRect(),
        x = ((e.clientX - b.left) / b.width) * w,
        y = ((e.clientY - b.top) / b.height) * h;
      let targets = [...sites, [0, 9]]
        .map(([u, v], i) => {
          let [sx, sy] = point(u, v);
          return { i, d: Math.hypot(x - sx, y - sy) };
        })
        .sort((a, b) => a.d - b.d);
      if (targets[0].d < 91) act("target", targets[0].i);
    };
}
let lastHud = -1,
  lastRegion = "",
  regionTime = 0,
  lastWeapon = "",
  lastRoll = "";
function hud() {
  let f = st.f,
    w = my.w;
  $("#hp div").style.width = (my.hp / my.max) * 100 + "%";
  $("#hp span").textContent = my.hp + " / " + my.max;
  ui("lvl").textContent = "УР. " + f.lv;
  ui("xp").style.background =
    "linear-gradient(90deg,#50dbca " + f.xp + "%,#594437 0)";
  $("#stats b").textContent = offline ? "Охотник" : my.name;
  let region = town(my)
    ? "Перекрёсток"
    : p.z < -28
      ? "Мёртвый приход"
      : p.x < -8
        ? "Волчья падь"
        : p.x > 8
          ? "Пепельный рудник"
          : "Сухая долина";
  if (region !== lastRegion) {
    lastRegion = region;
    regionTime = time;
    $("#location div").textContent = region;
  }
  ui("location").style.opacity = time - regionTime > 4 || my.combat > 0 ? 0 : 1;
  let m = selected === 3 ? { x: 0, z: 9 } : st.mobs[selected],
    d = dist(m, p),
    name = selected === 3 ? "Перекрёсток" : sites[selected][2];
  $("#quest b").textContent = name;
  $("#quest small").textContent = selected === 3 ? "ПОСЕЛЕНИЕ" : "РОЗЫСК";
  let heading = ["В", "ЮВ", "Ю", "ЮЗ", "З", "СЗ", "С", "СВ"][
    (Math.round((Math.atan2(m.z - p.z, m.x - p.x) * 4) / pi) + 8) % 8
  ];
  $("#quest span").textContent = m.dead
    ? "Возрождение · " + Math.ceil(m.dead) + " с"
    : heading + "  ·  " + Math.ceil(d) + " м";
  $("#quest i").innerHTML = icons[["wolf", "orc", "lich", "camp"][selected]];
  ui("quest").style.opacity = my.combat > 0 ? "0" : "1";
  ui("menu").style.opacity = my.combat > 0 ? ".45" : "1";
  ui("quest").style.pointerEvents = my.combat > 0 ? "none" : "auto";
  if (lastWeapon !== w.id) {
    lastWeapon = w.id;
    ui("fire").innerHTML = icons[art[w.k]];
    ui("fire").setAttribute("aria-label", w.k < 3 ? "Огонь" : "Удар");
    ui("ult").innerHTML =
      icons[["burst", "rifle", "bullets", "spin", "slam", "slice"][w.k]];
  }
  ui("toast").style.opacity = toastTime > 0 ? 1 : 0;
  ui("weapon").firstChild.textContent = w.name;
  ui("weapon").firstChild.style.color = colors[w.type];
  let spare = f.bag.find((g) => g.id === f.spare);
  $("section").textContent =
    (my.counter > 0
      ? "Контрудар ×2"
      : my.load
        ? "Перезарядка " + my.load.toFixed(1)
        : base[w.k] + (w.k < 3 ? "  " + my.ammo + "/" + [6, 4, 2][w.k] : "")) +
    (spare ? "　⇄　" + base[spare.k] + (isTouch ? "" : " [R]") : "");
  ui("found").hidden = !newest || time - lastLoot > 5.5;
  ui("hint").hidden = !!f.hunts || time > 17 || my.combat > 0 || !town(my);
  ui("hint").textContent = isTouch
    ? "Веди стик слева · цель на карте"
    : "WASD — движение   /   M — выбрать цель   /   H — правила";

  $("#drink b").textContent = f.tonics;
  for (let [k, v] of [
    ["roll", my.ride ? my.gallop : my.roll],
    ["ult", my.ult],
    ["drink", my.flask],
  ]) {
    let el = ui(k),
      em = el.querySelector("em");
    if (v > 0) {
      em ??= el.appendChild(document.createElement("em"));
      em.textContent = v.toFixed(1);
    } else em?.remove();
  }
  ui("fire").style.opacity = my.w.k >= 3 && my.cd > 0 ? ".62" : "1";
  ui("horse").classList.toggle("active", my.ride);
  let gap = dist(my, my.horse);
  ui("horse").setAttribute(
    "aria-label",
    my.ride
      ? "Слезть"
      : gap <= 2.45
        ? "В седло"
        : "Конь " + Math.ceil(gap) + " м",
  );
  ui("roll").setAttribute("aria-label", my.ride ? "Галоп" : "Рывок");
  ui("horse").style.setProperty("--energy", my.horse.stamina + "%");

  ui("down").textContent = my.down
    ? "Падение • " +
      Math.ceil(my.down) +
      " с　" +
      (my.rev ? "Тебя поднимают…" : "")
    : "";
  ui("crew").innerHTML = offline
    ? ""
    : st.players
        .filter((u) => u.team && u.id !== my.id)
        .slice(0, 5)
        .map((u) => u.name + "　" + u.hp + " ♥")
        .join("<br>");
  let roll = st.rolls.find((r) => r.ids.includes(my.id) && !(my.id in r.votes)),
    key = roll ? roll.id + Math.ceil(roll.left) : "";
  if (key !== lastRoll) {
    lastRoll = key;
    ui("vote").innerHTML = roll
      ? roll.w.name +
        " · " +
        base[roll.w.k] +
        " · " +
        mods[roll.w.type] +
        " · " +
        Math.ceil(roll.left) +
        " с<br>" +
        btn("Нужно", "need", roll.id) +
        btn("Пас", "pass", roll.id)
      : "";
  }
  radar();
}
function frame(t) {
  let dt = Math.min(0.09, (t - prev) / 1000);
  prev = t;
  if (my) {
    time += dt;
    toastTime -= dt;
    if (!offline || !menu) {
      feed();
      if (offline) {
        if (freeze > 0) freeze -= dt;
        else ticker += dt;
        while (ticker >= 1 / 30) {
          sim.tick(1 / 30);
          ticker -= 1 / 30;
        }
        sync(sim.snapshot(local));
        sim.clear();
        persist();
      }
      renderWorld(dt);
      if (!menu) r.render(s, cam);
      if (time - lastHud > 0.055) {
        hud();
        lastHud = time;
      }
    }
  }
  requestAnimationFrame(frame);
}
