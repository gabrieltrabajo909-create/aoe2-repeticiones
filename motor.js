// Motor gráfico: dibuja la partida en vista isométrica (terreno, árboles, edificios, unidades, peleas).
// Todos los dibujos son propios (formas simples), no se usan gráficos del juego.
'use strict';
const Motor = (() => {
  const TAU = Math.PI * 2;
  const R = 128; // tamaño de referencia de los sprites (ancho de una casilla)
  let P = null, tex = null, mini = null, agua = null, sprites = {};

  // ---------- Colores ----------
  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const cl = v => Math.max(0, Math.min(255, Math.round(v)));
  const tono = (h, k) => { const [r, g, b] = hexRgb(h); return `rgb(${cl(r * k)},${cl(g * k)},${cl(b * k)})`; };
  const mezcla = (a, b, t) => { const x = hexRgb(a), y = hexRgb(b); return '#' + x.map((v, i) => cl(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  function azar(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  const hash = (x, y) => { let h = (Math.floor(x * 7.3) * 73856093) ^ (Math.floor(y * 3.1) * 19349663); return Math.abs(h); };

  // ---------- Edificios ----------
  const ED = {
    'Town Center': { t: 4, h: .55, dib: 'cu', seg: 150 },
    House: { t: 2, h: .55, pared: '#d9c49b', seg: 25 },
    Mill: { t: 2, h: .6, pared: '#d2b98c', dib: 'molino', seg: 35 },
    'Lumber Camp': { t: 2, h: .45, pared: '#a9814f', dib: 'campamento', carga: 'madera', seg: 35 },
    'Mining Camp': { t: 2, h: .45, pared: '#a9814f', dib: 'campamento', carga: 'piedra', seg: 35 },
    'Mule Cart': { t: 1, h: .4, pared: '#a9814f', dib: 'campamento', carga: 'madera', seg: 20 },
    Farm: { t: 3, dib: 'granja', seg: 15 }, Pasture: { t: 3, dib: 'granja', seg: 15 },
    Barracks: { t: 3, h: .8, pared: '#a78c74', seg: 50 },
    'Archery Range': { t: 3, h: .75, pared: '#c19c6b', seg: 50 },
    Stable: { t: 3, h: .7, pared: '#a8794c', seg: 50 },
    'Siege Workshop': { t: 4, h: .8, pared: '#8d755e', seg: 40 },
    Blacksmith: { t: 3, h: .7, pared: '#7f6c5c', dib: 'herreria', seg: 40 },
    Market: { t: 4, h: .5, pared: '#d6bd8e', dib: 'mercado', seg: 60 },
    Monastery: { t: 3, h: .9, pared: '#efe7d6', dib: 'cupula', seg: 40 },
    University: { t: 3, h: .9, pared: '#e1d5bd', dib: 'cupula', seg: 60 },
    Castle: { t: 4, dib: 'castillo', seg: 200 }, Krepost: { t: 3, dib: 'castillo', seg: 120 },
    Wonder: { t: 5, dib: 'maravilla', seg: 3500 },
    Dock: { t: 3, dib: 'puerto', seg: 35 }, Harbor: { t: 3, dib: 'puerto', seg: 60 },
    'Fish Trap': { t: 3, dib: 'trampa', seg: 40 },
    Outpost: { t: 1, dib: 'torre', alto: 1.4, seg: 15 }, 'Watch Tower': { t: 1, dib: 'torre', seg: 80 },
    'Guard Tower': { t: 1, dib: 'torre', seg: 80 }, Keep: { t: 1, dib: 'torre', seg: 80 },
    'Bombard Tower': { t: 1, dib: 'torre', seg: 80 }, Donjon: { t: 2, dib: 'torre', alto: 2.6, seg: 80 },
    Feitoria: { t: 4, h: .8, pared: '#c9b48a', seg: 300 }, Caravanserai: { t: 3, h: .6, pared: '#d6bd8e', seg: 80 },
    Folwark: { t: 3, h: .6, pared: '#d2b98c', dib: 'molino', seg: 35 },
    'Palisade Wall': { muro: 'empalizada', seg: 6 }, 'Stone Wall': { muro: 'piedra', seg: 10 },
    'Fortified Wall': { muro: 'piedra', seg: 10 }, 'Palisade Gate': { muro: 'empalizada', seg: 20 }, Gate: { muro: 'piedra', seg: 30 },
  };
  const defEd = n => ED[n] || (/Wall/.test(n) ? { muro: /Palisade/.test(n) ? 'empalizada' : 'piedra', seg: 10 } :
    /Gate/.test(n) ? { muro: 'piedra', seg: 30 } : /Tower/.test(n) ? { t: 1, dib: 'torre', seg: 80 } : { t: 2, h: .6, pared: '#cdb68f', seg: 45 });

  // ---------- Unidades ----------
  function claseUnidad(n) {
    n = n || '';
    if (/Villager/.test(n)) return 'aldeano';
    if (/Fishing Ship|Galley|Galleon|Ship|Cog|Demolition|Longboat|Turtle|Caravel|Junk|Dromon|Carrack|Hulk|Lou Chuan|Catamaran|Canoe|Raft|Thirisadai/.test(n)) return 'barco';
    if (/Monk|Missionary/.test(n)) return 'monje';
    if (/Ram|Mangonel|Onager|Scorpion|Trebuchet|Bombard Cannon|Organ Gun|Siege Tower|Traction|Rocket Cart|Armored Elephant|Ballista/.test(n)) return 'asedio';
    if (/Cavalry Archer|Mangudai|Camel Archer|Elephant Archer|Kipchak|Conquistador|Tarkan|Keshik|Genitour|Horse Archer|Mounted/.test(n)) return 'jinete';
    if (/Knight|Cavalier|Paladin|Scout|Light Cavalry|Hussar|Camel|Elephant|Cataphract|Lancer|Coustillier|Boyar|Huszar|Leitis|Konnik|Winged|Savar|Ratha|Hei Guang|Cavalry|Shrivamsha|Monaspa|Centurion|Equites/.test(n)) return 'caballeria';
    if (/Archer|Crossbow|Arbalest|Skirmisher|Longbow|Chu Ko Nu|Cannoneer|Genoese|Plumed|Rattan|Slinger|Janissary|Arambai|Kamayuk_no|Composite|Gbeto|Chakram|Mameluke_no|Bowman|Hand Cannon|Rocket/.test(n)) return 'arquero';
    return 'infanteria';
  }
  const NOMBRE_CLASE = { aldeano: 'Aldeano', infanteria: 'Infantería', arquero: 'Arquero', caballeria: 'Caballería', jinete: 'Arquero a caballo',
    asedio: 'Arma de asedio', monje: 'Monje', barco: 'Barco', explorador: 'Explorador' };

  // ---------- Preparación ----------
  function preparar(p) {
    P = p;
    const dim = p.meta.dim;
    agua = new Uint8Array(dim * dim);
    for (let i = 0; i < dim * dim; i++) { const c = p.colores && p.colores[p.terreno[i]]; if (c && /Water|Ocean|Ice Navigable|Swamp/i.test(c[3] || '') && !/Shallow/i.test(c[3] || '') ) agua[i] = 1; }
    // agua poco profunda cuenta como agua si es "Water, Shallow" (se navega)
    for (let i = 0; i < dim * dim; i++) { const c = p.colores && p.colores[p.terreno[i]]; if (c && /Water, Shallow/i.test(c[3] || '')) agua[i] = 1; }
    hacerTextura(p);
    hacerSprites();
  }
  const esAgua = (x, y) => { const d = P.meta.dim, i = Math.floor(y) * d + Math.floor(x); return x >= 0 && y >= 0 && x < d && y < d && agua[i] === 1; };

  function colorCasilla(p, i, x, y) {
    const dim = p.meta.dim, c = p.colores && p.colores[p.terreno[i]];
    if (!c) return [74, 140, 52];
    const a = p.altura[i], v = x > 0 && y > 0 ? p.altura[i - dim - 1] : a;
    return hexRgb(c[a > v ? 0 : a < v ? 2 : 1] || c[1]);
  }
  function hacerTextura(p) {
    const dim = p.meta.dim;
    // 1 píxel por casilla
    const chico = document.createElement('canvas'); chico.width = chico.height = dim;
    const g = chico.getContext('2d'), img = g.createImageData(dim, dim);
    for (let y = 0; y < dim; y++) for (let x = 0; x < dim; x++) {
      const i = y * dim + x, c = colorCasilla(p, i, x, y);
      // tonos un poco más naturales que los del minimapa
      const k = agua[i] ? 0.85 : 0.82;
      img.data.set([c[0] * k, c[1] * k, c[2] * k, 255], i * 4);
    }
    g.putImageData(img, 0, 0);
    // minimapa (con árboles y recursos)
    mini = document.createElement('canvas'); mini.width = mini.height = dim * 2;
    const gm = mini.getContext('2d'); gm.imageSmoothingEnabled = false; gm.drawImage(chico, 0, 0, dim * 2, dim * 2);
    for (const [x, y, k] of p.gaia) { gm.fillStyle = { arbol: '#0c4410', oro: '#f2c72e', piedra: '#b9bec4', bayas: '#e05d9b', reliquia: '#fff' }[k] || 'rgba(0,0,0,0)'; gm.fillRect(x * 2 - 1, y * 2 - 1, 2, 2); }
    // textura grande y suave
    const K = Math.max(4, Math.min(16, Math.floor(2048 / dim)));
    tex = document.createElement('canvas'); tex.width = tex.height = dim * K;
    const t = tex.getContext('2d');
    t.imageSmoothingEnabled = true; t.imageSmoothingQuality = 'high';
    t.drawImage(chico, 0, 0, dim * K, dim * K);
    // relieve (luz desde arriba a la izquierda)
    const sombra = document.createElement('canvas'); sombra.width = sombra.height = dim;
    const gs = sombra.getContext('2d'), si = gs.createImageData(dim, dim);
    for (let y = 0; y < dim; y++) for (let x = 0; x < dim; x++) {
      const i = y * dim + x, h = p.altura;
      const dx = (h[i - (x > 0 ? 1 : 0)] - h[i + (x < dim - 1 ? 1 : 0)]), dy = (h[i - (y > 0 ? dim : 0)] - h[i + (y < dim - 1 ? dim : 0)]);
      const s = (dx + dy) * 40;
      si.data.set(s > 0 ? [255, 255, 230, Math.min(110, s)] : [0, 0, 20, Math.min(130, -s)], i * 4);
    }
    gs.putImageData(si, 0, 0); t.drawImage(sombra, 0, 0, dim * K, dim * K);
    // granulado del suelo
    const ruido = document.createElement('canvas'); ruido.width = ruido.height = 96;
    const gr = ruido.getContext('2d'), rnd = azar(7);
    for (let n = 0; n < 1400; n++) { gr.fillStyle = rnd() < .5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,220,.08)'; const s = 1 + rnd() * 2; gr.fillRect(rnd() * 96, rnd() * 96, s, s); }
    t.fillStyle = t.createPattern(ruido, 'repeat'); t.fillRect(0, 0, dim * K, dim * K);
    // suelo de bosque bajo los árboles (se ve como bosque aunque estés lejos)
    t.fillStyle = 'rgba(10,40,10,.55)';
    for (const [x, y, k] of p.gaia) if (k === 'arbol') { t.beginPath(); t.arc(x * K, y * K, K * .75, 0, TAU); t.fill(); }
    // olas en el agua
    t.strokeStyle = 'rgba(255,255,255,.10)'; t.lineWidth = Math.max(1, K / 8);
    const r2 = azar(11);
    for (let n = 0; n < dim * dim / 6; n++) { const x = r2() * dim, y = r2() * dim; if (!esAgua(x, y)) continue;
      t.beginPath(); t.moveTo(x * K, y * K); t.quadraticCurveTo((x + .3) * K, (y - .2) * K, (x + .6) * K, y * K); t.stroke(); }
  }

  function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
  function hacerSprites() {
    sprites = {};
    // Árboles: base en (64, 176) de un lienzo 128×192
    const arbol = (variante, semilla) => {
      const [c, g] = lienzo(R, 192), rnd = azar(semilla);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(76, 176, 36, 12, 0, 0, TAU); g.fill();
      const verde = ['#2f7a2a', '#3a8a2e', '#2d6e33', '#47852a'][semilla % 4];
      if (variante === 'pino') {
        g.fillStyle = '#5a3d22'; g.fillRect(60, 150, 8, 28);
        for (let k = 0; k < 4; k++) {
          const y = 160 - k * 26, w = 46 - k * 9;
          const gr = g.createLinearGradient(64 - w, 0, 64 + w, 0); gr.addColorStop(0, '#3f8f4a'); gr.addColorStop(1, '#14462a');
          g.fillStyle = gr; g.beginPath(); g.moveTo(64 - w, y); g.lineTo(64, y - 52); g.lineTo(64 + w, y); g.closePath(); g.fill();
        }
      } else if (variante === 'palmera') {
        g.strokeStyle = '#7a5a34'; g.lineWidth = 8; g.beginPath(); g.moveTo(64, 176); g.quadraticCurveTo(60, 120, 74, 86); g.stroke();
        g.strokeStyle = '#2f8a32'; g.lineWidth = 7; g.lineCap = 'round';
        for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.5; g.beginPath(); g.moveTo(74, 86);
          g.quadraticCurveTo(74 + Math.cos(a) * 30, 86 + Math.sin(a) * 30 - 10, 74 + Math.cos(a) * 52, 86 + Math.sin(a) * 40 + 18); g.stroke(); }
      } else if (variante === 'bambu') {
        for (let k = 0; k < 6; k++) { const x = 44 + k * 8 + rnd() * 4; g.strokeStyle = k % 2 ? '#6aa84f' : '#4e8a3a'; g.lineWidth = 4;
          g.beginPath(); g.moveTo(x, 176); g.lineTo(x + (rnd() - .5) * 8, 60 + rnd() * 30); g.stroke(); }
      } else {
        g.fillStyle = '#5e4026'; g.fillRect(59, 128, 10, 50);
        const bolas = [[-22, 12, 27], [22, 10, 27], [0, -14, 33], [-10, 22, 25], [14, 24, 23], [0, 6, 30]];
        for (const [dx, dy, r] of bolas) {
          const x = 64 + dx + (rnd() - .5) * 6, y = 100 + dy + (rnd() - .5) * 6;
          const gr = g.createRadialGradient(x - r * .4, y - r * .5, r * .1, x, y, r);
          gr.addColorStop(0, mezcla(verde, '#d8f08a', .35)); gr.addColorStop(.7, verde); gr.addColorStop(1, mezcla(verde, '#0a2a0a', .5));
          g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
        }
      }
      return c;
    };
    sprites.arbol = { '': [1, 2, 3, 4].map(s => arbol('', s)), pino: [1, 2, 3].map(s => arbol('pino', s)),
      palmera: [1, 2, 3].map(s => arbol('palmera', s)), bambu: [1, 2].map(s => arbol('bambu', s)) };
    // Rocas de oro y piedra: base en (64, 150) de 128×176
    const rocas = (base, brillo, semilla) => {
      const [c, g] = lienzo(R, 176), rnd = azar(semilla);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(68, 150, 44, 16, 0, 0, TAU); g.fill();
      for (let k = 0; k < 5; k++) {
        const x = 40 + rnd() * 48, y = 140 - rnd() * 22, r = 16 + rnd() * 12;
        g.fillStyle = tono(base, .75 + rnd() * .4); g.beginPath();
        for (let a = 0; a < 7; a++) { const ang = a / 7 * TAU, rr = r * (.75 + rnd() * .35); g.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr * .7); }
        g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.stroke();
        if (brillo) { g.fillStyle = brillo; for (let n = 0; n < 4; n++) { g.beginPath(); g.arc(x + (rnd() - .5) * r, y + (rnd() - .5) * r * .5, 3 + rnd() * 3, 0, TAU); g.fill(); } }
      }
      return c;
    };
    sprites.oro = [rocas('#8a7a5a', '#ffd84a', 3), rocas('#8a7a5a', '#ffd84a', 9)];
    sprites.piedra = [rocas('#9aa1a8', '#dfe5ea', 5), rocas('#9aa1a8', '#dfe5ea', 13)];
    // Arbusto de bayas
    {
      const [c, g] = lienzo(R, 176), rnd = azar(21);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(68, 150, 36, 12, 0, 0, TAU); g.fill();
      for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#2f6e2a' : '#3d8233'; g.beginPath(); g.arc(44 + rnd() * 40, 120 + rnd() * 22, 18, 0, TAU); g.fill(); }
      g.fillStyle = '#e2335a'; for (let n = 0; n < 16; n++) { g.beginPath(); g.arc(40 + rnd() * 48, 112 + rnd() * 34, 4, 0, TAU); g.fill(); }
      sprites.bayas = [c];
    }
    // Reliquia (cofre dorado)
    {
      const [c, g] = lienzo(R, 176);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(66, 150, 24, 8, 0, 0, TAU); g.fill();
      g.fillStyle = '#c9971f'; g.fillRect(48, 118, 34, 30); g.fillStyle = '#f5d36b'; g.fillRect(48, 112, 34, 10);
      g.strokeStyle = '#6b4a0a'; g.lineWidth = 2; g.strokeRect(48, 112, 34, 36);
      g.fillStyle = 'rgba(255,240,170,.5)'; g.beginPath(); g.arc(65, 110, 22, 0, TAU); g.fill();
      sprites.reliquia = [c];
    }
    // Pez
    {
      const [c, g] = lienzo(R, 176);
      g.fillStyle = 'rgba(200,240,255,.85)'; g.beginPath(); g.ellipse(64, 140, 16, 7, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(78, 140); g.lineTo(90, 132); g.lineTo(90, 148); g.fill();
      sprites.pez = [c];
    }
    // Animales
    const animal = (cuerpo, tam, cuernos) => {
      const [c, g] = lienzo(R, 176);
      const s = tam;
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(66, 150, 26 * s, 8 * s, 0, 0, TAU); g.fill();
      g.strokeStyle = tono(cuerpo, .55); g.lineWidth = 4 * s;
      for (const dx of [-14, -6, 8, 16]) { g.beginPath(); g.moveTo(64 + dx * s, 136 - 4 * s); g.lineTo(64 + dx * s, 150); g.stroke(); }
      g.fillStyle = cuerpo; g.beginPath(); g.ellipse(64, 130 - 6 * s, 24 * s, 12 * s, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(64 - 26 * s, 122 - 8 * s, 9 * s, 7 * s, -.4, 0, TAU); g.fill();
      if (cuernos) { g.strokeStyle = '#eee'; g.lineWidth = 2.5 * s; g.beginPath(); g.moveTo(64 - 30 * s, 116 - 8 * s); g.lineTo(64 - 36 * s, 104 - 8 * s); g.stroke(); }
      return c;
    };
    sprites.animal = { rebano: [animal('#f2efe6', 1)], caza: [animal('#c08a4e', 1, true)], jabali: [animal('#4e3a2c', 1.25)], fiera: [animal('#8c8a86', 1.05)] };
  }

  // ---------- Dibujo ----------
  let c, ctx, PX, PY, tw, hz, dpr, ahora;
  function cara(pts, fill, linea) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) { const q = pts[i]; const x = PX(q[0], q[1]), y = PY(q[0], q[1], q[2]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    if (linea !== false) { ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = Math.max(.5, tw / 90); ctx.stroke(); }
  }
  function caja(cx, cy, hx, hy, z0, z1, col) {
    cara([[cx - hx, cy - hy, z0], [cx - hx, cy + hy, z0], [cx - hx, cy + hy, z1], [cx - hx, cy - hy, z1]], tono(col, .7));
    cara([[cx - hx, cy + hy, z0], [cx + hx, cy + hy, z0], [cx + hx, cy + hy, z1], [cx - hx, cy + hy, z1]], tono(col, .9));
    cara([[cx - hx, cy - hy, z1], [cx + hx, cy - hy, z1], [cx + hx, cy + hy, z1], [cx - hx, cy + hy, z1]], col);
  }
  function techo(cx, cy, hx, hy, z, r, col) {
    const o = .1; hx += o; hy += o;
    const c1 = [cx - hx, cy - hy, z], c2 = [cx + hx, cy - hy, z], c3 = [cx + hx, cy + hy, z], c4 = [cx - hx, cy + hy, z];
    if (hx >= hy) {
      const A = [cx - hx + hy, cy, z + r], B = [cx + hx - hy, cy, z + r];
      cara([c1, c2, B, A], tono(col, .75)); cara([c2, c3, B], tono(col, .65)); cara([c4, c1, A], tono(col, .8)); cara([c3, c4, A, B], tono(col, 1.05));
    } else {
      const A = [cx, cy - hy + hx, z + r], B = [cx, cy + hy - hx, z + r];
      cara([c1, c2, A], tono(col, .75)); cara([c2, c3, B, A], tono(col, .65)); cara([c4, c1, A, B], tono(col, .8)); cara([c3, c4, B], tono(col, 1.05));
    }
  }
  function bandera(x, y, z, col) {
    const bx = PX(x, y), by = PY(x, y, z), alto = hz * .9, w = tw * .22;
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = Math.max(1, tw / 60); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - alto); ctx.stroke();
    const ola = Math.sin(ahora / 250 + x) * w * .15;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(bx, by - alto); ctx.quadraticCurveTo(bx + w * .5, by - alto - ola, bx + w, by - alto + w * .1);
    ctx.lineTo(bx + w, by - alto + w * .55); ctx.quadraticCurveTo(bx + w * .5, by - alto + w * .45 + ola, bx, by - alto + w * .5); ctx.fill();
  }
  function cupula(x, y, z, r, col) {
    const sx = PX(x, y), sy = PY(x, y, z), rr = r * tw * .5;
    const g = ctx.createRadialGradient(sx - rr * .4, sy - rr * .8, rr * .1, sx, sy - rr * .3, rr * 1.1);
    g.addColorStop(0, '#fff'); g.addColorStop(1, col);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sx, sy, rr, rr * .5, 0, 0, Math.PI); ctx.ellipse(sx, sy, rr, rr * 1.0, 0, Math.PI, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = Math.max(.5, tw / 90); ctx.stroke();
  }
  function llamas(x, y, z, k) {
    const sx = PX(x, y), sy = PY(x, y, z);
    for (let n = 0; n < 3; n++) {
      const dx = (n - 1) * tw * .18 * k, f = Math.sin(ahora / 90 + n * 2) * .2 + 1, h = tw * .3 * f * k;
      const g = ctx.createLinearGradient(0, sy - h, 0, sy); g.addColorStop(0, 'rgba(255,240,120,.9)'); g.addColorStop(1, 'rgba(255,80,0,.9)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx + dx - tw * .07 * k, sy); ctx.quadraticCurveTo(sx + dx, sy - h * 1.3, sx + dx + tw * .07 * k, sy); ctx.fill();
    }
  }
  function humo(x, y, z) {
    for (let n = 0; n < 3; n++) {
      const f = ((ahora / 1400) + n / 3) % 1, sx = PX(x, y) + f * tw * .15, sy = PY(x, y, z) - f * hz * 1.4;
      ctx.fillStyle = `rgba(200,200,200,${.45 * (1 - f)})`; ctx.beginPath(); ctx.arc(sx, sy, tw * (.05 + f * .09), 0, TAU); ctx.fill();
    }
  }

  function dibujarEdificio(e, T, col, atacado) {
    const d = e.def, prog = e.fin > e.t ? Math.min(1, (T - e.t) / (e.fin - e.t)) : 1;
    const x = e.x, y = e.y, h = (d.t || 2) / 2;
    if (d.dib === 'granja') return; // se dibujan en la capa del suelo
    if (tw / dpr < 5) { cara([[x - h, y - h, 0], [x + h, y - h, 0], [x + h, y + h, 0], [x - h, y + h, 0]], col, false); return null; } // vista lejana
    if (prog < 1) { // en construcción: andamios que suben
      cara([[x - h, y - h, 0], [x + h, y - h, 0], [x + h, y + h, 0], [x - h, y + h, 0]], 'rgba(190,160,110,.75)');
      const alto = (d.h || 1) * prog * (d.dib === 'castillo' || d.dib === 'torre' ? 1.8 : 1);
      if (alto > .05) caja(x, y, h * .92, h * .92, 0, alto, '#b48d5a');
      ctx.strokeStyle = '#6b4a24'; ctx.lineWidth = Math.max(1, tw / 50);
      for (const [cx, cy] of [[x - h, y - h], [x - h, y + h], [x + h, y + h]]) { ctx.beginPath(); ctx.moveTo(PX(cx, cy), PY(cx, cy, 0)); ctx.lineTo(PX(cx, cy), PY(cx, cy, alto + .35)); ctx.stroke(); }
      return { prog };
    }
    const techoCol = mezcla(col, '#5a3a20', .25);
    switch (d.dib) {
      case 'cu':
        caja(x, y, h, h, 0, .45, '#bfae90');
        caja(x, y, h * .55, h * .55, .45, 1.5, '#d8c7a3');
        techo(x, y, h * .55, h * .55, 1.5, .8, techoCol);
        for (const [dx, dy] of [[-h * .8, h * .8], [h * .8, h * .8], [-h * .8, -h * .8]]) { caja(x + dx, y + dy, .3, .3, .45, 1.0, '#cdbb98'); techo(x + dx, y + dy, .3, .3, 1.0, .35, techoCol); }
        bandera(x, y, 2.3, col); break;
      case 'castillo': {
        const muro = '#a9a39a';
        caja(x, y, h * .8, h * .8, 0, 1.2, muro);
        caja(x, y, h * .45, h * .45, 1.2, 2.2, '#b9b3aa');
        for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].sort((a, b) => (a[1] - a[0]) - (b[1] - b[0])))
          { caja(x + dx * h * .8, y + dy * h * .8, .45, .45, 0, 1.7, '#b3ada4'); techo(x + dx * h * .8, y + dy * h * .8, .45, .45, 1.7, .5, techoCol); }
        techo(x, y, h * .45, h * .45, 2.2, .7, techoCol);
        bandera(x, y, 2.9, col); break;
      }
      case 'torre': {
        const alto = d.alto || 2.2;
        caja(x, y, h * .7, h * .7, 0, alto, '#aaa49a'); techo(x, y, h * .7, h * .7, alto, .6, techoCol); break;
      }
      case 'maravilla':
        for (let k = 0; k < 4; k++) caja(x, y, h * (1 - k * .2), h * (1 - k * .2), k * .7, (k + 1) * .7, k % 2 ? '#e6c46a' : '#d4b055');
        bandera(x, y, 2.8, col); break;
      case 'puerto':
        cara([[x - h, y - h, .05], [x + h, y - h, .05], [x + h, y + h, .05], [x - h, y + h, .05]], '#8a6238');
        caja(x - h * .3, y - h * .3, h * .5, h * .5, .05, .7, '#b08a5a'); techo(x - h * .3, y - h * .3, h * .5, h * .5, .7, .5, techoCol); break;
      case 'trampa':
        ctx.globalAlpha = .8; cara([[x - h, y - h, 0], [x + h, y - h, 0], [x + h, y + h, 0], [x - h, y + h, 0]], 'rgba(120,90,50,.5)'); ctx.globalAlpha = 1; break;
      case 'molino': {
        caja(x, y, h * .8, h * .8, 0, .8, d.pared); techo(x, y, h * .8, h * .8, .8, .6, techoCol);
        const sx = PX(x - h * .8, y), sy = PY(x - h * .8, y, 1.0), L = tw * .55, a0 = ahora / 600;
        ctx.strokeStyle = '#5a4026'; ctx.lineWidth = Math.max(1.5, tw / 28);
        for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * L * .55, sy + Math.sin(a) * L); ctx.stroke(); }
        break;
      }
      case 'campamento': {
        caja(x + h * .2, y - h * .2, h * .6, h * .6, 0, .5, d.pared); techo(x + h * .2, y - h * .2, h * .6, h * .6, .5, .45, techoCol);
        if (d.carga === 'madera') { for (let k = 0; k < 3; k++) caja(x - h * .45, y + h * .5 - k * .25, .35, .1, k * .02, .18 + k * .02, '#9b6a3a'); }
        else { for (let k = 0; k < 3; k++) caja(x - h * .5 + k * .25, y + h * .5, .12, .12, 0, .18, k === 1 ? '#e9c44a' : '#a3a9ae'); }
        break;
      }
      case 'herreria':
        caja(x, y, h * .8, h * .8, 0, d.h, d.pared); techo(x, y, h * .8, h * .8, d.h, .6, techoCol);
        caja(x + h * .4, y - h * .4, .18, .18, d.h, d.h + .9, '#5c5047'); humo(x + h * .4, y - h * .4, d.h + 1); break;
      case 'mercado':
        caja(x, y, h * .85, h * .85, 0, d.h, d.pared);
        for (let k = 0; k < 3; k++) { const yy = y - h * .55 + k * h * .55; techo(x, yy, h * .85, h * .22, d.h, .35, k % 2 ? '#e0dccf' : col); }
        break;
      case 'cupula':
        caja(x, y, h * .8, h * .8, 0, d.h, d.pared); techo(x, y, h * .8, h * .8, d.h, .3, techoCol);
        cupula(x, y, d.h + .3, .9, d.pared === '#efe7d6' ? '#d9c18a' : '#9fb3c8'); break;
      default:
        caja(x, y, h * .85, h * .85, 0, d.h || .6, d.pared || '#cdb68f'); techo(x, y, h * .85, h * .85, d.h || .6, (d.t || 2) * .22, techoCol);
    }
    if (atacado) llamas(x, y, (d.h || 1) + .4, Math.min(1.5, (d.t || 2) / 2));
    return null;
  }
  function dibujarMuro(e, T, col) {
    if (tw / dpr < 5) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, tw * .6); ctx.beginPath(); e.casillas.forEach(([x, y], i) => i ? ctx.lineTo(PX(x, y), PY(x, y)) : ctx.moveTo(PX(x, y), PY(x, y))); ctx.stroke(); return; }
    const prog = e.fin > e.t ? Math.min(1, (T - e.t) / (e.fin - e.t)) : 1;
    const pal = e.def.muro === 'empalizada';
    for (const [x, y] of e.casillas) {
      if (pal) {
        const alto = .9 * prog;
        for (const [dx, dy] of [[-.25, -.25], [.25, .25], [-.25, .25], [.25, -.25]]) caja(x + dx, y + dy, .12, .12, 0, alto, '#8b5e34');
      } else {
        caja(x, y, .45, .45, 0, 1.0 * prog, '#a8a29a');
        if (prog >= 1) caja(x - .2, y + .2, .14, .14, 1.0, 1.2, '#b8b2aa');
      }
    }
  }
  function dibujarGranja(e, T, col) {
    const h = 1.5, x = e.x, y = e.y;
    if (T < e.t) return;
    const crec = Math.min(1, (T - e.t) / 90000);
    cara([[x - h, y - h, 0], [x + h, y - h, 0], [x + h, y + h, 0], [x - h, y + h, 0]], '#7a5a32');
    ctx.strokeStyle = crec > .9 ? '#d8b84a' : mezcla('#4f8a2e', '#d8b84a', crec); ctx.lineWidth = Math.max(1, tw / 22);
    for (let k = 1; k < 6; k++) { const yy = y - h + k * .5; ctx.beginPath(); ctx.moveTo(PX(x - h + .2, yy), PY(x - h + .2, yy)); ctx.lineTo(PX(x + h - .2, yy), PY(x + h - .2, yy)); ctx.stroke(); }
    ctx.strokeStyle = col; ctx.globalAlpha = .7; ctx.lineWidth = Math.max(1, tw / 40);
    ctx.beginPath(); [[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h]].forEach(([a, b], i) => i ? ctx.lineTo(PX(a, b), PY(a, b)) : ctx.moveTo(PX(a, b), PY(a, b))); ctx.closePath(); ctx.stroke(); ctx.globalAlpha = 1;
  }

  // Figura de una unidad. (sx, sy) = pies. u = alto en píxeles.
  function dibujarUnidad(sx, sy, u, clase, col, est) {
    const lw = Math.max(1, u / 14);
    ctx.save(); ctx.translate(sx, sy); if (est.dir < 0) ctx.scale(-1, 1);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 0, u * (clase === 'caballeria' || clase === 'jinete' || clase === 'asedio' ? .5 : .28), u * .1, 0, 0, TAU); ctx.fill();
    const paso = est.mov ? Math.sin(est.fase * 12) : 0;
    const piel = '#e9c39b', oscuro = tono(col, .55);
    if (clase === 'barco') {
      ctx.fillStyle = '#6b4424'; ctx.beginPath(); ctx.moveTo(-u * .6, -u * .15); ctx.lineTo(u * .6, -u * .15); ctx.lineTo(u * .4, u * .1); ctx.lineTo(-u * .45, u * .1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(0, -u * .15); ctx.lineTo(0, -u * 1.0); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(lw, -u * .95); ctx.lineTo(u * .45, -u * .3); ctx.lineTo(lw, -u * .3); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(-u * .55, u * .05, u * .12, 0, Math.PI); ctx.stroke();
      ctx.restore(); return;
    }
    if (clase === 'asedio') {
      ctx.fillStyle = '#7a5530'; ctx.fillRect(-u * .45, -u * .45, u * .9, u * .35);
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-u * .5, -u * .45); ctx.lineTo(0, -u * .75); ctx.lineTo(u * .5, -u * .45); ctx.fill();
      ctx.fillStyle = '#3a2a1a'; for (const dx of [-.3, .3]) { ctx.beginPath(); ctx.arc(dx * u, -u * .08, u * .1, 0, TAU); ctx.fill(); }
      if (est.pelea) { ctx.strokeStyle = '#4a3420'; ctx.lineWidth = lw * 2; ctx.beginPath(); ctx.moveTo(u * .2, -u * .3); ctx.lineTo(u * (.6 + Math.sin(est.fase * 20) * .1), -u * .3); ctx.stroke(); }
      ctx.restore(); return;
    }
    if (clase === 'caballeria' || clase === 'jinete' || clase === 'explorador') {
      const pata = est.mov ? Math.sin(est.fase * 16) * u * .1 : 0;
      ctx.strokeStyle = '#4a3020'; ctx.lineWidth = lw * 1.4;
      for (const [dx, s] of [[-.3, 1], [-.18, -1], [.2, 1], [.32, -1]]) { ctx.beginPath(); ctx.moveTo(dx * u, -u * .3); ctx.lineTo(dx * u + pata * s, 0); ctx.stroke(); }
      ctx.fillStyle = '#7b5233'; ctx.beginPath(); ctx.ellipse(0, -u * .38, u * .4, u * .14, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(u * .3, -u * .42); ctx.lineTo(u * .52, -u * .62); ctx.lineTo(u * .6, -u * .55); ctx.lineTo(u * .38, -u * .32); ctx.fill();
      ctx.fillStyle = col; ctx.fillRect(-u * .1, -u * .82, u * .2, u * .36);
      ctx.fillStyle = piel; ctx.beginPath(); ctx.arc(0, -u * .9, u * .09, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8c8c8c'; ctx.beginPath(); ctx.arc(0, -u * .93, u * .09, Math.PI, TAU); ctx.fill();
      if (clase === 'jinete') { ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(u * .15, -u * .7, u * .16, -1.2, 1.2); ctx.stroke(); }
      else { const ang = est.pelea ? Math.sin(est.fase * 18) * .4 : 0; ctx.strokeStyle = '#d9d0c0'; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(u * .05, -u * .7); ctx.lineTo(u * (.05 + .6 * Math.cos(-.2 + ang)), -u * (.7 + .6 * Math.sin(-.2 + ang))); ctx.stroke(); }
      ctx.restore(); return;
    }
    // A pie (aldeano, infantería, arquero, monje)
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = lw * 1.3;
    ctx.beginPath(); ctx.moveTo(-u * .06, -u * .35); ctx.lineTo(-u * .06 - paso * u * .1, 0); ctx.moveTo(u * .06, -u * .35); ctx.lineTo(u * .06 + paso * u * .1, 0); ctx.stroke();
    const ropa = clase === 'aldeano' ? '#c4a26b' : clase === 'monje' ? '#8a5a2a' : col;
    ctx.fillStyle = ropa; ctx.beginPath();
    if (clase === 'monje') { ctx.moveTo(-u * .17, -u * .02); ctx.lineTo(u * .17, -u * .02); ctx.lineTo(u * .1, -u * .75); ctx.lineTo(-u * .1, -u * .75); }
    else { ctx.moveTo(-u * .15, -u * .32); ctx.lineTo(u * .15, -u * .32); ctx.lineTo(u * .12, -u * .75); ctx.lineTo(-u * .12, -u * .75); }
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = lw * .7; ctx.stroke();
    if (clase === 'aldeano' || clase === 'monje') { ctx.fillStyle = col; ctx.fillRect(-u * .14, -u * .5, u * .28, u * .08); }
    ctx.fillStyle = piel; ctx.beginPath(); ctx.arc(0, -u * .86, u * .11, 0, TAU); ctx.fill();
    if (clase === 'infanteria' || clase === 'arquero') { ctx.fillStyle = clase === 'arquero' ? oscuro : '#8f8f8f'; ctx.beginPath(); ctx.arc(0, -u * .89, u * .115, Math.PI, TAU); ctx.fill(); }
    if (clase === 'aldeano') {
      // herramienta: se mueve cuando trabaja
      const a = est.trab ? -1.1 + Math.abs(Math.sin(est.fase * 9)) * 1.6 : -.3;
      ctx.strokeStyle = '#6b4a24'; ctx.lineWidth = lw * 1.1; const hx = u * .12, hy = -u * .62;
      const tx = hx + Math.cos(a) * u * .42, ty = hy + Math.sin(a) * u * .42;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.fillStyle = '#9aa0a6'; ctx.beginPath(); ctx.arc(tx, ty, u * .07, 0, TAU); ctx.fill();
    } else if (clase === 'arquero') {
      ctx.strokeStyle = '#6b4a24'; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(u * .12, -u * .58, u * .22, -1.3, 1.3); ctx.stroke();
    } else if (clase === 'monje') {
      ctx.strokeStyle = '#6b4a24'; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(u * .18, -u * .02); ctx.lineTo(u * .18, -u * .95); ctx.stroke();
    } else {
      const ang = est.pelea ? Math.sin(est.fase * 18) * .6 : 0;
      ctx.strokeStyle = '#d9d0c0'; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(u * .15, -u * .5); ctx.lineTo(u * .15 + Math.sin(ang) * u * .5, -u * .5 - Math.cos(ang) * u * .5); ctx.stroke();
      ctx.fillStyle = oscuro; ctx.beginPath(); ctx.ellipse(-u * .14, -u * .52, u * .07, u * .14, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function chispa(x, y) {
    const r = tw * .12 * (1 + Math.sin(ahora / 40) * .3);
    ctx.strokeStyle = 'rgba(255,245,180,.95)'; ctx.lineWidth = Math.max(1, tw / 50);
    ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4 + ahora / 200; ctx.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.stroke();
  }

  // ---------- Cuadro ----------
  // o = { ctx, M, dpr, T, ahora, W, H, uds: [{x,y,j,clase,mov,trab,dir,pelea,id,alpha}], nombres, colorDe, enemigos(j1,j2) }
  function dibujar(o) {
    ctx = o.ctx; dpr = o.dpr; ahora = o.ahora;
    const M = o.M, T = o.T, W = o.W, H = o.H, dim = P.meta.dim;
    const a = M.a, b = M.b, cc = M.c, d = M.d, e = M.e, f = M.f;
    tw = a + cc; hz = tw * .55;
    PX = (x, y) => a * x + cc * y + e; PY = (x, y, z) => b * x + d * y + f - (z || 0) * hz;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0d0b09'; ctx.fillRect(0, 0, W, H);
    // terreno
    ctx.setTransform(M); ctx.imageSmoothingEnabled = true; ctx.drawImage(tex, 0, 0, dim, dim);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const margen = tw * 3;
    const enPantalla = (x, y) => { const sx = PX(x, y), sy = PY(x, y); return sx > -margen && sx < W + margen && sy > -margen && sy < H + margen * 1.5; };
    const css = tw / dpr; // ancho de casilla en px de pantalla
    // granjas y suelo
    for (const ed of P.edificios) if (ed.def.dib === 'granja' && ed.t <= T && o.visibles[ed.j] && enPantalla(ed.x, ed.y)) {
      if (css < 5) cara([[ed.x - 1.5, ed.y - 1.5, 0], [ed.x + 1.5, ed.y - 1.5, 0], [ed.x + 1.5, ed.y + 1.5, 0], [ed.x - 1.5, ed.y + 1.5, 0]], '#a08040', false);
      else dibujarGranja(ed, T, o.colorDe(ed.j));
    }
    // lista de cosas para ordenar por profundidad
    const cosas = [];
    if (css >= 7) {
      for (let i = 0; i < P.recursos.length; i++) {
        const g = P.recursos[i]; if (g.fin && g.fin <= T) continue;
        if (!enPantalla(g.x, g.y)) continue;
        cosas.push({ p: PY(g.x, g.y), g });
      }
    }
    // ataques a edificios: unidades militares enemigas cerca
    const militares = o.uds.filter(u => u.clase !== 'aldeano' && u.clase !== 'monje');
    for (const ed of P.edificios) {
      if (ed.t > T || ed.def.dib === 'granja' || !o.visibles[ed.j]) continue;
      if (ed.casillas) { if (ed.casillas.some(([x, y]) => enPantalla(x, y))) cosas.push({ p: PY(ed.x, ed.y), muro: ed }); continue; }
      if (!enPantalla(ed.x, ed.y)) continue;
      const rad = (ed.def.t || 2) / 2 + 1.3;
      ed.atacado = militares.some(u => o.enemigos(u.j, ed.j) && Math.abs(u.x - ed.x) < rad && Math.abs(u.y - ed.y) < rad);
      cosas.push({ p: PY(ed.x, ed.y) + (ed.def.t || 2) * tw * .12, ed });
    }
    const u = Math.max(8 * dpr, tw * .5);
    for (const un of o.uds) if (enPantalla(un.x, un.y)) cosas.push({ p: PY(un.x, un.y), un });
    cosas.sort((m, n) => m.p - n.p);
    const barras = [];
    for (const k of cosas) {
      if (k.g) {
        const g = k.g, lista = k.g.k === 'animal' ? sprites.animal[g.v] || sprites.animal.caza : k.g.k === 'arbol' ? (sprites.arbol[g.v] || sprites.arbol['']) : sprites[g.k];
        if (!lista) continue;
        const spr = lista[g.h % lista.length], esc = (g.k === 'arbol' ? tw * 1.05 : g.k === 'oro' || g.k === 'piedra' ? tw * 1.1 : tw * .8) / R;
        const by = g.k === 'arbol' ? 176 : 150;
        ctx.drawImage(spr, PX(g.x, g.y) - 64 * esc, PY(g.x, g.y) - by * esc, spr.width * esc, spr.height * esc);
      } else if (k.ed) {
        const r = dibujarEdificio(k.ed, T, o.colorDe(k.ed.j), k.ed.atacado);
        if (r) barras.push([k.ed, r.prog]);
      } else if (k.muro) {
        dibujarMuro(k.muro, T, o.colorDe(k.muro.j));
      } else {
        const un = k.un, sx = PX(un.x, un.y), sy = PY(un.x, un.y);
        ctx.globalAlpha = un.alpha;
        if (css < 7) { ctx.fillStyle = o.colorDe(un.j); ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.6 * dpr, tw * .3), 0, TAU); ctx.fill(); }
        else {
          const clase = esAgua(un.x, un.y) ? 'barco' : un.clase;
          dibujarUnidad(sx, sy, clase === 'barco' ? u * 1.3 : u, clase, o.colorDe(un.j), { mov: un.mov, trab: un.trab, dir: un.dir, pelea: un.pelea, fase: ahora / 1000 + (un.id % 97) * .37 });
          if (un.pelea) chispa(sx + un.dir * u * .35, sy - u * .6);
        }
        ctx.globalAlpha = 1;
      }
    }
    // flechas de arqueros que pelean
    if (css >= 7) for (const un of o.uds) if (un.blanco && (un.clase === 'arquero' || un.clase === 'jinete')) {
      const fz = ((ahora / 600) + (un.id % 13) / 13) % 1;
      const x0 = PX(un.x, un.y), y0 = PY(un.x, un.y, .9), x1 = PX(un.blanco.x, un.blanco.y), y1 = PY(un.blanco.x, un.blanco.y, .5);
      const x = x0 + (x1 - x0) * fz, y = y0 + (y1 - y0) * fz - Math.sin(fz * Math.PI) * tw * .5;
      const ang = Math.atan2(y1 - y0 - Math.cos(fz * Math.PI) * tw * 1.5, x1 - x0);
      ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = Math.max(1, tw / 60); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(ang) * tw * .2, y - Math.sin(ang) * tw * .2); ctx.stroke();
    }
    // barras de construcción y nombres
    if (css >= 6) for (const [ed, prog] of barras) {
      const sx = PX(ed.x, ed.y), sy = PY(ed.x, ed.y, 1.4), w = Math.max(24 * dpr, tw * (ed.def.t || 2) * .45), h = 4 * dpr;
      ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(sx - w / 2 - 1, sy - 1, w + 2, h + 2);
      ctx.fillStyle = '#7ee05a'; ctx.fillRect(sx - w / 2, sy, w * prog, h);
    }
    if (o.nombres && css >= 22) {
      ctx.font = `600 ${Math.round(11 * dpr)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const ed of P.edificios) {
        if (ed.t > T || !o.visibles[ed.j] || ed.casillas || /House|Farm|Fish Trap|Pasture/.test(ed.nombre) || !enPantalla(ed.x, ed.y)) continue;
        const txt = o.traducir(ed.nombre) + (ed.fin > T ? ' (construyendo)' : '');
        const sx = PX(ed.x, ed.y), sy = PY(ed.x, ed.y) + (ed.def.t || 2) * tw * .3;
        const w = ctx.measureText(txt).width + 10 * dpr;
        ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(sx - w / 2, sy - 8 * dpr, w, 16 * dpr);
        ctx.fillStyle = o.colorDe(ed.j); ctx.fillRect(sx - w / 2, sy - 8 * dpr, 3 * dpr, 16 * dpr);
        ctx.fillStyle = '#fff'; ctx.fillText(txt, sx + 1 * dpr, sy);
      }
    }
    return { PX, PY, tw };
  }

  // Minimapa con el recuadro de la cámara
  function dibujarMini(g, W, H, o) {
    const dim = P.meta.dim, s = Math.min(W / (dim * Math.SQRT2), (H * 2) / (dim * Math.SQRT2));
    const M = new DOMMatrix().translate(W / 2, H / 2).scale(1, .5).rotate(-45).scale(s).translate(-dim / 2, -dim / 2);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.setTransform(M); g.imageSmoothingEnabled = false; g.drawImage(mini, 0, 0, dim, dim);
    for (const ed of P.edificios) if (ed.t <= o.T && o.visibles[ed.j]) { g.fillStyle = o.colorDe(ed.j); const t = ed.casillas ? 1 : Math.max(2, ed.def.t || 2); g.fillRect(ed.x - t / 2, ed.y - t / 2, t, t); }
    for (const u of o.uds) { g.fillStyle = o.colorDe(u.j); g.fillRect(u.x - 1, u.y - 1, 2, 2); }
    // recuadro de la cámara
    if (o.inv) {
      g.strokeStyle = '#fff'; g.lineWidth = 1.5 / s; g.beginPath();
      o.inv.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.stroke();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    return M;
  }

  return { preparar, dibujar, dibujarMini, defEd, claseUnidad, NOMBRE_CLASE, esAgua: (x, y) => esAgua(x, y), hash };
})();
