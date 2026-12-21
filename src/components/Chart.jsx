import { useMemo } from 'react';
import { Music2 } from 'lucide-react';
import { COLORS, parseSong } from '../lib/music.js';

export default function Chart({ content, semitones, size = 16 }) {
  const sections = useMemo(() => parseSong(content, semitones), [content, semitones]);
  if (!sections.length) return <p className="muted">Esta música ainda não tem cifra.</p>;
  return (
    <div className="chart" style={{ fontSize: size }}>
      {sections.map((s, i) => (
        <section key={i}>
          {s.title && (
            <h2>
              <span className="sec">{s.title}</span>
              {s.note && <span className="note"><Music2 size={12} /> {s.note}</span>}
            </h2>
          )}
          <div className="lines">
            {s.lines.map((l, j) => (
              <div key={j} className={l.chords ? 'ch' : 'ly'}>
                {l.spans.map((p, k) =>
                  p.b || p.u || p.color ? (
                    <span
                      key={k}
                      style={{
                        fontWeight: p.b ? 800 : undefined,
                        textDecoration: p.u ? 'underline' : undefined,
                        color: p.color ? COLORS[p.color] : undefined,
                      }}
                    >{p.text}</span>
                  ) : (
                    p.text
                  ),
                )}
                {!l.text && '\u00a0'}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
