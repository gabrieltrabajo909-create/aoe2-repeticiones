// Lee las repeticiones en segundo plano con Python (Pyodide + mgz), sin servidor.
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
const RUEDAS = ['construct-2.8.16-py2.py3-none-any.whl', 'aocref-2.0.42-py3-none-any.whl',
  'tabulate-0.10.0-py3-none-any.whl', 'mgz-1.8.51-py3-none-any.whl'];

importScripts(PYODIDE + 'pyodide.js');

let listo = null;
function preparar() {
  if (listo) return listo;
  listo = (async () => {
    postMessage({ estado: 'Cargando Python…' });
    const py = await loadPyodide({ indexURL: PYODIDE });
    postMessage({ estado: 'Cargando el lector de repeticiones…' });
    await py.loadPackage('micropip');
    try { await py.loadPackage('hashlib'); } catch (e) { /* en algunas versiones ya viene incluido */ }
    const base = new URL('py/', self.location.href).href;
    const mp = py.pyimport('micropip');
    await mp.install(RUEDAS.map(r => base + r), { deps: false });
    const codigo = await (await fetch(base + 'leer.py')).text();
    py.FS.writeFile('/home/pyodide/leer.py', codigo);
    py.runPython('import sys; sys.path.insert(0, "/home/pyodide"); from leer import leer');
    return py;
  })();
  listo.catch(() => { listo = null; });
  return listo;
}

onmessage = async (e) => {
  try {
    const py = await preparar();
    if (!e.data || !e.data.archivo) { postMessage({ preparado: true }); return; }
    postMessage({ estado: 'Leyendo la partida…' });
    const leer = py.globals.get('leer');
    const json = leer(new Uint8Array(e.data.archivo));
    leer.destroy();
    postMessage({ resultado: json });
  } catch (err) {
    postMessage({ error: String(err && err.message || err) });
  }
};
