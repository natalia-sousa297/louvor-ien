import test from 'node:test';
import assert from 'node:assert/strict';
import { tidy, isChordLine, parseSong, parseStyles, toMarkup, transposeContent, versionTitle, suggestCapo, transposeChord, transposeKey, interval } from './music.js';

test('transpõe acordes, baixos e sufixos', () => {
  assert.equal(transposeChord('C#m7', 1), 'Dm7');
  assert.equal(transposeChord('G/B', 2), 'A/C#');
  assert.equal(transposeChord('Bb7M(9)', 2), 'C7M(9)');
  assert.equal(transposeChord('B', 1), 'C');
  assert.equal(transposeKey('Am', 3), 'Cm');
  assert.equal(interval('G', 'A'), 2);
});
test('diferencia acordes de letra', () => {
  for (const l of ['| C | F/A | C/E | G4 G |', 'E7   F7  Em11  E7 (pausa)', 'A  E', '| D9 |', '|B/D# E9 F#m7| E/G# A9 | B |', 'B° G#m7/D#'])
    assert.ok(isChordLine(l), l);
  for (const l of ['Aaaaa', 'E entregar minha adoração', 'A Deus', '', 'Gaaaa']) assert.ok(!isChordLine(l), l);
});
test('mantém a coluna do acorde ao transpor', () => {
  const [s] = parseSong('C    F    G\nletra', 1);
  assert.equal(s.lines[0].text, 'C#   F#   G#');
  const [t] = parseSong('C F G', 1);
  assert.equal(t.lines[0].text, 'C# F# G#');
  const [b] = parseSong('| C | F |', 1);
  assert.equal(b.lines[0].text, '| C# | F# |');
});
test('seções, instruções e formatação', () => {
  const [s] = parseSong('[Refrão] entra bateria\n*A/C#*   {vermelho:D9}\nfo_go', 2);
  assert.deepEqual([s.title, s.note], ['Refrão', 'entra bateria']);
  assert.equal(s.lines[0].text, 'B/D#   E9');
  assert.equal(s.lines[0].spans[0].b, true);
  assert.equal(s.lines[0].spans.at(-1).color, 'vermelho');
  assert.equal(s.lines[1].text, 'fo_go');
});
test('sugere capotraste', () => {
  assert.deepEqual(suggestCapo('C'), { capo: 0, shape: 'C' });
  assert.deepEqual(suggestCapo('B'), { capo: 2, shape: 'A' });
  assert.deepEqual(suggestCapo('F#'), { capo: 2, shape: 'E' });
});
test('formatação em título e instrução da seção', () => {
  for (const src of ['[{u:Introdução}] {azul:só teclado}\n| E | B |', '{u:[Introdução]} {azul:só teclado}\n| E | B |']) {
    const [s] = parseSong(src);
    assert.deepEqual([s.title, s.note, s.titleSpans[0].u, s.noteSpans[0].color], ['Introdução', 'só teclado', true, 'azul']);
  }
});
test('marcação ida e volta', () => {
  for (const l of ['a *b c* d', '{vermelho:{u:*x*}} y', '*A/C#*            D9', 'fo_go  {u:ã b}'])
    assert.equal(toMarkup(parseStyles(l)), l);
});
test('nova versão em outro tom', () => {
  const src = '[{u:Refrão}] A banda entra\n*C*    {vermelho:G/B}\nA letra  fica';
  assert.equal(transposeContent(src, 2), '[{u:Refrão}] A banda entra\n*D*    {vermelho:A/C#}\nA letra  fica');
  assert.equal(versionTitle('Dia Especial (tom A)', 'C#'), 'Dia Especial (tom C#)');
});
test('acorde de passagem entre parênteses muda de tom', () => {
  assert.equal(transposeContent('G     (Am7)  D\n| C | (D4  D) | G |\n(F, G/B)   A7(9)', 2), 'A     (Bm7)  E\n| D | (E4  E) | A |\n(G, A/C#)  B7(9)');
  assert.equal(isChordLine('(Aleluia, amém)'), false);
});
test('texto colado com caracteres invisíveis', () => {
  const src = '\u200b[Refrão]\r\n\u200bDm7   C/E\u00a0   B♭\r\n\u200bSanto';
  const [s] = parseSong(src);
  assert.deepEqual([s.title, s.lines.map((l) => l.chords)], ['Refrão', [true, false]]);
  assert.equal(transposeContent(src, 2), '[Refrão]\nEm7   D/F#   C\nSanto');
  assert.equal(tidy(null), '');
});
