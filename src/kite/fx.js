// Explosions: fireballs, shock rings, sparks, smoke, ground marks, flying bodies, lightning.
import * as THREE from 'three';
const NOISE = `float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return ns(p)*.55+ns(p*2.1)*.3+ns(p*4.3)*.15;}`;
const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
  BALL = new THREE.IcosahedronGeometry(1, 4);
const VERT = 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const mat = (frag, extra = {}, vert = VERT) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: vert,
    fragmentShader: 'varying vec2 u;uniform float k,s;uniform vec3 c;' + NOISE + frag,
    uniforms: { k: { value: 0 }, s: { value: 0 }, c: { value: new THREE.Color(1, 1, 1) } },
    ...extra,
  });
const ADD = { blending: THREE.AdditiveBlending };
const RING = `void main(){float r=length(u),p=1.-pow(1.-k,2.6),w=.05+.13*(1.-k),d=(r-p*.95)/w;float b=exp(-d*d*(d>0.?9.:1.6));float n=.75+.5*fb(vec3(u*6.,s));gl_FragColor=vec4(mix(c,vec3(1.,.95,.8),smoothstep(.6,1.,b))*1.35*n,b*pow(1.-k,1.3)*step(r,1.));}`;
const MARK = `void main(){float r=length(u),n=fb(vec3(u*4.,s)),e=smoothstep(1.,.45,r+n*.45-.12);float cr=pow(1.-abs(fb(vec3(u*5.,s+9.))*2.-1.),9.);float hot=pow(max(0.,1.-k*1.7),2.);vec3 g=c*(cr*2.6+smoothstep(.75,0.,r)*.5)*hot;gl_FragColor=vec4(g+vec3(.012,.011,.013),e*(1.-smoothstep(.65,1.,k))*.86);}`;
const AIM = `void main(){float r=length(u);float o=smoothstep(.045,.0,abs(r-.965)),f=step(r,k)*.24+smoothstep(.05,0.,abs(r-k))*.7;gl_FragColor=vec4(c*1.5,(o+f)*step(r,1.));}`;
const FIRE = `void main(){float r=length(u);float n=fb(vec3(u*3.4,s*1.3))+.35*fb(vec3(u*8.,s*2.6));float e=smoothstep(1.,.5,r+(n-.6)*.7);float f=smoothstep(.45,.95,n);gl_FragColor=vec4(mix(vec3(1.,.16,.02),vec3(1.,.72,.2),f)*(.35+f*1.7),e*(.3+f*.7)*min(1.,min(k*8.,(1.-k)*5.)));}`;
const HOLE = `void main(){float r=length(u),a=atan(u.y,u.x),sw=fb(vec3(cos(a+s*3.+5./(r+.18))*2.4,sin(a+s*3.+5./(r+.18))*2.4,r*3.-s));float e=smoothstep(1.,.25,r);float rim=exp(-pow((r-.17)/.035,2.));vec3 q=mix(vec3(.02,.1,.6),vec3(.12,.5,1.),smoothstep(.35,.8,sw));gl_FragColor=vec4(q*(pow(sw,3.)*2.6*e)+vec3(1.,.7,.3)*rim*.9,(e*sw*.9+rim)*min(1.,min(k*8.,(1.-k)*9.)));}`;
const FBV = `varying vec3 q,nn,vw;uniform float k,s;${NOISE}void main(){q=position;float n=fb(position*1.7+s+k*.8);vec3 p=position*(.72+n*.62);vec4 m=modelViewMatrix*vec4(p,1.);nn=normalize(normalMatrix*normal);vw=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`;
const FBF = `varying vec3 q,nn,vw;uniform float k,s;uniform vec3 c;${NOISE}void main(){float n=fb(q*2.6+s+vec3(0.,-k*2.2,0.)),f=max(0.,dot(nn,vw)),h=clamp(n*1.25+f*.5-k*1.55,0.,1.);if(n+f*.25<k*1.08)discard;vec3 q2=mix(vec3(.03,.025,.03),c*.85,smoothstep(.12,.55,h));q2=mix(q2,mix(c,vec3(1.,.8,.35),.65)*1.15,smoothstep(.5,.85,h));q2=mix(q2,vec3(1.5,1.3,.95),smoothstep(.88,1.,h));gl_FragColor=vec4(q2,1.);}`;
const PV =
  'attribute float sz;attribute vec4 col;varying vec4 v;uniform float px;void main(){v=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(220.,sz*px/-m.z);}';
class Dots {
  constructor(scene, n, soft) {
    this.n = n;
    this.i = 0;
    this.d = new Float32Array(n * 12);
    const g = (this.g = new THREE.BufferGeometry());
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 4);
    this.sz = new Float32Array(n);
    for (const [k, a, s] of [
      ['position', this.pos, 3],
      ['col', this.col, 4],
      ['sz', this.sz, 1],
    ])
      g.setAttribute(k, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: soft ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: { px: { value: 900 } },
      vertexShader: PV,
      fragmentShader: `varying vec4 v;void main(){float r=length(gl_PointCoord-.5)*2.;float a=${soft ? 'smoothstep(1.,.1,r)' : 'pow(max(0.,1.-r),1.6)'};if(a*v.a<.004)discard;gl_FragColor=vec4(v.rgb,a*v.a*${soft ? '1.' : '.8'});}`,
    });
    const p = new THREE.Points(g, this.m);
    p.frustumCulled = false;
    p.renderOrder = soft ? 4 : 6;
    scene.add(p);
    this.soft = soft;
  }
  // grav: pull down, drag: slows
  put(x, y, z, vx, vy, vz, size, life, c, grav = 0, drag = 1, a = 1) {
    const i = (this.i = (this.i + 1) % this.n),
      o = i * 12,
      d = this.d;
    d[o] = vx;
    d[o + 1] = vy;
    d[o + 2] = vz;
    d[o + 3] = life;
    d[o + 4] = life;
    d[o + 5] = size;
    d[o + 6] = grav;
    d[o + 7] = drag;
    d[o + 8] = a;
    this.pos.set([x, y, z], i * 3);
    this.col[i * 4] = c.r;
    this.col[i * 4 + 1] = c.g;
    this.col[i * 4 + 2] = c.b;
  }
  step(dt) {
    const { d, pos, col, sz } = this;
    for (let i = 0; i < this.n; i++) {
      const o = i * 12;
      if (d[o + 3] <= 0) {
        if (sz[i]) {
          sz[i] = 0;
          col[i * 4 + 3] = 0;
        }
        continue;
      }
      d[o + 3] -= dt;
      const f = Math.exp(-d[o + 7] * dt),
        k = Math.max(0, d[o + 3] / d[o + 4]);
      d[o] *= f;
      d[o + 1] = d[o + 1] * f - d[o + 6] * dt;
      d[o + 2] *= f;
      pos[i * 3] += d[o] * dt;
      pos[i * 3 + 1] += d[o + 1] * dt;
      pos[i * 3 + 2] += d[o + 2] * dt;
      if (pos[i * 3 + 1] < 0.1 && d[o + 6] > 0) {
        pos[i * 3 + 1] = 0.1;
        d[o + 1] *= -0.35;
      }
      sz[i] = d[o + 5] * (this.soft ? 1.6 - k * 0.8 : 0.3 + k * 0.7);
      col[i * 4 + 3] = d[o + 8] * (this.soft ? k * Math.min(1, (1 - k) * 8) : k);
    }
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
  }
}
const rnd = (a, b) => a + Math.random() * (b - a),
  C = (c) => new THREE.Color(c);
export const HUE = {
  nova: C('#ffc65a'),
  meteor: C('#ff6a1c'),
  mini: C('#ff7a22'),
  corpse: C('#ff9a3a'),
  bolt: C('#54b8ff'),
  charged: C('#7a8cff'),
  root: C('#8fe6ff'),
  collapse: C('#6aa6ff'),
  finale: C('#ffe2a0'),
  green: C('#8dff4a'),
  red: C('#ff3a22'),
};
export class Fx {
  constructor(scene, geos, paint) {
    this.scene = scene;
    this.live = [];
    this.pools = {};
    this.sparks = new Dots(scene, 7000);
    this.smoke = new Dots(scene, 900, true);
    this.time = 0;
    for (const [k, n, f, o, ord] of [
      ['ring', 26, RING, ADD, 5],
      ['mark', 44, MARK, {}, 1],
      ['aim', 50, AIM, ADD, 3],
      ['fire', 14, FIRE, ADD, 2],
      ['hole', 3, HOLE, ADD, 3],
    ])
      this.pools[k] = this.pool(n, () => {
        const m = new THREE.Mesh(FLAT, mat(f, o));
        m.renderOrder = ord;
        return m;
      });
    this.pools.ball = this.pool(
      34,
      () =>
        new THREE.Mesh(BALL, mat('', { transparent: false, depthWrite: true, vertexShader: FBV, fragmentShader: FBF })),
    );
    const rock = new THREE.IcosahedronGeometry(1, 1),
      hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.6, 0.5) });
    this.pools.met = this.pool(16, () => new THREE.Mesh(rock, hot));
    this.pools.shot = this.pool(
      5,
      () => new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.1, 0.7) })),
    );
    this.pools.orbit = this.pool(3, () => new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: 0 })));
    this.lights = [0, 1, 2].map(() => {
      const l = new THREE.PointLight('#fff', 0, 60, 1.6);
      scene.add(l);
      return { l, v: 0 };
    });
    this.li = 0;
    // bodies
    this.B = 420;
    this.bodies = geos.map((g) => {
      const m = new THREE.InstancedMesh(g, paint, this.B);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, C('#fff'));
      m.frustumCulled = false;
      m.count = 0;
      m.castShadow = true;
      scene.add(m);
      return { m, list: [] };
    });
    this.O = new THREE.Object3D();
    const L = (this.L = 700),
      g = (this.lg = new THREE.BufferGeometry());
    this.lp = new Float32Array(L * 18);
    this.lc = new Float32Array(L * 18);
    g.setAttribute('position', new THREE.BufferAttribute(this.lp, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.lc, 3));
    const lm = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    lm.frustumCulled = false;
    scene.add(lm);
    this.arcs = [];
  }
  pool(n, make) {
    const a = [];
    for (let i = 0; i < n; i++) {
      const m = make();
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      a.push(m);
    }
    return { a, i: 0 };
  }
  put(kind, x, h, z, size, life, color, tick) {
    const p = this.pools[kind],
      m = p.a[(p.i = (p.i + 1) % p.a.length)];
    this.live = this.live.filter((q) => q.m !== m);
    m.visible = true;
    m.position.set(x, h, z);
    m.scale.setScalar(size);
    const u = m.material.uniforms;
    if (u) {
      u.k.value = 0;
      u.s.value = Math.random() * 50;
      if (color) u.c.value.copy(color);
    }
    const q = { m, t: 0, life, tick, size, u, x, z };
    this.live.push(q);
    return q;
  }
  flash(x, z, color, v, h = 5) {
    const q = this.lights[(this.li = (this.li + 1) % 3)];
    q.l.position.set(x, h, z);
    q.l.color.copy(color);
    q.v = v;
  }
  burst(x, z, n, sp, color, size = 0.5, life = 0.7, up = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283,
        v = sp * (0.25 + Math.random() * 0.9);
      this.sparks.put(
        x,
        0.6,
        z,
        Math.cos(a) * v,
        up * v * Math.random() * 0.9,
        Math.sin(a) * v,
        size * rnd(0.5, 1.4),
        life * rnd(0.5, 1.3),
        color,
        16,
        1.6,
      );
    }
  }
  boom(kind, x, z, r) {
    const c = HUE[kind] || HUE.meteor;
    if (kind === 'charged') {
      this.put('ball', x, 1, z, r * 0.72, 0.5, c);
      this.put('ring', x, 0.3, z, r * 1.35, 0.42, c);
      this.put('mark', x, 0.05, z, r, 3.5, c);
      this.burst(x, z, 34, 20, c, 0.7, 0.6);
      return;
    }
    if (kind === 'bolt') {
      if (r > 2.4) this.put('ball', x, 0.8, z, r * 0.6, 0.3, c);
      this.burst(x, z, (7 + r * 2.5) | 0, 7 + r * 2.4, c, 0.55, 0.35);
      this.put('ring', x, 0.2, z, r * 1.2, 0.22, c);
      return;
    }
    if (kind === 'root') {
      this.put('ring', x, 0.25, z, r * 1.06, 0.6, c);
      for (let i = 0; i < 110; i++) {
        const a = Math.random() * 6.283,
          d = Math.sqrt(Math.random()) * r;
        this.sparks.put(
          x + Math.cos(a) * d,
          0.1,
          z + Math.sin(a) * d,
          0,
          rnd(1, 5),
          0,
          rnd(0.3, 0.9),
          rnd(0.4, 1.2),
          c,
          3,
          1,
        );
      }
      this.flash(x, z, c, 260);
      return;
    }
    if (kind === 'corpse') {
      this.put('ball', x, 0.8, z, r * 0.62, 0.42, c);
      this.burst(x, z, 8, 13, c, 0.5, 0.5);
      if (Math.random() < 0.4) this.put('ring', x, 0.3, z, r * 1.15, 0.3, c);
      return;
    }
    if (kind === 'mini') {
      this.put('ball', x, 1, z, r * 0.75, 0.55, c);
      this.put('ring', x, 0.3, z, r * 1.3, 0.4, c);
      this.put('mark', x, 0.05, z, r, 5, c);
      this.burst(x, z, 22, 18, c, 0.6, 0.8);
      this.puff(x, z, r, 3);
      return;
    }
    if (kind === 'finale') {
      if (Math.round(r / 10) % 5 === 1) this.put('ring', x, 0.5, z, 60 + r * 0.5, 1.5, C('#8a4a14'));
      return;
    }
    const big = kind !== 'nova';
    this.put('ring', x, 0.35, z, r * 1.35, big ? 0.75 : 0.55, c);
    if (big) this.put('ring', x, 0.5, z, r * 2.1, 1.05, c);
    this.put('mark', x, 0.05, z, r * 1.05, big ? 9 : 4.5, c);
    this.flash(x, z, c, big ? 230 : 110, big ? 8 : 6);
    if (big) {
      this.put('ball', x, 1.4, z, r * 0.78, 0.95, c);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + Math.random(),
          d = r * rnd(0.4, 0.72);
        this.put(
          'ball',
          x + Math.cos(a) * d,
          rnd(0.5, 1.6),
          z + Math.sin(a) * d,
          r * rnd(0.24, 0.42),
          rnd(0.55, 0.95),
          c,
        );
      }
      this.burst(x, z, 170, 30, c, 0.85, 1.1, 1.2);
      this.burst(x, z, 50, 15, HUE.finale, 1, 0.7, 2);
      this.puff(x, z, r, 16);
    } else {
      for (let i = 0; i < 90; i++) {
        const a = (i / 90) * 6.283,
          v = r * rnd(2.6, 3.6);
        this.sparks.put(
          x + Math.cos(a) * 2.5,
          0.5,
          z + Math.sin(a) * 2.5,
          Math.cos(a) * v,
          rnd(0, 3),
          Math.sin(a) * v,
          rnd(0.4, 0.9),
          rnd(0.3, 0.55),
          c,
          5,
          2.6,
        );
      }
      this.puff(x, z, r * 0.8, 7);
    }
  }
  puff(x, z, r, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283,
        d = Math.random() * r,
        g = rnd(0.05, 0.11);
      this.smoke.put(
        x + Math.cos(a) * d,
        rnd(0.5, 2),
        z + Math.sin(a) * d,
        Math.cos(a) * 2.5,
        rnd(1, 3.4),
        Math.sin(a) * 2.5,
        rnd(3, 6),
        rnd(1, 2.1),
        { r: g * 1.1, g, b: g },
        0,
        0.8,
        0.34,
      );
    }
  }
  fall(x, z, T, r) {
    const dx = 9,
      H = 30,
      q = this.put('met', x + dx, H, z - dx, r, T, null, (q, k, dt) => {
        const m = q.m,
          e = k;
        m.position.set(x + dx * (1 - e), H * (1 - e) + 0.5, z - dx * (1 - e));
        m.rotation.x += dt * 9;
        for (let i = 0; i < (r > 1 ? 5 : 2); i++)
          this.sparks.put(
            m.position.x + rnd(-r, r) * 0.7,
            m.position.y + rnd(-r, r) * 0.7,
            m.position.z + rnd(-r, r) * 0.7,
            rnd(0, 6),
            rnd(4, 14),
            rnd(-6, 0),
            r * rnd(0.7, 1.6),
            rnd(0.2, 0.5),
            HUE.meteor,
          );
      });
    return q;
  }
  ball(x, z, x2, z2, T, r) {
    if (T < 0.04) return;
    this.put('aim', x2, 0.12, z2, r, T, HUE.nova);
    this.put('shot', x, 1.5, z, 0.55, T, null, (q, k, dt) => {
      const m = q.m,
        y = 1.5 + Math.sin(k * 3.14) * Math.min(4, T * 5);
      m.position.set(x + (x2 - x) * k, y, z + (z2 - z) * k);
      m.scale.setScalar(0.55 + Math.sin(q.t * 45) * 0.1);
      for (let i = 0; i < 4; i++)
        this.sparks.put(
          m.position.x + rnd(-0.4, 0.4),
          y + rnd(-0.4, 0.4),
          m.position.z + rnd(-0.4, 0.4),
          rnd(-3, 3),
          rnd(-1, 3),
          rnd(-3, 3),
          rnd(0.6, 1.7),
          rnd(0.18, 0.45),
          HUE.nova,
          0,
          2,
        );
    });
  }
  hole(x, z, r, T) {
    this.put('hole', x, 0.3, z, r, T, null, (q) => {
      q.u.s.value += 0.016;
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * 6.283,
          d = r * rnd(0.5, 1);
        this.sparks.put(
          x + Math.cos(a) * d,
          rnd(0.2, 2.5),
          z + Math.sin(a) * d,
          -Math.cos(a) * d * 1.9 - Math.sin(a) * 7,
          0,
          -Math.sin(a) * d * 1.9 + Math.cos(a) * 7,
          rnd(0.3, 0.8),
          0.5,
          HUE.collapse,
          0,
          0.2,
        );
      }
    });
    this.put('orbit', x, 1.6, z, 1, T, null, (q, k) =>
      q.m.scale.setScalar(Math.min(1, k * 7, (1 - k) * 9) * r * 0.13 * (1 + Math.sin(k * 60) * 0.04)),
    );
  }
  body(type, x, z, bx, bz, ice, s = 1) {
    const q = this.bodies[type];
    if (q.list.length >= this.B) q.list.shift();
    const dx = x - bx,
      dz = z - bz,
      l = Math.hypot(dx, dz) || 1,
      v = rnd(5, 17) / (1 + l * 0.06);
    q.list.push({
      x,
      y: 0.6,
      z,
      vx: (dx / l) * v + rnd(-3, 3),
      vy: rnd(5, 17),
      vz: (dz / l) * v + rnd(-3, 3),
      rx: rnd(0, 6),
      ry: rnd(0, 6),
      wx: rnd(-14, 14),
      wy: rnd(-9, 9),
      t: 0,
      T: rnd(1, 1.8),
      ice,
      s,
    });
  }
  arc(x, z, x2, z2, color = HUE.root, w = 0.14, life = 0.24) {
    const n = 6,
      pts = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n,
        j = i && i < n ? 1.1 : 0;
      pts.push([
        x + (x2 - x) * k + rnd(-j, j),
        1 + Math.sin(k * 3.14) * 1.4 + rnd(-j, j) * 0.4,
        z + (z2 - z) * k + rnd(-j, j),
      ]);
    }
    this.arcs.push({ pts, t: life, T: life, w, color });
    if (this.arcs.length > 110) this.arcs.shift();
  }
  clear() {
    for (const q of this.live) q.m.visible = false;
    this.live = [];
    this.arcs = [];
    for (const b of this.bodies) b.list = [];
    this.sparks.d.fill(0);
    this.smoke.d.fill(0);
  }
  step(dt) {
    this.time += dt;
    this.sparks.step(dt);
    this.smoke.step(dt);
    for (const q of this.lights) {
      q.v *= Math.exp(-dt * 7);
      q.l.intensity = q.v < 2 ? 0 : q.v;
    }
    this.live = this.live.filter((q) => {
      q.t += dt;
      const k = q.t / q.life;
      if (k >= 1) {
        q.m.visible = false;
        return false;
      }
      if (q.u) q.u.k.value = k;
      if (q.tick) q.tick(q, k, dt);
      return true;
    });
    const O = this.O,
      col = new THREE.Color();
    for (const b of this.bodies) {
      let w = 0;
      b.list = b.list.filter((q) => {
        q.t += dt;
        if (q.t > q.T) return false;
        q.vy -= 30 * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.z += q.vz * dt;
        q.rx += q.wx * dt;
        q.ry += q.wy * dt;
        if (q.y < 0.3) {
          q.y = 0.3;
          q.vy *= -0.35;
          q.vx *= 0.6;
          q.vz *= 0.6;
          q.wx *= 0.5;
          q.wy *= 0.5;
        }
        O.position.set(q.x, q.y, q.z);
        O.rotation.set(q.rx, q.ry, 0);
        O.scale.setScalar(q.s * Math.min(1, (q.T - q.t) * 3));
        O.updateMatrix();
        b.m.setMatrixAt(w, O.matrix);
        b.m.setColorAt(w, q.ice ? col.set(0.7, 1.6, 2.2) : col.setScalar(0.35));
        w++;
        return true;
      });
      b.m.count = w;
      b.m.instanceMatrix.needsUpdate = true;
      if (b.m.instanceColor) b.m.instanceColor.needsUpdate = true;
    }
    let v = 0;
    this.arcs = this.arcs.filter((a) => (a.t -= dt) > 0);
    for (const a of this.arcs)
      for (let i = 0; i < a.pts.length - 1 && v < this.L; i++, v++) {
        const [x, y, z] = a.pts[i],
          [p, q, r] = a.pts[i + 1],
          l = Math.hypot(p - x, r - z) || 1,
          w = a.w * (a.t / a.T) + 0.03,
          ex = (-(r - z) / l) * w,
          ez = ((p - x) / l) * w,
          k = (a.t / a.T) * 3;
        this.lp.set(
          [
            x - ex,
            y,
            z - ez,
            x + ex,
            y,
            z + ez,
            p + ex,
            q,
            r + ez,
            x - ex,
            y,
            z - ez,
            p + ex,
            q,
            r + ez,
            p - ex,
            q,
            r - ez,
          ],
          v * 18,
        );
        for (let j = 0; j < 6; j++) this.lc.set([a.color.r * k, a.color.g * k, a.color.b * k], v * 18 + j * 3);
      }
    this.lg.setDrawRange(0, v * 6);
    this.lg.attributes.position.needsUpdate = this.lg.attributes.color.needsUpdate = true;
  }
}
