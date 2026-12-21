import { useEffect, useRef, useState } from 'react';
import { Bold, Heading, Underline } from 'lucide-react';
import { COLORS, parseStyles, toMarkup } from '../lib/music.js';

const INK = '#182b26';
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
const NAMES = Object.fromEntries(Object.entries(COLORS).flatMap(([n, h]) => [[rgb(h), n], [h, n]]));

/** Texto com marcação -> uma <div> por linha, já com a aparência final. */
function fill(root, value) {
  root.replaceChildren(
    ...(value || '').split('\n').map((line) => {
      const div = document.createElement('div');
      let last, span;
      for (const { c, b, u, color } of parseStyles(line)) {
        const id = `${b}|${u}|${color}`;
        if (id !== last) {
          span = document.createElement('span');
          if (b) span.style.fontWeight = 'bold';
          if (u) span.style.textDecoration = 'underline';
          if (color) span.style.color = COLORS[color];
          div.append(b || u || color ? span : (span = document.createTextNode('')));
          last = id;
        }
        span.textContent += c;
      }
      if (!div.textContent) div.replaceChildren(document.createElement('br'));
      return div;
    }),
  );
}

/** O caminho inverso: o que está na tela -> texto com marcação. */
function read(root) {
  const lines = [[]];
  let started = false;
  let brk = false; // o próximo conteúdo começa em outra linha
  const ensure = () => {
    if (brk) lines.push([]);
    brk = false;
    started = true;
  };
  const walk = (node, st) => {
    if (node.nodeType === 3) {
      node.data.split('\n').forEach((part, i) => {
        if (i) { ensure(); brk = true; }
        if (part) { ensure(); for (const c of part) lines.at(-1).push({ ...st, c: c === '\u00a0' ? ' ' : c }); }
      });
      return;
    }
    if (node.nodeType !== 1) return;
    if (node.tagName === 'BR') { ensure(); brk = true; return; }
    const s = { ...st };
    const { fontWeight: w, color } = node.style;
    const deco = node.style.textDecorationLine || node.style.textDecoration;
    if (node.tagName === 'B' || node.tagName === 'STRONG') s.b = true;
    if (w) s.b = w === 'bold' || +w >= 600;
    if (node.tagName === 'U' || deco.includes('underline')) s.u = true;
    const c = color || node.getAttribute('color');
    if (c) s.color = NAMES[c.toLowerCase()] || null;
    const block = node.tagName === 'DIV' || node.tagName === 'P';
    if (block && started) brk = true;
    node.childNodes.forEach((n) => walk(n, s));
    if (block && started) brk = true;
  };
  root.childNodes.forEach((n) => walk(n, { b: false, u: false, color: null }));
  return lines.map(toMarkup).join('\n');
}

export default function Editor({ value, onChange, placeholder }) {
  const box = useRef(null);
  const [blank, setBlank] = useState(!value);

  useEffect(() => {
    fill(box.current, value);
    document.execCommand('defaultParagraphSeparator', false, 'div');
    // só ao abrir: depois disso, quem manda é o que está sendo digitado
  }, []);

  function changed() {
    const el = box.current;
    if (!el.querySelector('div')) {
      // apagou tudo: recomeça com uma linha vazia
      if (!el.textContent) {
        fill(el, '');
        getSelection().collapse(el.firstChild, 0);
      }
    }
    const text = read(el);
    setBlank(!text);
    onChange(text);
  }
  const cmd = (name, arg) => {
    box.current.focus();
    document.execCommand('styleWithCSS', false, true);
    document.execCommand(name, false, arg);
  };
  function color(hex) {
    box.current.focus();
    const now = document.queryCommandValue('foreColor');
    cmd('foreColor', now === rgb(hex) ? INK : hex);
  }
  function heading() {
    const el = box.current;
    el.focus();
    const sel = getSelection();
    let line = sel.anchorNode;
    while (line && line.parentNode !== el) line = line.parentNode;
    if (!line) return;
    const text = line.textContent;
    const type = (t) => document.execCommand('insertText', false, t);
    const m = /^\s*\[(.*?)\](.*)$/.exec(text);
    if (m) {
      sel.selectAllChildren(line);
      type(m[1] + m[2]);
    } else if (!text.trim()) {
      sel.collapse(line, 0);
      type('[Refrão]');
    } else {
      sel.selectAllChildren(line);
      sel.collapseToEnd();
      type(']');
      sel.selectAllChildren(line);
      sel.collapseToStart();
      type('[');
      sel.selectAllChildren(line);
      sel.collapseToEnd();
    }
  }
  function paste(e) {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain').replace(/\r/g, '').replace(/\t/g, '    ');
    document.execCommand('insertText', false, text);
  }

  // Sem isso, tocar no botão desfaz a seleção do texto.
  const keep = { type: 'button', onMouseDown: (e) => e.preventDefault() };
  return (
    <>
      <div className="tools">
        <button {...keep} title="Negrito" aria-label="Negrito" onClick={() => cmd('bold')}><Bold size={16} /></button>
        <button {...keep} title="Sublinhado" aria-label="Sublinhado" onClick={() => cmd('underline')}><Underline size={16} /></button>
        <button {...keep} title="Transformar a linha em seção" aria-label="Transformar a linha em seção" onClick={heading}><Heading size={16} /></button>
        <i />
        {Object.entries(COLORS).map(([n, c]) => (
          <button key={n} {...keep} title={`Cor: ${n}`} aria-label={`Cor: ${n}`} onClick={() => color(c)}><span className="dot" style={{ background: c }} /></button>
        ))}
      </div>
      <div
        ref={box}
        className={`mono editor ${blank ? 'blank' : ''}`}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Letra e cifra"
        data-placeholder={placeholder}
        spellCheck={false}
        autoCorrect="off"
        onInput={changed}
        onPaste={paste}
        onDrop={(e) => e.preventDefault()}
      />
    </>
  );
}
