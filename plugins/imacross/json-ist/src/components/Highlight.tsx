import { Fragment } from "react";

interface HighlightProps {
  text: string;
  query: string;
}

/** Render `text` with every case-insensitive occurrence of `query` wrapped. */
export function Highlight({ text, query }: HighlightProps) {
  const q = query.trim();
  if (!q) return <>{text}</>;

  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: Array<{ text: string; match: boolean }> = [];
  let i = 0;

  while (i < text.length) {
    const found = lower.indexOf(needle, i);
    if (found === -1) {
      parts.push({ text: text.slice(i), match: false });
      break;
    }
    if (found > i) parts.push({ text: text.slice(i, found), match: false });
    parts.push({ text: text.slice(found, found + needle.length), match: true });
    i = found + needle.length;
  }

  return (
    <>
      {parts.map((part, idx) => (
        <Fragment key={idx}>
          {part.match ? <mark className="hl">{part.text}</mark> : part.text}
        </Fragment>
      ))}
    </>
  );
}
