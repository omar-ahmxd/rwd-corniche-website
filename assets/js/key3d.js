/* RWD — the key, in the round
   A real key in front of the lens rather than a drawing sliding across the
   sheet. It starts close to the eye, low and to the right with its bow half
   turned to you, travels away into the keyhole in true perspective, seats,
   and turns. hero.js owns the timeline and knows where the hole is; this
   module owns the object and the camera, and draws a frame when asked.

   The camera is set so the plane of the ink sheet maps one unit to one CSS
   pixel with the origin at the centre of the screen, so a point on the door
   and a point on the page are the same point. The door is the plane z=0: the
   key is clipped behind it, which is what makes it go *into* the hole.

   If WebGL is missing or three.js never arrives, window.rwdKey is never
   marked ok and hero.js plays the flat SVG key instead. */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const api = { ok: false };
window.rwdKey = api;

/* The same beats as the flat key in hero.js, in ms from the moment the sheet
   is on screen. */
const IN    = [600, 2000];     // from the eye to the lock
const TURN  = [2150, 2700];    // a quarter turn, clockwise as you hold it
const OPEN  = 2750;            // the opening starts, and the key goes with it
const SPLIT = 0.85;            // of the travel, how much is the approach; the rest is sliding home

/* A long-ish lens: enough perspective to read as near and far, not so much
   that the key bends as it comes past. */
const FOV = 30;

/* The bow is drawn a fifth up about (52,52), as it is on the flat key. */
const BOW = 1.2;

/* In the hand, the bow sits low and to the right with its face half turned
   to the eye. At the lock the key is nearly square to the door; a touch of
   angle is left in so the bow never goes fully edge-on. */
const D0 = new THREE.Vector3(0.62, -0.55, 1).normalize();
const D1 = new THREE.Vector3(0.16, -0.2, 1).normalize();
const ROLL0 = 0.55;

const band = (ms, b) => Math.min(1, Math.max(0, (ms - b[0]) / (b[1] - b[0])));

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
} catch (e) {
  renderer = null;
}

if (renderer) {
  const canvas = renderer.domElement;
  canvas.className = 'kh-3d';
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;

  const door = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

  /* Turned stock is polished; the castings are a little duller. */
  const polished = new THREE.MeshStandardMaterial({
    color: new THREE.Color(1.0, 0.74, 0.32), metalness: 1, roughness: 0.22,
    clippingPlanes: [door],
  });
  const cast = new THREE.MeshStandardMaterial({
    color: new THREE.Color(1.0, 0.72, 0.3), metalness: 1, roughness: 0.36,
    clippingPlanes: [door],
  });

  /* ---- The object ------------------------------------------------------
     Drawn in the flat key's own units — the SVG's 320-wide box, shaft on
     y=52, tip at x=304 — and lifted into 3D: the long axis becomes +Z with
     the tip at the origin, the flat of the key the Y–Z plane, its
     thickness X. The bit hangs toward −Y, so it goes into the slot. */

  const P = (x, y, s = 1) =>
    new THREE.Vector2(304 - (52 + (x - 52) * s), 52 - (52 + (y - 52) * s));
  const P3 = (x, y, s = 1) => {
    const p = P(x, y, s);
    return new THREE.Vector3(0, p.y, p.x);
  };

  /* A flat casting: the shape extruded, bevelled, and turned onto the
     key's plane, centred on it. */
  function casting(shape, depth, bevel) {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8,
      bevelSegments: 3, curveSegments: 12,
    });
    g.rotateY(-Math.PI / 2);
    g.translate(depth / 2, 0, 0);
    return g;
  }

  /* The bow's rim: the outer boundary of four equal circles set 14 out
     from (38,52), placed as the reference key has its lobes. Points run
     counter-clockwise on screen from `from` degrees on the top lobe round
     to `to` degrees on the bottom one. */
  function rim(r, from, to) {
    const c = { x: 38, y: 52 };
    const [C, A, B, D] = [-80, -145, 145, 80].map((t) => ({
      x: c.x + 14 * Math.cos(t * Math.PI / 180),
      y: c.y + 14 * Math.sin(t * Math.PI / 180),
    }));
    const meet = (p, q) => {
      const dx = q.x - p.x, dy = q.y - p.y, dd = Math.hypot(dx, dy);
      const h = Math.sqrt(r * r - dd * dd / 4), mx = p.x + dx / 2, my = p.y + dy / 2;
      const i = { x: mx + h * dy / dd, y: my - h * dx / dd };
      const j = { x: mx - h * dy / dd, y: my + h * dx / dd };
      return Math.hypot(i.x - c.x, i.y - c.y) > Math.hypot(j.x - c.x, j.y - c.y) ? i : j;
    };
    const CA = meet(C, A), AB = meet(A, B), BD = meet(B, D);
    const ang = (k, p) => Math.atan2(p.y - k.y, p.x - k.x);
    const out = [];
    const arc = (k, a0, a1) => {
      while (a1 > a0) a1 -= 2 * Math.PI;
      const n = Math.max(6, Math.ceil((a0 - a1) / (Math.PI / 24)));
      for (let i = out.length ? 1 : 0; i <= n; i++) {
        const t = a0 + (a1 - a0) * i / n;
        out.push({ x: k.x + r * Math.cos(t), y: k.y + r * Math.sin(t) });
      }
    };
    arc(C, from * Math.PI / 180, ang(C, CA));
    arc(A, ang(A, CA), ang(A, AB));
    arc(B, ang(B, AB), ang(B, BD));
    arc(D, ang(D, BD), to * Math.PI / 180);
    return out;
  }

  function bow() {
    const edge = rim(13.7, 28, -28);
    const sh = new THREE.Shape();
    edge.forEach((p, i) => {
      const q = P(p.x, p.y, BOW);
      if (i) sh.lineTo(q.x, q.y); else sh.moveTo(q.x, q.y);
    });
    const curve = (x1, y1, x2, y2, x, y) => {
      const a = P(x1, y1, BOW), b = P(x2, y2, BOW), e = P(x, y, BOW);
      sh.bezierCurveTo(a.x, a.y, b.x, b.y, e.x, e.y);
    };
    /* The tulip neck, out to where the collar covers it. */
    curve(64, 57.6, 76, 56.8, 92, 57);
    const top = P(92, 47, BOW);
    sh.lineTo(top.x, top.y);
    curve(76, 47.2, 64, 46.4, edge[0].x, edge[0].y);
    sh.holes.push(new THREE.Path(rim(9.3, 50, -50).map((p) => P(p.x, p.y, BOW))));
    return casting(sh, 3.2, 0.9);
  }

  /* The scrolls inside the bow, as real tubes rather than a pattern. */
  function scrolls() {
    const runs = [
      [[50, 47], [44, 44], [40, 40], [41, 35], [42, 31], [47, 31], [47, 35]],
      [[50, 57], [44, 60], [40, 64], [41, 69], [42, 73], [47, 73], [47, 69]],
      [[38, 52], [32, 50], [26, 50], [24, 46], [23, 42], [28, 40], [30, 43]],
      [[38, 52], [32, 54], [26, 54], [24, 58], [23, 62], [28, 64], [30, 61]],
    ];
    return runs.map((pts) => {
      const v = pts.map(([x, y]) => P3(x, y, BOW));
      const path = new THREE.CurvePath();
      path.add(new THREE.CubicBezierCurve3(v[0], v[1], v[2], v[3]));
      path.add(new THREE.CubicBezierCurve3(v[3], v[4], v[5], v[6]));
      return new THREE.TubeGeometry(path, 48, 1.3, 8, false);
    });
  }

  function loop() {
    const g = new THREE.TorusGeometry(5.5 * BOW, 1.6 * BOW, 12, 48);
    g.rotateY(Math.PI / 2);
    g.translate(0, 0, P(9.5, 52, BOW).x);
    return g;
  }

  function boss() {
    const g = new THREE.SphereGeometry(3.2 * BOW, 20, 14);
    g.scale(0.75, 1, 1);
    g.translate(0, 0, P(38, 52, BOW).x);
    return g;
  }

  /* The bit, with its notches and the double cross cut through it. */
  function bit() {
    const o = [[246, 56], [296, 56], [296, 70], [290, 70], [290, 76], [296, 76],
      [296, 88], [290, 88], [290, 94], [296, 94], [296, 108], [288, 108], [288, 100],
      [282, 100], [282, 108], [260, 108], [260, 100], [254, 100], [254, 108], [246, 108]];
    const h = [[268, 62], [274, 62], [274, 69], [284, 69], [284, 73], [274, 73],
      [274, 80], [288, 80], [288, 85], [274, 85], [274, 100], [268, 100], [268, 85],
      [254, 85], [254, 80], [268, 80], [268, 73], [258, 73], [258, 69], [268, 69]];
    const sh = new THREE.Shape(o.map(([x, y]) => P(x, y)));
    sh.holes.push(new THREE.Path(h.map(([x, y]) => P(x, y))));
    return casting(sh, 3.4, 0.6);
  }

  /* Shaft and collar turned in one profile: a rounded tip, the shaft, then
     eight ribs, closing off under the neck. */
  function rod() {
    const v = (r, h) => new THREE.Vector2(r, h);
    const pr = [v(0, 0), v(2.6, 0.3), v(4.4, 1.3), v(5.3, 2.8), v(5.5, 4.5),
      v(5.5, 184), v(6.6, 185.2), v(8, 186.5), v(8, 188)];
    for (let i = 0; i < 8; i++) {
      const h = 188 + i * 3.8;
      pr.push(v(7.2, h + 1.3), v(7.2, h + 2.5), v(8, h + 3.8));
    }
    pr.push(v(7.4, 219.6), v(6, 220.4), v(0, 220.8));
    const g = new THREE.LatheGeometry(pr, 48);
    g.rotateX(Math.PI / 2);
    return g;
  }

  const key = new THREE.Group();
  key.add(new THREE.Mesh(rod(), polished));
  [bow(), bit(), loop(), boss(), ...scrolls()].forEach((g) => key.add(new THREE.Mesh(g, cast)));

  /* ---- Light ----------------------------------------------------------
     Metal is only ever what it reflects, so the room matters more than the
     lamps: a soft studio environment for the body of the reflections, and
     one warm key light from the upper left, where the plate is lit from. */
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environment = env;
  const sun = new THREE.DirectionalLight(0xfff0d2, 2.2);
  sun.position.set(-1, 1.4, 1.6);
  const fill = new THREE.DirectionalLight(0xffe2b0, 0.6);
  fill.position.set(1.2, -0.4, 0.8);
  scene.add(sun, fill, key);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000);
  let W = 0, H = 0;

  /* The door plane at one unit to the pixel, origin at the screen centre. */
  function frameTo(g) {
    if (g.vw === W && g.vh === H) return;
    W = g.vw; H = g.vh;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.position.set(0, 0, (H / 2) / Math.tan(FOV / 2 * Math.PI / 180));
    camera.far = camera.position.z * 4;
    camera.updateProjectionMatrix();
  }

  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const basis = new THREE.Matrix4(), spin = new THREE.Quaternion();

  /* Point the key's +Z (tip to bow) along `dir` with its flat upright, then
     roll it about its own axis. */
  function aim(dir, roll) {
    Z.copy(dir).normalize();
    X.crossVectors(UP, Z).normalize();
    Y.crossVectors(Z, X);
    key.quaternion.setFromRotationMatrix(basis.makeBasis(X, Y, Z));
    key.quaternion.premultiply(spin.setFromAxisAngle(Z, roll));
  }

  const hole = new THREE.Vector3(), start = new THREE.Vector3();
  const mouth = new THREE.Vector3(), home = new THREE.Vector3(), dir = new THREE.Vector3();

  function pose(ms, g) {
    const k = g.h / 92;                          // key units to pixels at the door
    key.scale.setScalar(k);
    hole.set(g.cx - g.vw / 2, g.vh / 2 - g.cy, 0);

    /* Eased in as well as out: the key has to be seen close to the eye
       before it goes anywhere, or it reads as arriving from the side. */
    const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2);
    const e = io(band(ms, IN));
    const t = io(band(ms, TURN));

    /* Close to the eye, below and right of the hole, well over half the way
       from the door to the lens — near enough that the bow is the biggest
       thing on the screen. */
    start.set(hole.x + 0.1 * g.vw, hole.y - 0.15 * g.vh, 0.58 * camera.position.z);
    mouth.copy(hole).addScaledVector(D1, 34 * k);      // hovering at the mouth of the lock
    home.copy(hole).addScaledVector(D1, -(118 + 5 * t) * k);  // shaft home; a touch further as it turns

    let roll;
    if (e < SPLIT) {
      const u = e / SPLIT, s = u * u * (3 - 2 * u);
      key.position.copy(start).lerp(mouth, u);
      dir.copy(D0).lerp(D1, s);
      roll = ROLL0 * (1 - s);
    } else {
      key.position.copy(mouth).lerp(home, (e - SPLIT) / (1 - SPLIT));
      dir.copy(D1);
      roll = 0;
    }
    if (e >= 1) key.position.copy(home);
    aim(dir, roll - Math.PI / 2 * t);
  }

  api.start = (host) => {
    host.appendChild(canvas);
    return true;
  };

  api.frame = (ms, g) => {
    if (!g) return;
    const gone = Math.min(1, Math.max(0, (ms - OPEN) / 280));
    const o = Math.min(1, band(ms, IN) / 0.2) * (1 - gone);
    canvas.style.opacity = String(o);
    if (!o) return;
    frameTo(g);
    pose(ms, g);
    renderer.render(scene, camera);
  };

  api.stop = () => {
    canvas.remove();
    key.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    polished.dispose(); cast.dispose(); env.dispose(); pmrem.dispose();
    renderer.dispose();
  };

  /* Compiled now, while the splash is still up, so the first frame of the
     key is not also the frame the shaders build on. */
  renderer.compile(scene, camera);
  api.ok = true;
}
