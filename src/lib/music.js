export const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const mod = (n) => ((n % 12) + 12) % 12;

const CHORD =
  /^([A-G])(#{1,2}|b{1,2})?((?:maj|min|dim|aug|sus|add|m|M|[0-9]|#|b|\+|-|º|°|ø|\([^)\s]*\))*)(?:\/([A-G])(#{1,2}|b{1,2})?)?$/;

function noteIndex(letter, acc = '') {
  return mod(BASE[letter] + [...acc].reduce((n, c) => n + (c === '#' ? 1 : -1), 0));
}
const isMinor = (key) => /^[A-G][#b]?m/.test(key || '');
export function keyIndex(key) {
  const m = /^([A-G])(#|b)?/.exec(key || '');
  return m ? noteIndex(m[1], m[2]) : 0;
}
export const transposeKey = (key, n) => KEYS[mod(keyIndex(key) + n)] + (isMinor(key) ? 'm' : '');
/** Semitons de um tom ao outro. */
export const interval = (from, to) => mod(keyIndex(to) - keyIndex(from));

export function transposeChord(chord, n) {
  const m = CHORD.exec(chord);
  if (!m || mod(n) === 0) return chord;
  const [, root, acc, suffix, bass, bassAcc] = m;
  const move = (l, a) => KEYS[mod(noteIndex(l, a) + n)];
  return move(root, acc) + suffix + (bass ? '/' + move(bass, bassAcc) : '');
}

/** Pedaços da linha de acordes: [{ text, at, chord }] (ignora espaços). */
function pieces(line) {
  const out = [];
  const push = (text, at) => text && out.push({ text, at, chord: CHORD.test(text) });
  for (const m of line.matchAll(/[|,]|[^\s|,]+/g)) {
    // "(D4", "D)" e "(Em)": o parêntese fica de fora para o acorde poder mudar de tom
    const [, open, body, close] = /^(\(?)(.*?)(\)?)$/.exec(m[0]);
    const inner = [[open, body, close], [open, body + close, ''], ['', open + body, close]].find((x) => CHORD.test(x[1]));
    if (!inner || CHORD.test(m[0])) push(m[0], m.index);
    else {
      push(inner[0], m.index);
      push(inner[1], m.index + inner[0].length);
      push(inner[2], m.index + inner[0].length + inner[1].length);
    }
  }
  return out;
}
const FILLER = /^([|,]|[-–—.:%/()~]+|\(?\d+[xX]\)?|[xX]\d+|\([^)]*\)?|[^()\s]*\)|N\.?C\.?)$/;

export function isChordLine(line) {
  const p = pieces(line);
  if (!p.some((x) => x.chord) && !/^[\s|]*\|[\s|]*$/.test(line)) return false;
  return p.every((x) => x.chord || FILLER.test(x.text));
}

/** Texto colado de sites e apps traz caracteres invisíveis que escondem acordes e seções. */
export const tidy = (text) =>
  (text || '')
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, '')
    .replace(/\t/g, '    ')
    .replace(/[\u00a0\u2000-\u200a\u202f]/g, ' ')
    .replace(/♯/g, '#')
    .replace(/♭/g, 'b');

/* ---------- Formatação: *negrito*  {u:sublinhado}  {vermelho:texto} ---------- */
export const COLORS = {
  vermelho: '#ef4444',
  azul: '#3b82f6',
  verde: '#16a34a',
  laranja: '#f59e0b',
  roxo: '#a855f7',
  cinza: '#6b7280',
};
const OPEN = new RegExp(`^\\{(u|${Object.keys(COLORS).join('|')}):`);

/** Texto com marcação -> lista de caracteres com estilo. */
export function parseStyles(raw) {
  const chars = [];
  const stack = [];
  let bold = false;
  for (let i = 0; i < raw.length; ) {
    const open = OPEN.exec(raw.slice(i));
    if (open && raw.indexOf('}', i) > 0) {
      stack.push(open[1]);
      i += open[0].length;
      continue;
    }
    if (raw[i] === '}' && stack.length) {
      stack.pop();
      i++;
      continue;
    }
    if (raw[i] === '*' && (bold || /^\*[^\s*][^*]*\*/.test(raw.slice(i)))) {
      bold = !bold;
      i++;
      continue;
    }
    chars.push({
      c: raw[i],
      b: bold,
      u: stack.includes('u'),
      color: stack.filter((s) => s !== 'u').at(-1) || null,
    });
    i++;
  }
  return chars;
}

function toSpans(chars) {
  const out = [];
  for (const { c, b, u, color } of chars) {
    const last = out.at(-1);
    if (last && last.b === b && last.u === u && last.color === color) last.text += c;
    else out.push({ text: c, b, u, color });
  }
  return out;
}

/** Caracteres com estilo -> texto com marcação (o inverso de parseStyles). */
export function toMarkup(chars) {
  return toSpans(chars)
    .map(({ text, b, u, color }) => {
      const [, before, body, after] = /^(\s*)(.*?)(\s*)$/.exec(text);
      if (!body || body.includes('}')) return text;
      let out = b && !body.includes('*') ? `*${body}*` : body;
      if (u) out = `{u:${out}}`;
      if (color) out = `{${color}:${out}}`;
      return before + out + after;
    })
    .join('');
}

/** Transpõe mantendo cada acorde na sua coluna, sobre a mesma sílaba. */
function transposeChars(chars, n) {
  if (mod(n) === 0) return chars;
  const plain = chars.map((x) => x.c).join('');
  const out = [];
  let end = 0; // fim do pedaço anterior na linha original
  for (const p of pieces(plain)) {
    const text = p.chord ? transposeChord(p.text, n) : p.text;
    const gap = p.at > end ? 1 : 0;
    while (out.length < p.at || (gap && out.length && out.at(-1).c !== ' ')) out.push({ c: ' ', b: false, u: false, color: null });
    for (const c of text) out.push({ ...chars[p.at], c });
    end = p.at + p.text.length;
  }
  return out;
}

/** A cifra inteira em outro tom, preservando letra, seções e formatação. */
export const transposeContent = (content, n) =>
  tidy(content).split('\n')
    .map((raw) => {
      const chars = parseStyles(raw.trimEnd());
      return isChordLine(chars.map((x) => x.c).join('')) ? toMarkup(transposeChars(chars, n)) : raw;
    })
    .join('\n');

/** "Música" ou "Música (tom G)" -> "Música (tom A)" */
export const versionTitle = (title, key) => `${title.replace(/\s*\(tom [^)]*\)\s*$/i, '')} (tom ${key})`;

/** Cifra em texto -> seções: [{ title, note, lines: [{ chords, spans, text }] }] */
export function parseSong(content, semitones = 0) {
  const sections = [];
  let cur = null;
  const str = (chars) => chars.map((x) => x.c).join('');
  const open = (title, note) =>
    sections.push((cur = { title: str(title), titleSpans: toSpans(title), note: str(note), noteSpans: toSpans(note), lines: [] }));
  for (const raw of tidy(content).split('\n')) {
    let chars = parseStyles(raw.trimEnd());
    const plain = str(chars);
    const head = /^\s*\[\s*([^\]]+?)\s*\]\s*(.*)$/.exec(plain);
    if (head && !CHORD.test(head[1])) {
      const from = plain.indexOf(head[1], plain.indexOf('[') + 1);
      open(chars.slice(from, from + head[1].length), chars.slice(plain.length - head[2].length));
      continue;
    }
    if (!cur) open([], []);
    const chords = isChordLine(plain);
    if (chords) chars = transposeChars(chars, semitones);
    cur.lines.push({ chords, spans: toSpans(chars), text: str(chars) });
  }
  for (const s of sections) {
    while (s.lines.length && !s.lines.at(-1).text.trim()) s.lines.pop();
    while (s.lines.length && !s.lines[0].text.trim()) s.lines.shift();
  }
  return sections.filter((s) => s.title || s.lines.length);
}

/** Capotraste que deixa os acordes em formas abertas (C, D, E, G, A). */
export function suggestCapo(key) {
  const easy = isMinor(key) ? [9, 4, 2] : [0, 2, 4, 7, 9];
  for (let capo = 0; capo < 8; capo++) {
    if (easy.includes(mod(keyIndex(key) - capo))) return { capo, shape: transposeKey(key, -capo) };
  }
  return { capo: 0, shape: key };
}

/** Músicas do setlist na ordem, já com o tom em que serão tocadas. */
export const setlistItems = (setlist, songs) =>
  setlist.items
    .map((i) => ({ ...i, song: songs.find((s) => s.id === i.song_id) }))
    .filter((i) => i.song)
    .map((i) => ({ ...i, key: i.key || songKey(i.song), capo: i.song.capo }));
export const setlistSongUrl = (setlistId, item, n) =>
  `/musica/${item.song_id}?tom=${encodeURIComponent(item.key)}&setlist=${setlistId}&n=${n}`;

export const songKey = (song) => song.current_key || song.original_key;
export const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const fmtDate = (d) => (d ? d.split('-').reverse().join('/') : 'Sem data');
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
