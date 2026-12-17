/**
 * A display heading with its last word as the accent (the serif italic on
 * the scorecard): "The people behind the *platform*". The words are the
 * content's own; only the styling changes.
 */
export function Accent({ text, words = 1 }: { text: string; words?: number }) {
  const parts = text.trim().split(/\s+/);
  if (parts.length <= words) return <em>{text}</em>;
  const head = parts.slice(0, parts.length - words).join(" ");
  const tail = parts.slice(parts.length - words).join(" ");
  return (
    <>
      {head} <em>{tail}</em>
    </>
  );
}
