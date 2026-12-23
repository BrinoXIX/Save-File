import { useRef, useState } from "react";
export function Story({ value }: { value: string }) {
  return (
    <div className="blog-body">
      {value.split(/\n/).map((line, i) => {
        const Tag =
          line.startsWith("## ") || (line.endsWith("?") && line.length < 110)
            ? "h3"
            : line.startsWith("> ")
              ? "blockquote"
              : "p";
        return line ? (
          <Tag key={i}>
            {line
              .replace(/^(## |> )/, "")
              .replace(/^- /, "• ")
              .split(/(\*\*[^*]+\*\*)/g)
              .map((part, j) =>
                j % 2 ? <strong key={j}>{part.slice(2, -2)}</strong> : part,
              )}
          </Tag>
        ) : (
          <br key={i} />
        );
      })}
    </div>
  );
}
export function Writer({
  value,
  change,
}: {
  value: string;
  change: (v: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null),
    [preview, toggle] = useState(false);
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  function insert(mark: string) {
    const area = ref.current!;
    const a = area.selectionStart,
      b = area.selectionEnd,
      inline = mark === "**";
    const start = inline ? a : value.slice(0, a).lastIndexOf("\n") + 1;
    const selection = value.slice(start, b) || "Text";
    const next =
      value.slice(0, start) +
      mark +
      selection +
      (inline ? mark : "") +
      value.slice(b);
    if (next.length > 50000) return;
    change(next);
    requestAnimationFrame(() => {
      area.focus();
      area.setSelectionRange(
        start + mark.length,
        start + mark.length + selection.length,
      );
    });
  }
  return (
    <div className="writer">
      <div className="refine">
        {!preview &&
          ["Heading", "Bold", "Quote", "Bullet"].map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => insert(["## ", "**", "> ", "- "][i])}
            >
              {label}
            </button>
          ))}
        <button type="button" onClick={() => toggle(!preview)}>
          {preview ? "Continue editing" : "Preview"}
        </button>
      </div>
      {preview ? (
        <Story value={value} />
      ) : (
        <textarea
          ref={ref}
          aria-label="Post content"
          required
          rows={10}
          maxLength={50000}
          value={value}
          onChange={(e) => change(e.target.value)}
          placeholder="Write your story…"
        />
      )}
      <small>
        {words} words · {Math.ceil(words / 210)} min read · {value.length} /
        50,000
      </small>
    </div>
  );
}
