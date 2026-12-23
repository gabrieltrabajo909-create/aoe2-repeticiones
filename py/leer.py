# Convierte un .aoe2record en un JSON compacto para el visor.
# Corre dentro del navegador (Pyodide) usando la librería mgz.
import io
import json
import pkgutil
import zipfile

from mgz.model import parse_match


def ms(td):
    return int(td.total_seconds() * 1000)


REBANO = ('sheep', 'goat', 'cow', 'llama', 'turkey', 'pig', 'buffalo', 'goose', 'yak')
JABALI = ('boar', 'javelina', 'elephant', 'rhino', 'hippo', 'pig, wild', 'bear')
FIERA = ('wolf', 'lion', 'jaguar', 'tiger', 'crocodile', 'leopard', 'hyena', 'snow leopard', 'bear')


def clasificar_gaia(nombre, clase):
    """Devuelve (tipo, variante) o None."""
    n = (nombre or '').lower()
    if 'gold' in n:
        return 'oro', ''
    if 'stone' in n:
        return 'piedra', ''
    if 'forage' in n or 'fruit bush' in n or 'berry' in n:
        return 'bayas', ''
    if 'relic' in n:
        return 'reliquia', ''
    if 'fish' in n or 'shore' in n or 'marlin' in n or 'dorado' in n or 'snapper' in n or 'tuna' in n or 'salmon' in n:
        return 'pez', ''
    if 'tree' in n or 'bamboo' in n:
        if 'palm' in n:
            return 'arbol', 'palmera'
        if 'pine' in n or 'snow' in n or 'fir' in n or 'cypress' in n or 'conifer' in n:
            return 'arbol', 'pino'
        if 'bamboo' in n:
            return 'arbol', 'bambu'
        return 'arbol', ''
    if clase == 70 and nombre and not any(x in n for x in ('hawk', 'falcon', 'vulture', 'stork', 'macaw', 'seagull', 'flare', 'eagle')):
        if any(x in n for x in FIERA):
            return 'animal', 'fiera'
        if any(x in n for x in JABALI):
            return 'animal', 'jabali'
        if any(x in n for x in REBANO):
            return 'animal', 'rebano'
        return 'animal', 'caza'
    return None


# Órdenes que mueven unidades a un punto del mapa.
MUEVEN = {'Move', 'Order', 'Patrol', 'Gather', 'Target', 'Attack Ground', 'Attack Move', 'Pack Trebuchet', 'Unpack Trebuchet'}


def abrir(datos):
    if hasattr(datos, 'to_bytes'):  # Uint8Array que llega desde JavaScript
        datos = datos.to_bytes()
    datos = bytes(datos)
    if datos[:2] == b'PK':  # .zip descargado de aoe2insights / aoe2companion
        with zipfile.ZipFile(io.BytesIO(datos)) as z:
            nombres = [n for n in z.namelist() if n.lower().endswith(('.aoe2record', '.mgz', '.mgx', '.mgl'))]
            if not nombres:
                raise ValueError('El .zip no tiene ninguna repetición (.aoe2record) adentro.')
            datos = z.read(nombres[0])
    return datos


def leer(datos):
    m = parse_match(io.BytesIO(abrir(datos)))
    dim = m.map.dimension

    jugadores = []
    num_a_idx = {}
    for i, p in enumerate(m.players):
        num_a_idx[p.number] = i
        iniciales = []
        for o in p.objects:
            if o.position is None or not o.name:
                continue
            iniciales.append([round(o.position.x, 1), round(o.position.y, 1), o.name, o.instance_id])
        jugadores.append({
            'n': p.number, 'nombre': p.name, 'civ': p.civilization, 'color': p.color_id,
            'equipo': p.team_id if isinstance(p.team_id, int) else (p.team_id[0] if p.team_id else None),
            'gano': p.winner, 'eapm': p.eapm,
            'pos': [p.position.x, p.position.y] if p.position else None,
            'obj': iniciales,
        })

    def idx(jug):
        if jug is None:
            return -1
        return num_a_idx.get(jug.number, -1)

    gaia = []
    for g in m.gaia:
        k = clasificar_gaia(g.name, g.class_id)
        if k and g.position:
            gaia.append([round(g.position.x, 1), round(g.position.y, 1), k[0], k[1]])

    terreno = [t.terrain for t in m.map.tiles]
    # Colores del minimapa del juego para cada terreno (subida, plano, bajada)
    colores = {}
    try:
        ref = json.loads(pkgutil.get_data('aocref', f'data/datasets/{m.dataset_id}.json'))['terrain']
        for tid in set(terreno):
            c = ref.get(str(tid), {}).get('colors')
            if c:
                colores[tid] = [c.get('up'), c.get('level'), c.get('down'), ref[str(tid)].get('name', '')]
    except Exception:
        pass
    altura = [t.elevation for t in m.map.tiles]

    eventos = []  # [t_ms, jugador, tipo, x, y, texto, ids, extra, objetivo]
    for e in m.inputs:
        if e.player is None or e.type in (None, 'Error'):
            continue
        t = ms(e.timestamp)
        j = idx(e.player)
        pl = e.payload or {}
        ids = [x for x in pl.get('object_ids', []) if x < 2000000][:60]
        x = y = None
        if e.position is not None:
            x, y = round(e.position.x, 2), round(e.position.y, 2)
        tipo = e.type
        tid = pl.get('target_id')
        tid = tid if isinstance(tid, int) and 0 < tid < 2000000 else None
        n0 = len(eventos)
        if tipo == 'Build':
            eventos.append([t, j, 'edificio', x, y, e.param or pl.get('building'), ids, None])
        elif tipo == 'Wall':
            eventos.append([t, j, 'muro', x, y, e.param or pl.get('building'), ids,
                            [pl.get('x_end'), pl.get('y_end')]])
        elif tipo == 'Research':
            eventos.append([t, j, 'tecnologia', None, None, e.param or pl.get('technology'), ids[:4], None])
        elif tipo == 'Queue':
            eventos.append([t, j, 'unidad', None, None, e.param or pl.get('unit'), ids[:4], pl.get('amount', 1)])
        elif tipo == 'Chat':
            eventos.append([t, j, 'chat', None, None, pl.get('message', ''), [], None])
        elif tipo == 'Resign':
            eventos.append([t, j, 'rendicion', None, None, None, [], None])
        elif tipo in ('Sell', 'Buy'):
            eventos.append([t, j, 'mercado', None, None, ('Vende ' if tipo == 'Sell' else 'Compra ') + str(pl.get('resource')), [], None])
        elif tipo == 'Delete':
            eventos.append([t, j, 'borrar', None, None, None, ids, None])
        elif tipo == 'Repair' and x is not None:
            eventos.append([t, j, 'mover', x, y, e.param, ids, 'Repair'])
        elif tipo in MUEVEN and x is not None:
            eventos.append([t, j, 'mover', x, y, e.param if tipo != 'Move' else None, ids, tipo])
        elif x is not None or ids or tid:
            eventos.append([t, j, 'otro', x, y, tipo + (' ' + e.param if e.param else ''), ids, None])
        # objeto al que apunta la orden (para saber qué se atacó)
        if len(eventos) > n0:
            eventos[-1].append(tid)

    # Chat que mgz guarda aparte (por si no vino en inputs)
    if not any(ev[2] == 'chat' for ev in eventos):
        for c in m.chat:
            eventos.append([ms(c.timestamp), idx(c.player), 'chat', None, None, c.message, [], None])

    eventos.sort(key=lambda ev: ev[0])

    edades = [[ms(u.timestamp), idx(u.player), u.age.name] for u in (m.uptimes or [])]

    meta = {
        'mapa': m.map.name, 'dim': dim, 'duracion': ms(m.duration),
        'version': str(m.save_version), 'tipo': str(m.type), 'rankeada': m.rated,
        'velocidad': str(m.speed), 'poblacion': m.population,
        'fecha': m.timestamp.isoformat() if m.timestamp else None,
    }
    return json.dumps({'meta': meta, 'jugadores': jugadores, 'gaia': gaia, 'terreno': terreno,
                       'altura': altura, 'colores': colores, 'eventos': eventos, 'edades': edades},
                      ensure_ascii=False, separators=(',', ':'))
