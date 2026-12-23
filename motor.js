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
    House: { t: 2, h: .55, seg: 25 },
    Mill: { t: 2, h: .6, pared: '#d2b98c', dib: 'molino', seg: 35 },
    'Lumber Camp': { t: 2, h: .45, pared: '#a9814f', dib: 'campamento', carga: 'madera', seg: 35 },
    'Mining Camp': { t: 2, h: .45, pared: '#a9814f', dib: 'campamento', carga: 'piedra', seg: 35 },
    'Mule Cart': { t: 1, h: .4, pared: '#a9814f', dib: 'campamento', carga: 'madera', seg: 20 },
    Farm: { t: 3, dib: 'granja', seg: 15 }, Pasture: { t: 3, dib: 'granja', seg: 15 },
    Barracks: { t: 3, h: .8, dib: 'cuartel', seg: 50 },
    'Archery Range': { t: 3, h: .75, dib: 'galeria', seg: 50 },
    Stable: { t: 3, h: .7, dib: 'establo', seg: 50 },
    'Siege Workshop': { t: 4, h: .8, dib: 'taller', seg: 40 },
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
    Feitoria: { t: 4, h: .8, seg: 300 }, Caravanserai: { t: 3, h: .6, seg: 80 },
    Folwark: { t: 3, h: .6, pared: '#d2b98c', dib: 'molino', seg: 35 },
    'Palisade Wall': { muro: 'empalizada', seg: 6 }, 'Stone Wall': { muro: 'piedra', seg: 10 },
    'Fortified Wall': { muro: 'piedra', seg: 10 }, 'Palisade Gate': { muro: 'empalizada', seg: 20 }, Gate: { muro: 'piedra', seg: 30 },
  };
  const defEd = n => ED[n] || (/Wall/.test(n) ? { muro: /Palisade/.test(n) ? 'empalizada' : 'piedra', seg: 10 } :
    /Gate/.test(n) ? { muro: 'piedra', seg: 30 } : /Tower/.test(n) ? { t: 1, dib: 'torre', seg: 80 } : { t: 2, h: .6, seg: 45 });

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
  // Estilos de arquitectura (como en el juego, cada grupo de civilizaciones construye distinto)
  const ESTILOS = {
    europeo: { pared: '#e7dabd', base: '#9d9282', madera: '#5b3b22', techo: '#9a4b30', piedra: '#aaa398', tipo: 'alto' },
    mediterraneo: { pared: '#f1e8d4', base: '#b7a98f', madera: '#7a5534', techo: '#c86d3d', piedra: '#c5bba6', tipo: 'bajo' },
    norte: { pared: '#94714c', base: '#726555', madera: '#4a3220', techo: '#6b5236', piedra: '#928c82', tipo: 'alto' },
    oriental: { pared: '#ebe3cf', base: '#8f857a', madera: '#8a3324', techo: '#434c58', piedra: '#9d978e', tipo: 'curvo' },
    desierto: { pared: '#dcbc8c', base: '#b99b70', madera: '#6b4a2a', techo: '#cfae78', piedra: '#cfb68c', tipo: 'plano' },
    meso: { pared: '#cdb892', base: '#918772', madera: '#6b4a2a', techo: '#8a9460', piedra: '#ada48c', tipo: 'plano' },
  };
  let c, ctx, PX, PY, tw, hz, dpr, ahora, kx, ky, est;
  const lw = k => Math.max(.6, tw / (k || 90));
  function cara(pts, fill, linea) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) { const q = pts[i]; const x = PX(q[0], q[1]), y = PY(q[0], q[1], q[2]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    if (linea !== false) { ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = lw(); ctx.stroke(); }
  }
  function linea(a, b, col, w) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(PX(a[0], a[1]), PY(a[0], a[1], a[2])); ctx.lineTo(PX(b[0], b[1]), PY(b[0], b[1], b[2])); ctx.stroke();
  }
  // Caja: caras visibles = izquierda (x mínimo) y derecha (y máximo) + arriba
  function caja(cx, cy, hx, hy, z0, z1, col, tope) {
    cara([[cx - hx, cy - hy, z0], [cx - hx, cy + hy, z0], [cx - hx, cy + hy, z1], [cx - hx, cy - hy, z1]], tono(col, .72));
    cara([[cx - hx, cy + hy, z0], [cx + hx, cy + hy, z0], [cx + hx, cy + hy, z1], [cx - hx, cy + hy, z1]], tono(col, .9));
    cara([[cx - hx, cy - hy, z1], [cx + hx, cy - hy, z1], [cx + hx, cy + hy, z1], [cx - hx, cy + hy, z1]], tope || tono(col, 1.06));
  }
  // Entramado de madera, ventanas y puerta sobre las caras visibles
  function detalles(cx, cy, hx, hy, z0, z1, o) {
    const w = lw(45), m = o.madera;
    if (o.entramado) {
      const caras = [[[cx - hx, cy - hy], [cx - hx, cy + hy]], [[cx - hx, cy + hy], [cx + hx, cy + hy]]];
      for (const [p1, p2] of caras) {
        const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(1, Math.round(L / .7));
        linea([p1[0], p1[1], (z0 + z1) / 2], [p2[0], p2[1], (z0 + z1) / 2], m, w);
        linea([p1[0], p1[1], z1 - .02], [p2[0], p2[1], z1 - .02], m, w);
        for (let k = 0; k <= n; k++) {
          const f = k / n, x = p1[0] + (p2[0] - p1[0]) * f, y = p1[1] + (p2[1] - p1[1]) * f;
          linea([x, y, z0], [x, y, z1], m, w);
          if (k < n && k % 2 === 0) { const f2 = (k + 1) / n, x2 = p1[0] + (p2[0] - p1[0]) * f2, y2 = p1[1] + (p2[1] - p1[1]) * f2; linea([x, y, z0], [x2, y2, (z0 + z1) / 2], m, w * .8); }
        }
      }
    }
    if (o.ventanas) {
      const zv = z0 + (z1 - z0) * .62, hv = (z1 - z0) * .18;
      for (const f of [.3, .7]) { const y = cy - hy + 2 * hy * f; cara([[cx - hx, y - .1, zv - hv], [cx - hx, y + .1, zv - hv], [cx - hx, y + .1, zv + hv], [cx - hx, y - .1, zv + hv]], '#2a1e14', false); }
    }
    if (o.puerta) {
      const x = cx + (o.puertaX || 0), hp = Math.min(.55, (z1 - z0) * .7);
      cara([[x - .16, cy + hy, z0], [x + .16, cy + hy, z0], [x + .16, cy + hy, z0 + hp], [x - .16, cy + hy, z0 + hp]], '#3a2616', false);
    }
  }
  // Techo según el estilo, con el borde del color del jugador
  function techo(cx, cy, hx, hy, z, r, col, jug, tipo) {
    tipo = tipo || est.tipo;
    if (tipo === 'plano') {
      caja(cx, cy, hx + .04, hy + .04, z, z + .08, tono(col, .95), tono(col, .85));
      if (jug) linea([cx - hx - .04, cy + hy + .04, z + .08], [cx + hx + .04, cy + hy + .04, z + .08], jug, lw(25));
      return;
    }
    if (tipo === 'bajo') r *= .6;
    const o = tipo === 'curvo' ? .28 : .12; hx += o; hy += o;
    const c1 = [cx - hx, cy - hy, z], c2 = [cx + hx, cy - hy, z], c3 = [cx + hx, cy + hy, z], c4 = [cx - hx, cy + hy, z];
    let A, B;
    if (hx >= hy) {
      A = [cx - hx + hy, cy, z + r]; B = [cx + hx - hy, cy, z + r];
      cara([c1, c2, B, A], tono(col, .72)); cara([c2, c3, B], tono(col, .62)); cara([c4, c1, A], tono(col, .8)); cara([c3, c4, A, B], tono(col, 1.08));
    } else {
      A = [cx, cy - hy + hx, z + r]; B = [cx, cy + hy - hx, z + r];
      cara([c1, c2, A], tono(col, .72)); cara([c2, c3, B, A], tono(col, .62)); cara([c4, c1, A, B], tono(col, .8)); cara([c3, c4, B], tono(col, 1.08));
    }
    // tejas: líneas paralelas al alero en la cara de adelante
    ctx.globalAlpha = .25;
    for (let k = 1; k < 4; k++) { const f = k / 4; linea([c4[0] + (A[0] - c4[0]) * f, c4[1] + (A[1] - c4[1]) * f, z + r * f], [c3[0] + (B[0] - c3[0]) * f, c3[1] + (B[1] - c3[1]) * f, z + r * f], '#000', lw(70)); }
    ctx.globalAlpha = 1;
    if (tipo === 'curvo') for (const q of [c1, c3, c4]) { const sx = PX(q[0], q[1]), sy = PY(q[0], q[1], z); ctx.strokeStyle = tono(col, .7); ctx.lineWidth = lw(30); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx, sy - hz * .05, sx + (q === c1 || q === c4 ? -1 : 1) * tw * .06, sy - hz * .22); ctx.stroke(); }
    if (jug) { linea(c4, c3, jug, lw(22)); linea(A, B, jug, lw(30)); }
  }
  function cilindro(x, y, r, z0, z1, col, almenas) {
    const sx = PX(x, y), yb = PY(x, y, z0), yt = PY(x, y, z1), rx = r * kx, ry = r * ky;
    const g = ctx.createLinearGradient(sx - rx, 0, sx + rx, 0); g.addColorStop(0, tono(col, .62)); g.addColorStop(.65, tono(col, .95)); g.addColorStop(1, tono(col, .8));
    ctx.beginPath(); ctx.moveTo(sx - rx, yt); ctx.lineTo(sx - rx, yb); ctx.ellipse(sx, yb, rx, ry, 0, Math.PI, 0, true); ctx.lineTo(sx + rx, yt); ctx.ellipse(sx, yt, rx, ry, 0, 0, Math.PI, false);
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = lw(); ctx.stroke();
    // hileras de piedra
    ctx.globalAlpha = .18; ctx.strokeStyle = '#000'; ctx.lineWidth = lw(90);
    for (let z = z0 + .3; z < z1; z += .3) { const yy = PY(x, y, z); ctx.beginPath(); ctx.ellipse(sx, yy, rx, ry, 0, 0, Math.PI); ctx.stroke(); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = tono(col, 1.05); ctx.beginPath(); ctx.ellipse(sx, yt, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (almenas) {
      const n = Math.max(6, Math.round(r * 14)), alto = hz * .16;
      const lista = []; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; lista.push(a); }
      lista.sort((a, b) => Math.sin(a) - Math.sin(b));
      for (const a of lista) { const px = sx + Math.cos(a) * rx, py = yt + Math.sin(a) * ry, w = rx * .32;
        ctx.fillStyle = tono(col, Math.cos(a) < 0 ? .75 : .95); ctx.fillRect(px - w / 2, py - alto, w, alto); ctx.strokeRect(px - w / 2, py - alto, w, alto); }
    }
  }
  function cono(x, y, r, z, alto, col, jug) {
    const sx = PX(x, y), yb = PY(x, y, z), yt = PY(x, y, z + alto), rx = r * kx * 1.12, ry = r * ky * 1.12;
    const g = ctx.createLinearGradient(sx - rx, 0, sx + rx, 0); g.addColorStop(0, tono(col, .65)); g.addColorStop(.6, tono(col, 1.05)); g.addColorStop(1, tono(col, .8));
    ctx.beginPath(); ctx.moveTo(sx - rx, yb); ctx.lineTo(sx, yt); ctx.lineTo(sx + rx, yb); ctx.ellipse(sx, yb, rx, ry, 0, 0, Math.PI); ctx.closePath();
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = lw(); ctx.stroke();
    if (jug) { ctx.strokeStyle = jug; ctx.lineWidth = lw(25); ctx.beginPath(); ctx.ellipse(sx, yb, rx, ry, 0, 0, Math.PI); ctx.stroke(); }
  }
  function almenasCaja(cx, cy, hx, hy, z, col) {
    const pts = [], paso = .34;
    for (let f = -hx; f <= hx + .001; f += paso) { pts.push([cx + f, cy - hy]); pts.push([cx + f, cy + hy]); }
    for (let f = -hy + paso; f < hy; f += paso) { pts.push([cx - hx, cy + f]); pts.push([cx + hx, cy + f]); }
    pts.sort((a, b) => (a[1] - a[0]) - (b[1] - b[0]));
    for (const [x, y] of pts) caja(x, y, .09, .09, z, z + .2, col);
  }
  function bandera(x, y, z, col, grande) {
    const bx = PX(x, y), by = PY(x, y, z), alto = hz * (grande ? 1.2 : .8), w = tw * (grande ? .3 : .2);
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = lw(55); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - alto); ctx.stroke();
    const ola = Math.sin(ahora / 250 + x * 3) * w * .18;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(bx, by - alto); ctx.quadraticCurveTo(bx + w * .5, by - alto - ola, bx + w, by - alto + w * .1);
    ctx.lineTo(bx + w, by - alto + w * .6); ctx.quadraticCurveTo(bx + w * .5, by - alto + w * .5 + ola, bx, by - alto + w * .55); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = lw(100); ctx.stroke();
  }
  function estandarte(x, y, z, col) { // tela colgando de una pared (cara derecha)
    const a = [x - .14, y, z], b = [x + .14, y, z];
    cara([a, b, [x + .14, y, z - .55], [x, y, z - .68], [x - .14, y, z - .55]], col);
  }
  function cupula(x, y, z, r, col) {
    const sx = PX(x, y), sy = PY(x, y, z), rx = r * kx, ry = r * ky;
    const g = ctx.createRadialGradient(sx - rx * .4, sy - rx * .8, rx * .1, sx, sy - rx * .3, rx * 1.15);
    g.addColorStop(0, '#fffbe8'); g.addColorStop(1, col);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI); ctx.ellipse(sx, sy, rx, rx * 1.05, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = lw(); ctx.stroke();
    ctx.strokeStyle = tono(col, .6); ctx.beginPath(); ctx.moveTo(sx, sy - rx * 1.05); ctx.lineTo(sx, sy - rx * 1.4); ctx.stroke();
  }
  function llamas(x, y, z, k) {
    const sx = PX(x, y), sy = PY(x, y, z);
    for (let n = 0; n < 3; n++) {
      const dx = (n - 1) * tw * .18 * k, f = Math.sin(ahora / 90 + n * 2) * .2 + 1, h = tw * .32 * f * k;
      const g = ctx.createLinearGradient(0, sy - h, 0, sy); g.addColorStop(0, 'rgba(255,240,120,.95)'); g.addColorStop(1, 'rgba(255,80,0,.9)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx + dx - tw * .07 * k, sy); ctx.quadraticCurveTo(sx + dx, sy - h * 1.3, sx + dx + tw * .07 * k, sy); ctx.fill();
    }
    humo(x, y, z + .4, true);
  }
  function humo(x, y, z, negro) {
    for (let n = 0; n < 3; n++) {
      const f = ((ahora / 1400) + n / 3) % 1, sx = PX(x, y) + f * tw * .15, sy = PY(x, y, z) - f * hz * 1.4;
      ctx.fillStyle = negro ? `rgba(40,35,30,${.5 * (1 - f)})` : `rgba(210,210,210,${.45 * (1 - f)})`; ctx.beginPath(); ctx.arc(sx, sy, tw * (.05 + f * .1), 0, TAU); ctx.fill();
    }
  }
  function ruinas(x, y, h, T, desde) {
    const f = Math.min(1, (T - desde) / 30000), rnd = azar(Math.floor(x * 31 + y * 17) + 3);
    ctx.globalAlpha = 1 - f * f;
    cara([[x - h, y - h, 0], [x + h, y - h, 0], [x + h, y + h, 0], [x - h, y + h, 0]], 'rgba(40,32,25,.55)', false);
    for (let n = 0; n < 4 + h * 5; n++) { const px = x + (rnd() - .5) * h * 1.7, py = y + (rnd() - .5) * h * 1.7, s = .1 + rnd() * .18;
      caja(px, py, s, s * (.6 + rnd()), 0, s * (.5 + rnd()), rnd() < .5 ? '#8d8478' : '#6b4a2c'); }
    if (T - desde < 12000) humo(x, y, .3, true);
    ctx.globalAlpha = 1;
  }

  // ---------- Edificios ----------
  function edificio(e, T, col, atacado) {
    const d = e.def, x = e.x, y = e.y, h = (d.t || 2) / 2, s = est;
    const prog = e.fin > e.t ? Math.min(1, (T - e.t) / (e.fin - e.t)) : 1;
    if (d.dib === 'granja') return null;
    if (tw / dpr < 5) { cara([[x - h, y - h, 0], [x + h, y - h, 0], [x + h, y + h, 0], [x - h, y + h, 0]], col, false); return null; }
    // cimientos con el borde del color del jugador
    cara([[x - h, y - h, 0], [x + h, y - h, 0], [x + h, y + h, 0], [x - h, y + h, 0]], 'rgba(120,105,85,.55)', false);
    if (prog < 1) {
      const alto = (d.h || 1) * prog * (d.dib === 'castillo' || d.dib === 'torre' ? 1.8 : 1.2);
      if (alto > .05) caja(x, y, h * .9, h * .9, 0, alto, '#b58e5b');
      for (const [cx, cy] of [[x - h, y - h], [x - h, y + h], [x + h, y + h], [x + h, y - h]]) linea([cx, cy, 0], [cx, cy, alto + .4], '#6b4a24', lw(40));
      linea([x - h, y + h, alto + .3], [x + h, y + h, alto + .3], '#6b4a24', lw(50)); linea([x - h, y - h, alto + .3], [x - h, y + h, alto + .3], '#6b4a24', lw(50));
      return { prog };
    }
    const T_ = s.techo, P_ = s.pared, M_ = s.madera, PI_ = s.piedra;
    switch (d.dib) {
      case 'cu': {
        caja(x, y, h, h, 0, .28, PI_);
        for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].sort((a, b) => (a[1] - a[0]) - (b[1] - b[0]))) {
          if (dx === 1 && dy === 1) continue;
          cilindro(x + dx * h * .82, y + dy * h * .82, .34, .28, 1.15, P_); cono(x + dx * h * .82, y + dy * h * .82, .34, 1.15, .55, T_, col);
        }
        caja(x, y, h * .58, h * .58, .28, 1.35, P_); detalles(x, y, h * .58, h * .58, .28, 1.35, { madera: M_, entramado: s.tipo !== 'plano', ventanas: true, puerta: true });
        if (s.tipo === 'plano') { techo(x, y, h * .58, h * .58, 1.35, 0, T_, col); cupula(x, y, 1.43, .7, mezcla(P_, '#ffffff', .3)); }
        else { techo(x, y, h * .58, h * .58, 1.35, .55, T_, col); caja(x, y, .3, .3, 1.75, 2.25, P_); techo(x, y, .3, .3, 2.25, .45, T_, col); }
        cilindro(x + h * .82, y + h * .82, .34, .28, 1.15, P_); cono(x + h * .82, y + h * .82, .34, 1.15, .55, T_, col);
        bandera(x, y, s.tipo === 'plano' ? 2.3 : 2.7, col, true); break;
      }
      case 'castillo': {
        const m = h * .78, P = PI_;
        const esquinas = [[-1, -1], [1, -1], [1, 1], [-1, 1]].sort((a, b) => (a[1] - a[0]) - (b[1] - b[0]));
        for (const [dx, dy] of esquinas.slice(0, 2)) { cilindro(x + dx * m, y + dy * m, .55, 0, 1.55, P, true); }
        caja(x, y, m, m, 0, 1.15, P); almenasCaja(x, y, m, m, 1.15, P);
        caja(x, y, h * .42, h * .42, 1.15, 2.2, tono(P, 1.04)); almenasCaja(x, y, h * .42, h * .42, 2.2, P);
        estandarte(x - m * .4, y + m, 1.05, col); estandarte(x + m * .4, y + m, 1.05, col);
        cara([[x - .3, y + m, 0], [x + .3, y + m, 0], [x + .3, y + m, .6], [x, y + m, .78], [x - .3, y + m, .6]], '#2e2218'); // portón
        for (const [dx, dy] of esquinas.slice(2)) { cilindro(x + dx * m, y + dy * m, .55, 0, 1.55, P, true); }
        if (s.tipo !== 'plano') for (const [dx, dy] of esquinas) cono(x + dx * m, y + dy * m, .5, 1.75, .7, T_, col);
        bandera(x, y, 2.45, col, true); break;
      }
      case 'torre': {
        const alto = d.alto || 2.3;
        if (e.nombre === 'Outpost') {
          for (const [dx, dy] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]]) linea([x + dx, y + dy, 0], [x + dx * .7, y + dy * .7, 1.2], M_, lw(25));
          caja(x, y, .3, .3, 1.2, 1.35, M_); techo(x, y, .28, .28, 1.6, .35, T_, col, 'alto'); linea([x, y, 1.35], [x, y, 1.6], M_, lw(40)); break;
        }
        cilindro(x, y, .45, 0, alto, PI_, true);
        cara([[x - .1, y + .45, 0], [x + .1, y + .45, 0], [x + .1, y + .45, .4], [x - .1, y + .45, .4]], '#2e2218', false);
        if (s.tipo !== 'plano') cono(x, y, .42, alto + .2, .8, T_, col); else bandera(x, y, alto + .2, col);
        break;
      }
      case 'maravilla':
        for (let k = 0; k < 4; k++) caja(x, y, h * (1 - k * .2), h * (1 - k * .2), k * .7, (k + 1) * .7, k % 2 ? '#e6c46a' : '#d4b055');
        cupula(x, y, 2.8, 1.1, '#e8c25a'); bandera(x + h * .6, y + h * .6, .7, col, true); break;
      case 'puerto':
        cara([[x - h, y - h, .05], [x + h, y - h, .05], [x + h, y + h, .05], [x - h, y + h, .05]], '#8a6238');
        for (let k = -2; k <= 2; k++) linea([x - h, y + k * h * .4, .06], [x + h, y + k * h * .4, .06], '#6a4a2a', lw(60));
        caja(x - h * .35, y - h * .35, h * .45, h * .45, .05, .75, P_); detalles(x - h * .35, y - h * .35, h * .45, h * .45, .05, .75, { madera: M_, entramado: true, puerta: true });
        techo(x - h * .35, y - h * .35, h * .45, h * .45, .75, .45, T_, col);
        linea([x + h * .5, y + h * .5, .05], [x + h * .5, y + h * .5, 1.5], M_, lw(30)); linea([x + h * .5, y + h * .5, 1.5], [x + h * .1, y + h * .9, 1.2], M_, lw(40)); break;
      case 'trampa': cara([[x - h, y - h, 0], [x + h, y - h, 0], [x + h, y + h, 0], [x - h, y + h, 0]], 'rgba(120,90,50,.45)'); break;
      case 'molino': {
        caja(x, y, h * .72, h * .72, 0, .7, P_); detalles(x, y, h * .72, h * .72, 0, .7, { madera: M_, entramado: true, puerta: true });
        techo(x, y, h * .72, h * .72, .7, .55, T_, col);
        const sx = PX(x - h * .72, y + .1), sy = PY(x - h * .72, y + .1, 1.0), L = tw * .62, a0 = ahora / 700;
        for (let k = 0; k < 4; k++) {
          const a = a0 + k * Math.PI / 2, ex = sx + Math.cos(a) * L * .55, ey = sy + Math.sin(a) * L;
          ctx.strokeStyle = '#4a3420'; ctx.lineWidth = lw(30); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
          const nx = -Math.sin(a) * L * .08, ny = Math.cos(a) * L * .14;
          ctx.fillStyle = 'rgba(236,226,200,.9)'; ctx.beginPath(); ctx.moveTo(sx + (ex - sx) * .25, sy + (ey - sy) * .25); ctx.lineTo(ex, ey); ctx.lineTo(ex + nx, ey + ny); ctx.lineTo(sx + (ex - sx) * .25 + nx, sy + (ey - sy) * .25 + ny); ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = lw(100); ctx.stroke();
        }
        break;
      }
      case 'campamento': {
        const cx = x + h * .2, cy = y - h * .2, m = h * .6;
        for (const [dx, dy] of [[-m, -m], [m, -m], [-m, m], [m, m]]) linea([cx + dx, cy + dy, 0], [cx + dx, cy + dy, .55], M_, lw(30));
        caja(cx + m * .3, cy - m * .3, m * .6, m * .6, 0, .45, mezcla(M_, '#a07850', .5));
        techo(cx, cy, m, m, .55, .4, T_, col);
        if (d.carga === 'madera') { for (let k = 0; k < 4; k++) caja(x - h * .5, y + h * .55 - k * .22, .38, .09, (k % 2) * .1, .14 + (k % 2) * .1, '#9b6a3a'); }
        else { caja(x - h * .45, y + h * .5, .3, .2, .08, .3, '#6b4a2c'); for (let k = 0; k < 3; k++) caja(x - h * .6 + k * .17, y + h * .5, .07, .07, .3, .4, k === 1 ? '#e9c44a' : '#a3a9ae'); }
        break;
      }
      case 'herreria':
        caja(x, y, h * .8, h * .8, 0, .35, PI_); caja(x, y, h * .8, h * .8, .35, d.h + .1, P_); detalles(x, y, h * .8, h * .8, .35, d.h + .1, { madera: M_, entramado: s.tipo !== 'plano', ventanas: true, puerta: true });
        techo(x, y, h * .8, h * .8, d.h + .1, .55, T_, col);
        caja(x + h * .4, y - h * .4, .2, .2, d.h, d.h + 1.0, '#5c5047'); humo(x + h * .4, y - h * .4, d.h + 1.1);
        caja(x - h * .2, y + h + .35, .14, .08, 0, .22, '#3a3a3a'); break;
      case 'mercado':
        caja(x + h * .3, y - h * .3, h * .55, h * .55, 0, .7, P_); detalles(x + h * .3, y - h * .3, h * .55, h * .55, 0, .7, { madera: M_, entramado: true, ventanas: true });
        techo(x + h * .3, y - h * .3, h * .55, h * .55, .7, .45, T_, col);
        for (const [dx, dy, k] of [[-h * .55, -h * .2, 0], [-h * .55, h * .5, 1], [h * .2, h * .55, 2]]) {
          for (const [px, py] of [[-.35, -.3], [.35, -.3], [-.35, .3], [.35, .3]]) linea([x + dx + px, y + dy + py, 0], [x + dx + px, y + dy + py, .45], M_, lw(45));
          caja(x + dx, y + dy, .3, .2, .1, .25, '#8a6a42');
          techo(x + dx, y + dy, .4, .35, .45, .2, k % 2 ? '#f2ede0' : col, null, 'alto');
        }
        break;
      case 'cupula': {
        const mon = e.nombre === 'Monastery';
        caja(x, y, h * .8, h * .8, 0, d.h, mon ? '#efe8d8' : P_); detalles(x, y, h * .8, h * .8, 0, d.h, { madera: M_, ventanas: true, puerta: true });
        techo(x, y, h * .8, h * .8, d.h, .35, T_, col);
        if (mon && s.tipo !== 'plano') { caja(x - h * .45, y + h * .45, .32, .32, 0, 2.1, '#efe8d8'); techo(x - h * .45, y + h * .45, .32, .32, 2.1, .7, T_, col, 'alto'); }
        else cupula(x, y, d.h + .35, .85, mon ? '#d9c18a' : '#9fb3c8');
        break;
      }
      case 'taller':
        caja(x, y, h * .85, h * .85, 0, .9, M_ === '#4a3220' ? '#6b5236' : '#8d6a46');
        cara([[x - .6, y + h * .85, 0], [x + .6, y + h * .85, 0], [x + .6, y + h * .85, .7], [x - .6, y + h * .85, .7]], '#2a1e14', false);
        techo(x, y, h * .85, h * .85, .9, .8, T_, col);
        linea([x + h * .5, y + h * 1.1, .1], [x - h * .2, y + h * 1.1, .9], '#6b4a24', lw(22)); break;
      case 'galeria':
        caja(x + h * .3, y - h * .3, h * .55, h * .55, 0, .75, P_); detalles(x + h * .3, y - h * .3, h * .55, h * .55, 0, .75, { madera: M_, entramado: true, puerta: true });
        techo(x + h * .3, y - h * .3, h * .55, h * .55, .75, .5, T_, col);
        for (const [dx, dy] of [[-h * .6, h * .1], [-h * .1, h * .6]]) {
          linea([x + dx, y + dy, 0], [x + dx, y + dy, .45], M_, lw(35));
          const sx = PX(x + dx, y + dy), sy = PY(x + dx, y + dy, .6), r = tw * .13;
          for (const [rr, cc] of [[1, '#f2ede0'], [.66, '#c0392b'], [.33, '#f2ede0']]) { ctx.fillStyle = cc; ctx.beginPath(); ctx.ellipse(sx, sy, r * rr * .7, r * rr, 0, 0, TAU); ctx.fill(); }
        }
        bandera(x + h * .3 - h * .55, y - h * .3 + h * .55, .8, col); break;
      case 'establo':
        caja(x, y, h * .8, h * .75, 0, .7, mezcla(M_, '#b08050', .55)); detalles(x, y, h * .8, h * .75, 0, .7, { madera: M_, entramado: true });
        cara([[x - .35, y + h * .75, 0], [x + .35, y + h * .75, 0], [x + .35, y + h * .75, .55], [x - .35, y + h * .75, .55]], '#2a1e14', false);
        techo(x, y, h * .8, h * .75, .7, .7, T_, col);
        for (let k = 0; k <= 4; k++) linea([x - h + k * h * .5, y + h + .1, 0], [x - h + k * h * .5, y + h + .1, .3], M_, lw(35));
        linea([x - h, y + h + .1, .25], [x + h, y + h + .1, .25], M_, lw(40));
        caja(x - h - .1, y + h * .3, .2, .3, 0, .25, '#d8b552'); break;
      case 'cuartel':
        caja(x, y, h * .85, h * .85, 0, .4, PI_); caja(x, y, h * .85, h * .85, .4, .95, P_); detalles(x, y, h * .85, h * .85, .4, .95, { madera: M_, entramado: s.tipo !== 'plano', ventanas: true, puerta: true });
        cara([[x - .18, y + h * .85, 0], [x + .18, y + h * .85, 0], [x + .18, y + h * .85, .4], [x - .18, y + h * .85, .4]], '#2e2218', false);
        techo(x, y, h * .85, h * .85, .95, .7, T_, col);
        estandarte(x - h * .45, y + h * .85, .9, col); bandera(x + h * .85, y + h * .85, 0, col);
        break;
      default: {
        const al = d.h || .6;
        caja(x, y, h * .85, h * .85, 0, al, d.pared || P_); detalles(x, y, h * .85, h * .85, 0, al, { madera: M_, entramado: s.tipo !== 'plano' && s.tipo !== 'curvo', ventanas: h >= 1, puerta: true });
        techo(x, y, h * .85, h * .85, al, (d.t || 2) * .24, T_, col);
        if (e.nombre === 'House') { caja(x + h * .4, y - h * .3, .09, .09, al, al + .55, '#6a5a4a'); }
      }
    }
    if (atacado) llamas(x, y, (d.h || 1) + .5, Math.min(1.5, (d.t || 2) / 2));
    return null;
  }
  function muro(e, T, col) {
    const prog = e.fin > e.t ? Math.min(1, (T - e.t) / (e.fin - e.t)) : 1;
    const pal = e.def.muro === 'empalizada', puerta = /Gate/.test(e.nombre);
    if (tw / dpr < 5) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, tw * .6); ctx.beginPath(); let prim = true;
      e.casillas.forEach(([x, y], i) => { if (e.muertes && e.muertes[i] <= T) { prim = true; return; } prim ? ctx.moveTo(PX(x, y), PY(x, y)) : ctx.lineTo(PX(x, y), PY(x, y)); prim = false; }); ctx.stroke(); return; }
    const orden = e.casillas.map((q, i) => i).sort((a, b) => (e.casillas[a][1] - e.casillas[a][0]) - (e.casillas[b][1] - e.casillas[b][0]));
    for (const i of orden) {
      const [x, y] = e.casillas[i], m = e.muertes ? e.muertes[i] : Infinity;
      if (T >= m) { if (T < m + 30000) ruinas(x, y, .45, T, m); continue; }
      if (pal) {
        const alto = .95 * prog;
        for (const [dx, dy] of [[-.28, -.28], [.28, .28], [-.28, .28], [.28, -.28], [0, 0]].sort((a, b) => (a[1] - a[0]) - (b[1] - b[0]))) {
          caja(x + dx, y + dy, .11, .11, 0, alto, '#8b5e34');
          if (prog >= 1) cara([[x + dx - .11, y + dy - .11, alto], [x + dx + .11, y + dy + .11, alto], [x + dx, y + dy, alto + .2]], '#a87442');
        }
      } else if (puerta) {
        caja(x, y, .5, .5, 0, 1.5 * prog, est.piedra); if (prog >= 1) { almenasCaja(x, y, .5, .5, 1.5, est.piedra); estandarte(x, y + .5, 1.4, col); }
      } else {
        caja(x, y, .47, .47, 0, 1.05 * prog, est.piedra);
        if (prog >= 1) { caja(x - .25, y + .25, .13, .13, 1.05, 1.27, est.piedra); caja(x + .25, y - .25, .13, .13, 1.05, 1.27, est.piedra); }
      }
    }
  }
  function granja(e, T, col) {
    const h = 1.5, x = e.x, y = e.y;
    const crec = Math.min(1, ((T - e.t) % 600000) / 90000);
    cara([[x - h, y - h, 0], [x + h, y - h, 0], [x + h, y + h, 0], [x - h, y + h, 0]], '#7a5a32');
    ctx.strokeStyle = crec > .9 ? '#d8b84a' : mezcla('#4f8a2e', '#d8b84a', crec); ctx.lineWidth = Math.max(1, tw / 20);
    for (let k = 1; k < 6; k++) { const yy = y - h + k * .5; ctx.beginPath(); ctx.moveTo(PX(x - h + .2, yy), PY(x - h + .2, yy)); ctx.lineTo(PX(x + h - .2, yy), PY(x + h - .2, yy)); ctx.stroke(); }
    ctx.strokeStyle = '#6b4a24'; ctx.lineWidth = lw(40);
    ctx.beginPath(); [[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h]].forEach(([a, b], i) => i ? ctx.lineTo(PX(a, b), PY(a, b)) : ctx.moveTo(PX(a, b), PY(a, b))); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = col; ctx.globalAlpha = .55; ctx.lineWidth = lw(70); ctx.stroke(); ctx.globalAlpha = 1;
  }

  // ---------- Unidades ----------
  function formaUnidad(nombre, clase) {
    const n = nombre || '';
    if (clase === 'aldeano') return 'aldeano';
    if (clase === 'monje') return 'monje';
    if (clase === 'explorador') return 'explorador';
    if (/Trade Cart/.test(n)) return 'carreta';
    if (clase === 'barco') return /Fishing/.test(n) ? 'pesquero' : /Transport/.test(n) ? 'transporte' : /Trade Cog/.test(n) ? 'mercante' : 'galera';
    if (clase === 'asedio') return /Ram|Siege Tower/.test(n) ? 'ariete' : /Trebuchet/.test(n) ? 'trebuchet' : /Scorpion|Ballista/.test(n) ? 'escorpion' : /Bombard|Organ|Cannon/.test(n) ? 'canon' : 'mangonel';
    if (clase === 'caballeria') return /Camel/.test(n) ? 'camello' : /Elephant/.test(n) ? 'elefante' : /Scout|Light Cav|Hussar|Huszar|Winged|Steppe/.test(n) ? 'explorador' : 'caballero';
    if (clase === 'jinete') return /Elephant/.test(n) ? 'elefante' : 'jinete';
    if (clase === 'arquero') return /Skirmisher/.test(n) ? 'hostigador' : /Cannon|Janissary|Gun/.test(n) ? 'arcabuz' : 'arquero';
    if (/Spear|Pike|Halberd|Kamayuk|Hoplite|Lancer/.test(n)) return 'lancero';
    if (/Eagle/.test(n)) return 'aguila';
    return 'espadachin';
  }
  function herramienta(obj) {
    const o = obj || '';
    if (o === 'construir') return 'martillo';
    if (/Tree|Bamboo/.test(o)) return 'hacha';
    if (/Gold|Stone|Mine/.test(o)) return 'pico';
    if (/Farm/.test(o)) return 'azada';
    if (/Bush|Berr|Forage/.test(o)) return 'cesta';
    if (/Sheep|Cow|Goat|Llama|Turkey|Pig|Buffalo|Goose|Deer|Boar|Zebra|Ostrich|Elephant|Ibex|Rhino|Javelina|Yak|Camel/.test(o)) return 'cuchillo';
    return 'hacha';
  }
  const PIEL = '#e7bf96', CUERO = '#6b4a2c', METAL = '#a7adb3', METAL2 = '#d8dde1';
  function piernas(u, paso, col) {
    ctx.strokeStyle = col || '#3a2a1a'; ctx.lineWidth = u * .085;
    ctx.beginPath(); ctx.moveTo(-u * .06, -u * .36); ctx.lineTo(-u * .07 - paso * u * .11, -u * .02); ctx.moveTo(u * .06, -u * .36); ctx.lineTo(u * .07 + paso * u * .11, -u * .02); ctx.stroke();
    ctx.fillStyle = '#2a1e14'; ctx.fillRect(-u * .12 - paso * u * .11, -u * .04, u * .1, u * .045); ctx.fillRect(u * .03 + paso * u * .11, -u * .04, u * .1, u * .045);
  }
  function torso(u, ropa, ancho) {
    const w = (ancho || 1) * u;
    ctx.fillStyle = ropa; ctx.beginPath(); ctx.moveTo(-w * .16, -u * .34); ctx.lineTo(w * .16, -u * .34); ctx.lineTo(w * .14, -u * .76); ctx.quadraticCurveTo(0, -u * .82, -w * .14, -u * .76); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = u * .03; ctx.stroke();
  }
  function cabeza(u, tipo, col) {
    const y = -u * .87, r = u * .105;
    ctx.fillStyle = PIEL; ctx.beginPath(); ctx.arc(0, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = u * .025; ctx.stroke();
    if (tipo === 'casco') { ctx.fillStyle = METAL; ctx.beginPath(); ctx.arc(0, y - r * .15, r * 1.08, Math.PI, TAU); ctx.fill(); ctx.fillRect(-r * .12, y - r * .2, r * .24, r * .9); }
    else if (tipo === 'yelmo') { ctx.fillStyle = METAL; ctx.fillRect(-r * 1.05, y - r * 1.1, r * 2.1, r * 1.9); ctx.fillStyle = '#222'; ctx.fillRect(r * .1, y - r * .3, r * .95, r * .18); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, y - r * 1.4, r * .5, r * .3, 0, 0, TAU); ctx.fill(); }
    else if (tipo === 'sombrero') { ctx.fillStyle = '#b58a4c'; ctx.beginPath(); ctx.ellipse(0, y - r * .6, r * 1.7, r * .45, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(0, y - r * .7, r * .8, Math.PI, TAU); ctx.fill(); }
    else if (tipo === 'capucha') { ctx.fillStyle = '#6e4a26'; ctx.beginPath(); ctx.arc(0, y, r * 1.2, Math.PI * .8, Math.PI * 2.2); ctx.fill(); }
    else if (tipo === 'aguila') { ctx.fillStyle = '#e0c068'; ctx.beginPath(); ctx.moveTo(-r, y - r * .4); ctx.lineTo(r * 1.6, y - r * .1); ctx.lineTo(-r * .2, y - r * 1.5); ctx.fill(); ctx.fillStyle = col; ctx.fillRect(-r * 1.6, y - r * 1.2, r * .5, r * 1.6); }
    else if (tipo === 'gorro') { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, y - r * .2, r * 1.05, Math.PI, TAU); ctx.fill(); }
  }
  function brazo(u, ang, largo, col, grosor) { // desde el hombro derecho
    const hx = u * .12, hy = -u * .7, ex = hx + Math.cos(ang) * u * (largo || .3), ey = hy + Math.sin(ang) * u * (largo || .3);
    ctx.strokeStyle = col || PIEL; ctx.lineWidth = u * (grosor || .075); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
    return [ex, ey];
  }
  function escudo(u, col, x, y, gr) {
    const s = gr || 1;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - u * .13 * s, y - u * .16 * s); ctx.lineTo(x + u * .13 * s, y - u * .16 * s); ctx.lineTo(x + u * .11 * s, y + u * .06 * s); ctx.lineTo(x, y + u * .18 * s); ctx.lineTo(x - u * .11 * s, y + u * .06 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = u * .03; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = u * .025; ctx.beginPath(); ctx.moveTo(x, y - u * .14 * s); ctx.lineTo(x, y + u * .14 * s); ctx.stroke();
  }
  function caballo(u, color, paso, manto) {
    const pata = paso * u * .12;
    ctx.strokeStyle = tono(color, .7); ctx.lineWidth = u * .07;
    for (const [dx, s] of [[-.3, 1], [-.18, -1], [.2, 1], [.32, -1]]) { ctx.beginPath(); ctx.moveTo(dx * u, -u * .32); ctx.lineTo(dx * u + pata * s, -u * .02); ctx.stroke(); }
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, -u * .4, u * .42, u * .15, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(u * .28, -u * .48); ctx.lineTo(u * .5, -u * .72); ctx.lineTo(u * .66, -u * .64); ctx.lineTo(u * .62, -u * .58); ctx.lineTo(u * .44, -u * .4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = tono(color, .5); ctx.lineWidth = u * .05; ctx.beginPath(); ctx.moveTo(-u * .4, -u * .44); ctx.quadraticCurveTo(-u * .55, -u * .35, -u * .5, -u * .2); ctx.stroke(); // cola
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = u * .025; ctx.beginPath(); ctx.ellipse(0, -u * .4, u * .42, u * .15, 0, 0, TAU); ctx.stroke();
    if (manto) { ctx.fillStyle = manto; ctx.beginPath(); ctx.moveTo(-u * .34, -u * .5); ctx.lineTo(u * .3, -u * .5); ctx.lineTo(u * .34, -u * .26); ctx.lineTo(-u * .38, -u * .26); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.stroke();
      ctx.strokeStyle = '#f0e6c8'; ctx.lineWidth = u * .025; ctx.beginPath(); ctx.moveTo(-u * .38, -u * .28); ctx.lineTo(u * .34, -u * .28); ctx.stroke(); }
  }
  function jinete(u, ropa, casco, col) {
    ctx.save(); ctx.translate(-u * .02, -u * .3);
    ctx.fillStyle = ropa; ctx.beginPath(); ctx.moveTo(-u * .12, -u * .3); ctx.lineTo(u * .12, -u * .3); ctx.lineTo(u * .1, -u * .66); ctx.lineTo(-u * .1, -u * .66); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = u * .03; ctx.stroke();
    ctx.translate(0, u * .2); cabeza(u * .95, casco, col); ctx.restore();
  }
  function rueda(x, y, r) { ctx.fillStyle = '#3e2a18'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = r * .3; ctx.beginPath(); ctx.arc(x, y, r * .6, 0, TAU); ctx.stroke(); }

  function unidad(sx, sy, u, forma, col, e) {
    ctx.save(); ctx.translate(sx, sy); if (e.dir < 0) ctx.scale(-1, 1);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (e.caido) { // unidad caída: queda tendida y se desvanece
      ctx.rotate(-Math.PI / 2 * 0.95); ctx.translate(u * .1, u * .25); ctx.globalAlpha *= .85; ctx.filter = 'grayscale(50%)';
    }
    const grande = forma === 'caballero' || forma === 'explorador' || forma === 'jinete' || forma === 'camello' || forma === 'carreta' || forma === 'mangonel' || forma === 'ariete' || forma === 'trebuchet' || forma === 'canon' || forma === 'escorpion';
    if (!e.caido) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 0, u * (forma === 'elefante' ? .6 : grande ? .5 : .26), u * .1, 0, 0, TAU); ctx.fill(); }
    const paso = e.mov ? Math.sin(e.fase * 12) : 0, golpe = e.pelea ? Math.sin(e.fase * 16) : 0, osc = tono(col, .6);
    switch (forma) {
      case 'aldeano': {
        piernas(u, paso, '#5a4a32'); torso(u, '#c7a46c'); ctx.fillStyle = col; ctx.fillRect(-u * .15, -u * .5, u * .3, u * .07);
        cabeza(u, 'sombrero', col);
        const herr = herramienta(e.obj);
        const a = e.trab ? (herr === 'azada' || herr === 'cesta' ? .9 + Math.sin(e.fase * 7) * .5 : -1.3 + Math.abs(Math.sin(e.fase * 8)) * 1.9) : .9;
        const [mx, my] = brazo(u, a, .28, '#c7a46c');
        ctx.strokeStyle = '#6b4a24'; ctx.lineWidth = u * .05;
        const tx = mx + Math.cos(a - .3) * u * .3, ty = my + Math.sin(a - .3) * u * .3;
        if (herr === 'cesta') { ctx.fillStyle = '#a7783c'; ctx.fillRect(mx - u * .08, my - u * .02, u * .16, u * .12); ctx.fillStyle = '#d23a5a'; ctx.fillRect(mx - u * .06, my - u * .04, u * .12, u * .04); }
        else {
          ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(tx, ty); ctx.stroke();
          ctx.fillStyle = METAL; ctx.strokeStyle = '#555'; ctx.lineWidth = u * .02;
          if (herr === 'pico') { ctx.beginPath(); ctx.moveTo(tx - u * .1, ty + u * .04); ctx.quadraticCurveTo(tx, ty - u * .06, tx + u * .1, ty + u * .04); ctx.lineWidth = u * .04; ctx.strokeStyle = METAL; ctx.stroke(); }
          else if (herr === 'martillo') { ctx.fillRect(tx - u * .07, ty - u * .04, u * .14, u * .08); }
          else if (herr === 'azada') { ctx.fillRect(tx - u * .02, ty, u * .1, u * .05); }
          else { ctx.beginPath(); ctx.moveTo(tx, ty - u * .05); ctx.lineTo(tx + u * .09, ty - u * .07); ctx.lineTo(tx + u * .08, ty + u * .06); ctx.lineTo(tx, ty + u * .04); ctx.fill(); }
        }
        break;
      }
      case 'espadachin': case 'aguila': case 'lancero': {
        piernas(u, paso); torso(u, forma === 'aguila' ? '#c9a14a' : col, 1.1);
        if (forma !== 'aguila') { ctx.fillStyle = METAL; ctx.fillRect(-u * .15, -u * .76, u * .3, u * .14); }
        cabeza(u, forma === 'aguila' ? 'aguila' : 'casco', col);
        if (forma === 'lancero') {
          const a = e.pelea ? -.15 + golpe * .25 : -1.35;
          const [mx, my] = brazo(u, .5, .22);
          ctx.strokeStyle = '#7a5530'; ctx.lineWidth = u * .045; ctx.beginPath(); ctx.moveTo(mx - Math.cos(a) * u * .45, my - Math.sin(a) * u * .45); ctx.lineTo(mx + Math.cos(a) * u * .75, my + Math.sin(a) * u * .75); ctx.stroke();
          const px = mx + Math.cos(a) * u * .75, py = my + Math.sin(a) * u * .75; ctx.fillStyle = METAL2; ctx.beginPath(); ctx.moveTo(px + Math.cos(a) * u * .14, py + Math.sin(a) * u * .14); ctx.lineTo(px - Math.sin(a) * u * .04, py + Math.cos(a) * u * .04); ctx.lineTo(px + Math.sin(a) * u * .04, py - Math.cos(a) * u * .04); ctx.fill();
          escudo(u, col, -u * .16, -u * .55, .8);
        } else {
          const a = e.pelea ? -1.6 + (golpe + 1) * .9 : -.9;
          const [mx, my] = brazo(u, a + .6, .24, col);
          ctx.strokeStyle = forma === 'aguila' ? '#5a3a1a' : METAL2; ctx.lineWidth = u * .045; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a) * u * .42, my + Math.sin(a) * u * .42); ctx.stroke();
          ctx.strokeStyle = '#6b4a24'; ctx.lineWidth = u * .06; ctx.beginPath(); ctx.moveTo(mx - Math.sin(a) * u * .06, my + Math.cos(a) * u * .06); ctx.lineTo(mx + Math.sin(a) * u * .06, my - Math.cos(a) * u * .06); ctx.stroke();
          escudo(u, forma === 'aguila' ? '#c9a14a' : col, -u * .17, -u * .55, 1);
        }
        break;
      }
      case 'arquero': case 'arcabuz': case 'hostigador': {
        piernas(u, paso); torso(u, forma === 'hostigador' ? '#7d8a4a' : col);
        ctx.fillStyle = CUERO; ctx.fillRect(-u * .2, -u * .78, u * .08, u * .3); // carcaj
        cabeza(u, forma === 'arquero' ? 'capucha' : forma === 'arcabuz' ? 'gorro' : 'casco', col);
        if (forma === 'arquero') {
          const tens = e.pelea || e.tira ? (Math.sin(e.fase * 6) + 1) / 2 : 0;
          const [mx, my] = brazo(u, -.15, .3);
          ctx.strokeStyle = '#6b4a24'; ctx.lineWidth = u * .045; ctx.beginPath(); ctx.arc(mx - u * .02, my, u * .28, -1.25, 1.25); ctx.stroke();
          ctx.strokeStyle = '#e8e0d0'; ctx.lineWidth = u * .015; ctx.beginPath(); ctx.moveTo(mx + Math.cos(-1.25) * u * .28 - u * .02, my + Math.sin(-1.25) * u * .28); ctx.lineTo(mx - u * .1 * tens - u * .02, my); ctx.lineTo(mx + Math.cos(1.25) * u * .28 - u * .02, my + Math.sin(1.25) * u * .28); ctx.stroke();
        } else if (forma === 'arcabuz') {
          brazo(u, .1, .26); ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = u * .06; ctx.beginPath(); ctx.moveTo(-u * .05, -u * .66); ctx.lineTo(u * .6, -u * .74); ctx.stroke();
          if (e.tira && Math.sin(e.fase * 4) > .8) { ctx.fillStyle = 'rgba(255,220,120,.9)'; ctx.beginPath(); ctx.arc(u * .66, -u * .75, u * .07, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(220,220,220,.5)'; ctx.beginPath(); ctx.arc(u * .8, -u * .8, u * .12, 0, TAU); ctx.fill(); }
        } else {
          const a = e.tira ? -1.1 + Math.sin(e.fase * 5) * .5 : -1.4;
          const [mx, my] = brazo(u, a + .5, .25);
          ctx.strokeStyle = '#7a5530'; ctx.lineWidth = u * .035; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a) * u * .5, my + Math.sin(a) * u * .5); ctx.stroke();
          escudo(u, col, -u * .16, -u * .52, 1.25);
        }
        break;
      }
      case 'monje': {
        ctx.fillStyle = '#7b5126'; ctx.beginPath(); ctx.moveTo(-u * .2, -u * .01); ctx.lineTo(u * .2, -u * .01); ctx.lineTo(u * .12, -u * .78); ctx.quadraticCurveTo(0, -u * .84, -u * .12, -u * .78); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = u * .03; ctx.stroke();
        ctx.fillStyle = col; ctx.fillRect(-u * .14, -u * .52, u * .28, u * .05);
        cabeza(u, 'pelado', col); ctx.fillStyle = '#5a3a1a'; ctx.beginPath(); ctx.arc(0, -u * .9, u * .1, Math.PI * .9, Math.PI * 2.1); ctx.fill();
        ctx.strokeStyle = '#6b4a24'; ctx.lineWidth = u * .045; ctx.beginPath(); ctx.moveTo(u * .2, 0); ctx.lineTo(u * .2, -u * 1.05); ctx.stroke();
        if (e.pelea || e.tira) { ctx.fillStyle = 'rgba(255,240,160,.5)'; ctx.beginPath(); ctx.arc(u * .2, -u * 1.05, u * .14 * (1 + Math.sin(e.fase * 5) * .3), 0, TAU); ctx.fill(); }
        break;
      }
      case 'caballero': case 'explorador': case 'jinete': case 'camello': {
        const pata = e.mov ? Math.sin(e.fase * 15) : 0;
        if (forma === 'camello') {
          ctx.strokeStyle = '#a07a48'; ctx.lineWidth = u * .07; for (const [dx, s] of [[-.28, 1], [-.16, -1], [.2, 1], [.3, -1]]) { ctx.beginPath(); ctx.moveTo(dx * u, -u * .4); ctx.lineTo(dx * u + pata * s * u * .1, -u * .02); ctx.stroke(); }
          ctx.fillStyle = '#c9a26a'; ctx.beginPath(); ctx.ellipse(0, -u * .48, u * .38, u * .14, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(-u * .05, -u * .62, u * .15, u * .12, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#c9a26a'; ctx.lineWidth = u * .09; ctx.beginPath(); ctx.moveTo(u * .3, -u * .5); ctx.quadraticCurveTo(u * .45, -u * .55, u * .45, -u * .85); ctx.stroke(); ctx.fillStyle = '#c9a26a'; ctx.beginPath(); ctx.ellipse(u * .52, -u * .86, u * .1, u * .06, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = col; ctx.fillRect(-u * .22, -u * .56, u * .3, u * .1);
          ctx.translate(0, -u * .15);
        } else caballo(u, forma === 'explorador' ? '#9a6b3e' : forma === 'jinete' ? '#7d5434' : '#5c3d26', pata, forma === 'caballero' ? col : null);
        jinete(u, forma === 'caballero' ? METAL : col, forma === 'caballero' ? 'yelmo' : forma === 'jinete' ? 'gorro' : 'casco', col);
        if (forma === 'jinete') { ctx.strokeStyle = '#6b4a24'; ctx.lineWidth = u * .04; ctx.beginPath(); ctx.arc(u * .16, -u * .82, u * .2, -1.2, 1.2); ctx.stroke(); }
        else if (forma === 'caballero' || forma === 'camello') { const a = e.pelea ? -.3 + golpe * .25 : -.75; ctx.strokeStyle = '#d9d0c0'; ctx.lineWidth = u * .04; ctx.beginPath(); ctx.moveTo(-u * .15, -u * .72 - Math.sin(a) * u * .1); ctx.lineTo(u * .12 + Math.cos(a) * u * .75, -u * .78 + Math.sin(a) * u * .75); ctx.stroke(); escudo(u, col, -u * .14, -u * .72, .75); }
        else { const a = e.pelea ? -1.4 + (golpe + 1) * .8 : -.6; ctx.strokeStyle = METAL2; ctx.lineWidth = u * .035; ctx.beginPath(); ctx.moveTo(u * .1, -u * .8); ctx.lineTo(u * .1 + Math.cos(a) * u * .36, -u * .8 + Math.sin(a) * u * .36); ctx.stroke(); }
        break;
      }
      case 'elefante': {
        const pata = e.mov ? Math.sin(e.fase * 10) * u * .06 : 0;
        ctx.fillStyle = '#8d8a86'; for (const [dx, s] of [[-.35, 1], [-.18, -1], [.2, 1], [.36, -1]]) ctx.fillRect(dx * u - u * .07 + pata * s, -u * .4, u * .14, u * .4);
        ctx.beginPath(); ctx.ellipse(0, -u * .55, u * .5, u * .26, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(u * .48, -u * .62, u * .17, u * .16, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#8d8a86'; ctx.lineWidth = u * .08; ctx.beginPath(); ctx.moveTo(u * .6, -u * .58); ctx.quadraticCurveTo(u * .75, -u * .4, u * .68, -u * .15); ctx.stroke();
        ctx.strokeStyle = '#f2ede0'; ctx.lineWidth = u * .035; ctx.beginPath(); ctx.moveTo(u * .56, -u * .52); ctx.lineTo(u * .74, -u * .45); ctx.stroke();
        ctx.fillStyle = col; ctx.fillRect(-u * .26, -u * .9, u * .45, u * .14); ctx.fillStyle = '#b8862e'; ctx.fillRect(-u * .22, -u * 1.02, u * .37, u * .12);
        ctx.translate(-u * .02, -u * .3); jinete(u * .8, col, 'gorro', col);
        break;
      }
      case 'carreta': {
        caballo(u, '#8a5f3a', e.mov ? Math.sin(e.fase * 12) : 0, null);
        ctx.fillStyle = '#9a7244'; ctx.fillRect(-u * .95, -u * .62, u * .5, u * .3); ctx.fillStyle = col; ctx.fillRect(-u * .95, -u * .7, u * .5, u * .08);
        rueda(-u * .7, -u * .2, u * .14); break;
      }
      case 'ariete': {
        rueda(-u * .35, -u * .12, u * .13); rueda(u * .3, -u * .12, u * .13);
        ctx.fillStyle = '#7a5530'; ctx.fillRect(-u * .5, -u * .55, u * 1.0, u * .4);
        ctx.fillStyle = '#5a3d22'; ctx.beginPath(); ctx.moveTo(-u * .56, -u * .55); ctx.lineTo(0, -u * .9); ctx.lineTo(u * .56, -u * .55); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = u * .06; ctx.beginPath(); ctx.moveTo(-u * .5, -u * .56); ctx.lineTo(u * .5, -u * .56); ctx.stroke();
        ctx.fillStyle = '#4a3420'; ctx.fillRect(u * .45 + golpe * u * .08, -u * .42, u * .22, u * .12); ctx.fillStyle = METAL; ctx.fillRect(u * .62 + golpe * u * .08, -u * .44, u * .07, u * .16);
        break;
      }
      case 'mangonel': case 'escorpion': case 'canon': {
        rueda(-u * .3, -u * .12, u * .12); rueda(u * .3, -u * .12, u * .12);
        ctx.fillStyle = '#7a5530'; ctx.fillRect(-u * .45, -u * .32, u * .9, u * .14);
        ctx.fillStyle = col; ctx.fillRect(-u * .45, -u * .36, u * .9, u * .05);
        if (forma === 'mangonel') { const a = e.tira ? -2.4 + Math.max(0, Math.sin(e.fase * 3)) * 1.6 : -.6; ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = u * .06; ctx.beginPath(); ctx.moveTo(-u * .2, -u * .36); ctx.lineTo(-u * .2 + Math.cos(a) * u * .6, -u * .36 + Math.sin(a) * u * .6); ctx.stroke(); ctx.fillStyle = '#5a3d22'; ctx.beginPath(); ctx.arc(-u * .2 + Math.cos(a) * u * .6, -u * .36 + Math.sin(a) * u * .6, u * .08, 0, TAU); ctx.fill(); linea2(u * .1, -u * .36, -u * .05, -u * .62, '#5a3d22', u * .05); }
        else if (forma === 'escorpion') { ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = u * .05; ctx.beginPath(); ctx.moveTo(-u * .3, -u * .5); ctx.lineTo(u * .45, -u * .5); ctx.stroke(); ctx.beginPath(); ctx.arc(u * .2, -u * .5, u * .3, -1.2, 1.2); ctx.stroke(); }
        else { ctx.fillStyle = '#3d3d3d'; ctx.save(); ctx.translate(0, -u * .45); ctx.rotate(-.15); ctx.fillRect(-u * .3, -u * .08, u * .8, u * .16); ctx.restore(); if (e.tira && Math.sin(e.fase * 3) > .85) { ctx.fillStyle = 'rgba(255,200,90,.9)'; ctx.beginPath(); ctx.arc(u * .55, -u * .55, u * .1, 0, TAU); ctx.fill(); } }
        break;
      }
      case 'trebuchet': {
        rueda(-u * .4, -u * .1, u * .12); rueda(u * .4, -u * .1, u * .12);
        ctx.fillStyle = '#7a5530'; ctx.fillRect(-u * .55, -u * .28, u * 1.1, u * .12);
        linea2(-u * .35, -u * .28, 0, -u * 1.2, '#5a3d22', u * .07); linea2(u * .35, -u * .28, 0, -u * 1.2, '#5a3d22', u * .07);
        const a = e.tira ? -2.2 + Math.max(0, Math.sin(e.fase * 1.6)) * 2.6 : -2.6;
        linea2(0, -u * 1.2, Math.cos(a) * u * .9, -u * 1.2 + Math.sin(a) * u * .9, '#6b4a24', u * .06);
        ctx.fillStyle = '#4a4a4a'; ctx.fillRect(-Math.cos(a) * u * .3 - u * .1, -u * 1.2 - Math.sin(a) * u * .3 - u * .05, u * .2, u * .2);
        ctx.fillStyle = col; ctx.fillRect(-u * .55, -u * .32, u * 1.1, u * .05);
        break;
      }
      case 'galera': case 'transporte': case 'mercante': case 'pesquero': {
        const L = forma === 'pesquero' ? .45 : forma === 'transporte' ? .65 : .75;
        const ola = Math.sin(e.fase * 3) * u * .03;
        ctx.translate(0, ola);
        ctx.fillStyle = '#6b4424'; ctx.beginPath(); ctx.moveTo(-u * L, -u * .2); ctx.lineTo(u * L * 1.1, -u * .24); ctx.lineTo(u * L * .8, u * .06); ctx.lineTo(-u * L * .85, u * .06); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#3a2412'; ctx.lineWidth = u * .03; ctx.stroke();
        ctx.fillStyle = col; ctx.fillRect(-u * L, -u * .22, u * L * 2.05, u * .05);
        if (forma === 'galera') { ctx.strokeStyle = '#3a2412'; ctx.lineWidth = u * .025; for (let k = -2; k <= 2; k++) { const sw = Math.sin(e.fase * 6 + k) * u * .05; ctx.beginPath(); ctx.moveTo(k * u * .2, -u * .05); ctx.lineTo(k * u * .2 - u * .1 + sw, u * .14); ctx.stroke(); } }
        if (forma === 'mercante') { ctx.fillStyle = '#b08a52'; ctx.fillRect(-u * .4, -u * .38, u * .25, u * .16); ctx.fillRect(u * .05, -u * .38, u * .25, u * .16); }
        if (forma === 'pesquero') { ctx.strokeStyle = 'rgba(230,230,210,.7)'; ctx.lineWidth = u * .015; ctx.beginPath(); ctx.moveTo(u * .3, -u * .5); ctx.lineTo(u * .7, u * .1); ctx.stroke(); }
        linea2(0, -u * .2, 0, -u * 1.15, '#3a2412', u * .04);
        ctx.fillStyle = forma === 'galera' ? col : '#efe6d0'; ctx.beginPath(); ctx.moveTo(u * .03, -u * 1.1); ctx.quadraticCurveTo(u * .5, -u * .7, u * .03, -u * .32); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke();
        if (forma !== 'galera') { ctx.fillStyle = col; ctx.fillRect(u * .03, -u * 1.15, u * .18, u * .08); }
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = u * .025; ctx.beginPath(); ctx.arc(-u * L * .9, u * .05, u * .1, 0, Math.PI); ctx.arc(u * L, u * .02, u * .1, 0, Math.PI); ctx.stroke();
        break;
      }
    }
    ctx.restore();
  }
  function linea2(x1, y1, x2, y2, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function chispa(x, y) {
    const r = tw * .12 * (1 + Math.sin(ahora / 40) * .3);
    ctx.strokeStyle = 'rgba(255,245,180,.95)'; ctx.lineWidth = Math.max(1, tw / 50);
    ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4 + ahora / 200; ctx.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.stroke();
  }

  const formas = new Map();
  // ---------- Cuadro ----------
  // o = { ctx, M, dpr, T, ahora, W, H, uds: [{x,y,j,clase,mov,trab,dir,pelea,id,alpha}], nombres, colorDe, enemigos(j1,j2) }
  function dibujar(o) {
    ctx = o.ctx; dpr = o.dpr; ahora = o.ahora;
    const M = o.M, T = o.T, W = o.W, H = o.H, dim = P.meta.dim;
    const a = M.a, b = M.b, cc = M.c, d = M.d, e = M.e, f = M.f;
    tw = a + cc; hz = tw * .55; kx = Math.hypot(a, cc); ky = Math.hypot(b, d); est = ESTILOS.europeo;
    PX = (x, y) => a * x + cc * y + e; PY = (x, y, z) => b * x + d * y + f - (z || 0) * hz;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0d0b09'; ctx.fillRect(0, 0, W, H);
    // terreno
    ctx.setTransform(M); ctx.imageSmoothingEnabled = true; ctx.drawImage(tex, 0, 0, dim, dim);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const margen = tw * 3;
    const enPantalla = (x, y) => { const sx = PX(x, y), sy = PY(x, y); return sx > -margen && sx < W + margen && sy > -margen && sy < H + margen * 1.5; };
    const css = tw / dpr; // ancho de casilla en px de pantalla
    // granjas y suelo
    for (const ed of P.edificios) if (ed.def.dib === 'granja' && ed.t <= T && !(ed.muerte <= T) && o.visibles[ed.j] && enPantalla(ed.x, ed.y)) {
      if (css < 5) cara([[ed.x - 1.5, ed.y - 1.5, 0], [ed.x + 1.5, ed.y - 1.5, 0], [ed.x + 1.5, ed.y + 1.5, 0], [ed.x - 1.5, ed.y + 1.5, 0]], '#a08040', false);
      else if (!(ed.muerte <= T)) granja(ed, T, o.colorDe(ed.j));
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
      if (ed.muerte <= T) { if (T < ed.muerte + 30000 && !ed.casillas && enPantalla(ed.x, ed.y)) cosas.push({ p: PY(ed.x, ed.y), ruina: ed }); if (!ed.casillas) continue; }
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
        est = o.estiloDe(k.ed.j);
        const r = edificio(k.ed, T, o.colorDe(k.ed.j), k.ed.atacado);
        if (r) barras.push([k.ed, r.prog]);
      } else if (k.ruina) {
        if (css >= 5) ruinas(k.ruina.x, k.ruina.y, (k.ruina.def.t || 2) / 2, T, k.ruina.muerte);
      } else if (k.muro) {
        est = o.estiloDe(k.muro.j);
        muro(k.muro, T, o.colorDe(k.muro.j));
      } else {
        const un = k.un, sx = PX(un.x, un.y), sy = PY(un.x, un.y);
        ctx.globalAlpha = un.alpha;
        if (css < 7) { if (!un.caido) { ctx.fillStyle = o.colorDe(un.j); ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.6 * dpr, tw * .3), 0, TAU); ctx.fill(); } }
        else {
          const clave = (un.nombre || '') + '|' + un.clase;
          let forma = formas.get(clave); if (!forma) { forma = formaUnidad(un.nombre, un.clase); formas.set(clave, forma); }
          if (esAgua(un.x, un.y) && !/galera|transporte|mercante|pesquero/.test(forma)) forma = 'transporte';
          const tam = forma === 'elefante' ? u * 1.25 : /galera|transporte|mercante/.test(forma) ? u * 1.4 : forma === 'trebuchet' ? u * 1.2 : u;
          unidad(sx, sy, tam, forma, o.colorDe(un.j), { mov: un.mov, trab: un.trab, dir: un.dir, pelea: un.pelea, tira: !!un.blanco, obj: un.obj, caido: un.caido, fase: ahora / 1000 + (un.id % 97) * .37 });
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
        if (ed.t > T || ed.muerte <= T || !o.visibles[ed.j] || ed.casillas || /House|Farm|Fish Trap|Pasture/.test(ed.nombre) || !enPantalla(ed.x, ed.y)) continue;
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
    for (const ed of P.edificios) if (ed.t <= o.T && !(ed.muerte <= o.T) && o.visibles[ed.j]) { g.fillStyle = o.colorDe(ed.j); const t = ed.casillas ? 1 : Math.max(2, ed.def.t || 2); g.fillRect(ed.x - t / 2, ed.y - t / 2, t, t); }
    for (const u of o.uds) { if (u.caido) continue; g.fillStyle = o.colorDe(u.j); g.fillRect(u.x - 1, u.y - 1, 2, 2); }
    // recuadro de la cámara
    if (o.inv) {
      g.strokeStyle = '#fff'; g.lineWidth = 1.5 / s; g.beginPath();
      o.inv.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.stroke();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    return M;
  }

  return { ESTILOS, preparar, dibujar, dibujarMini, defEd, claseUnidad, NOMBRE_CLASE, esAgua: (x, y) => esAgua(x, y), hash };
})();
