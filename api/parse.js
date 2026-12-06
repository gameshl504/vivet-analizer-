export const config = { runtime: 'edge' };

const ALLOWED = ['https://vivet-eosin.vercel.app'];
const MAX_BYTES = 2 * 1024 * 1024;
const NOISE = /https?:|Conectado|Goles|Asistencias|Partidos|Entra y|Suerte|Hosting|OWNER|DISCORD|APUESTAS|CASINO/i;

function originOk(origin, host) {
  if (!origin) return false;
  if (ALLOWED.includes(origin)) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}

function json(obj, status, origin) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(origin) },
  });
}

// Lee un .hbr2: cabecera 'HBR2' + 8 bytes, luego deflate crudo desde el byte 12.
// Extrae goles (goleador y asistencia) y nombres de jugadores del chat del replay.
async function analyze(u8) {
  if (String.fromCharCode(...u8.slice(0, 4)) !== 'HBR2') throw new Error('Ese archivo no es un .hbr2');
  const stream = new Blob([u8.slice(12)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const body = await new Response(stream).arrayBuffer();
  const text = new TextDecoder('utf-8').decode(body);

  const goals = [];
  const re = /(Gol de|Definici\S*n limpia de) ([^.\n]{2,40}?)\./g;
  let m;
  while ((m = re.exec(text))) {
    const scorer = m[2].split(',')[0].trim();
    const near = text.slice(re.lastIndex, re.lastIndex + 300);
    const a = near.match(/ASISTENCIA \| ([^.\n]{2,40}?)\./);
    goals.push({ scorer, assist: a ? a[1].split(',')[0].trim() : '' });
  }

  const names = new Set();
  const add = n => {
    n = n.replace(/「.*$/, '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim();
    if (n.length >= 2 && !NOISE.test(n)) names.add(n);
  };
  for (const x of text.matchAll(/\| ([^:|\n]{2,40}?) ?: /g)) add(x[1]);
  goals.forEach(g => { add(g.scorer); if (g.assist) add(g.assist); });

  return { goals, players: [...names] };
}

export default async function handler(req) {
  const origin = req.headers.get('origin') || '';
  const host = req.headers.get('host') || '';
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405, origin);
  if (!originOk(origin, host)) return json({ error: 'Origen no permitido' }, 403, origin);

  const buf = await req.arrayBuffer();
  if (buf.byteLength > MAX_BYTES) return json({ error: 'El archivo es demasiado grande' }, 413, origin);
  try {
    return json(await analyze(new Uint8Array(buf)), 200, origin);
  } catch (e) {
    return json({ error: e.message || 'No se pudo leer el replay' }, 400, origin);
  }
}
