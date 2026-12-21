import { fmtDate, interval, parseSong, plural, songKey } from './music.js';

const GREEN = [27, 106, 82];
const M = 44, W = 595.28, H = 841.89, SIZE = 10.5, LH = 17;
// As fontes padrão do PDF não têm alguns símbolos.
const safe = (s) => s.replace(/[♪♫]/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\u2192/g, '->');
export const fileName = (s) => s.replace(/[\\/:*?"<>|]+/g, '-').trim();

function writer(doc) {
  const w = { y: M + 14 };
  const page = () => { doc.addPage(); w.y = M + 14; };
  const need = (h) => { if (w.y + h > H - 50) page(); };
  const font = (f, style, size, color) => { doc.setFont(f, style); doc.setFontSize(size); doc.setTextColor(...color); };
  const rule = (y, g) => { doc.setDrawColor(g); doc.setLineWidth(0.6); doc.line(M, y, W - M, y); };

  w.song = (song, key, capo = 0, lyricsOnly = false) => {
    font('helvetica', 'bold', 20, [20, 20, 20]);
    for (const l of doc.splitTextToSize(safe(song.title), W - 2 * M)) { doc.text(l, M, w.y); w.y += 23; }
    font('helvetica', 'normal', 11, [120, 120, 120]);
    const sub = [song.artist, lyricsOnly ? 'Letra' : `Tom: ${key}${capo ? ` (capo ${capo}ª casa)` : ''}`];
    doc.text(safe(sub.filter(Boolean).join(' — ')), M, w.y - 3);
    rule(w.y + 9, 200);
    w.y += 40;
    const cols = Math.floor((W - 2 * M) / (SIZE * 0.6));
    for (const s of parseSong(song.content, interval(songKey(song), key) - capo)) {
      const lines = lyricsOnly ? s.lines.filter((l) => !l.chords) : s.lines;
      if (lyricsOnly && !lines.some((l) => l.text.trim())) continue;
      need(70);
      if (s.title) {
        const t = safe(s.title.toUpperCase());
        font('helvetica', 'bold', 12, GREEN);
        doc.text(t, M, w.y);
        const x = M + doc.getTextWidth(t) + 12;
        if (s.note && !lyricsOnly) {
          font('helvetica', 'italic', 9.5, [120, 120, 120]);
          const note = doc.splitTextToSize(safe(s.note), W - M - x);
          doc.text(note, x, w.y);
          w.y += (note.length - 1) * 11;
        }
        rule(w.y + 7, 225);
        w.y += 23;
      }
      lines.forEach((l, i) => {
        // acorde nunca fica separado da letra na quebra de página
        need(l.chords && lines[i + 1] && !lines[i + 1].chords ? LH * 2 : LH);
        font('courier', l.chords ? 'bold' : 'normal', SIZE, l.chords ? GREEN : [25, 25, 25]);
        const text = safe(l.text);
        for (let k = 0; k < Math.max(1, text.length); k += cols) {
          if (k) need(LH);
          doc.text(text.slice(k, k + cols), M, w.y);
          w.y += text.trim() ? LH : LH * 0.7;
        }
      });
      w.y += 26;
    }
  };
  w.page = page; w.need = need; w.font = font; w.rule = rule;
  w.finish = (name) => {
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      font('helvetica', 'normal', 9, [150, 150, 150]);
      doc.text(`${i} / ${n}`, W / 2, H - 30, { align: 'center' });
    }
    doc.save(`${fileName(name)}.pdf`);
  };
  return w;
}
const create = async () => {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  return [doc, writer(doc)];
};

export async function songPdf(song, key, capo, lyricsOnly) {
  const [, w] = await create();
  w.song(song, key, capo, lyricsOnly);
  w.finish(`${song.title}${lyricsOnly ? ' - letra' : ` - tom ${key}`}`);
}

/** Várias músicas num PDF só, com índice. items: [{ song, key }] */
export async function bookPdf({ label, title, sub, notes, items, indexTitle }) {
  const [doc, w] = await create();
  w.y = 76;
  w.font('helvetica', 'bold', 10, GREEN);
  doc.text(label, M, w.y);
  w.font('helvetica', 'bold', 26, [20, 20, 20]);
  w.y += 30;
  for (const l of doc.splitTextToSize(safe(title), W - 2 * M)) { doc.text(l, M, w.y); w.y += 28; }
  w.font('helvetica', 'normal', 11, [120, 120, 120]);
  doc.text(safe(sub), M, w.y - 4);
  w.rule(w.y + 12, 200);
  w.y += 40;
  if (notes) for (const l of doc.splitTextToSize(safe(notes), W - 2 * M)) { w.need(15); doc.text(l, M, w.y); w.y += 15; }
  w.font('helvetica', 'bold', 10, [120, 120, 120]);
  doc.text(indexTitle, M, w.y);
  w.y += 19;
  items.forEach(({ song, key }, i) => {
    w.need(21);
    w.font('helvetica', 'normal', 10, [120, 120, 120]);
    doc.text(`${i + 1}.`, M, w.y);
    w.font('helvetica', 'normal', 9, GREEN);
    doc.text(`Tom ${key}`, W - M, w.y, { align: 'right' });
    w.font('helvetica', 'bold', 10.5, [20, 20, 20]);
    doc.text(doc.splitTextToSize(safe([song.title, song.artist].filter(Boolean).join(' — ')), W - 2 * M - 80)[0], M + 24, w.y);
    w.y += 21;
  });
  for (const { song, key } of items) { w.page(); w.song(song, key); }
  w.finish(title);
}
export const libraryPdf = (songs) =>
  bookPdf({
    label: 'ACERVO MUSICAL', title: 'Biblioteca de cifras', sub: plural(songs.length, 'música', 'músicas'),
    indexTitle: 'ÍNDICE DAS MÚSICAS', items: songs.map((song) => ({ song, key: songKey(song) })),
  });
export const setlistPdf = (s, items) =>
  bookPdf({
    label: 'SETLIST', title: s.name, sub: `${fmtDate(s.date)} · ${plural(items.length, 'música', 'músicas')}`,
    notes: s.notes, indexTitle: 'MÚSICAS', items,
  });
