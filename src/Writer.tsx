import { useRef, useState, type ReactNode } from "react";
function inline(s: string) {
  return s
    .split(
      /(!?\[[^\]]{0,180}\]\(https:\/\/[^\s)]{1,2048}\)|\*\*[^*]+\*\*|~~[^~]+~~|\x60[^\x60]+\x60|_[^_]+_)/g,
    )
    .map((v, i) => {
      if (i % 2 === 0) return v;
      if (v.startsWith("**")) return <strong key={i}>{v.slice(2, -2)}</strong>;
      if (v.startsWith("~~")) return <del key={i}>{v.slice(2, -2)}</del>;
      if (v.startsWith("_")) return <em key={i}>{v.slice(1, -1)}</em>;
      if (v.startsWith("\x60")) return <code key={i}>{v.slice(1, -1)}</code>;
      const alt = v.slice(v.indexOf("[") + 1, v.indexOf("]")),
        href = v.slice(v.indexOf("](") + 2, -1);
      return v.startsWith("!") ? (
        <img
          key={i}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          src={href}
        />
      ) : (
        <a key={i} href={href} target="_blank" rel="noreferrer">
          {alt || href}
        </a>
      );
    });
}
export function Story({ value }: { value: string }) {
  const out: ReactNode[] = [],
    rows = value.split(/\r?\n/);
  for (let j = 0; j < rows.length; j++) {
    const k = j,
      v = rows[j];
    if (v.startsWith("~~~") || v.startsWith("\x60\x60\x60")) {
      const block = [];
      while (++j < rows.length && !rows[j].startsWith(v.slice(0, 3)))
        block.push(rows[j]);
      out.push(
        <pre key={k}>
          <code>{block.join("\n")}</code>
        </pre>,
      );
    } else if (v.startsWith("|") && rows[j + 1]?.match(/^\|[ |:-]+$/)) {
      const cells = (str: string) => str.replace(/^\||\|$/g, "").split("|");
      let lines = [];
      j += 2;
      while (j < rows.length && rows[j].startsWith("|")) lines.push(rows[j++]);
      j--;
      out.push(
        <div className="tableV" key={k}>
          <table>
            <thead>
              <tr>
                {cells(v).map((s, i) => (
                  <th key={i}>{inline(s)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lines.map((row, i) => (
                <tr key={i}>
                  {cells(row).map((s, h) => (
                    <td key={h}>{inline(s)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (/^(- |\d+\. )/.test(v)) {
      const num = !v.startsWith("-"),
        Tag = num ? "ol" : "ul",
        prefix = num ? /^\d+\. / : /^- /,
        items = [];
      while (j < rows.length && prefix.test(rows[j])) {
        const s = rows[j++].replace(prefix, "");
        items.push(
          <li key={j}>
            {/^\[[ x]\] /.test(s) ? (
              <>
                <input type="checkbox" disabled checked={s[1] === "x"} />
                {inline(s.slice(4))}
              </>
            ) : (
              inline(s)
            )}
          </li>,
        );
      }
      j--;
      out.push(<Tag key={k}>{items}</Tag>);
    } else if (v === "---") out.push(<hr key={k} />);
    else if (v.trim()) {
      const Tag = v.startsWith("# ")
        ? "h2"
        : v.startsWith("## ")
          ? "h3"
          : v.startsWith("### ")
            ? "h4"
            : v.startsWith("> ")
              ? "blockquote"
              : "p";
      out.push(<Tag key={k}>{inline(v.replace(/^(#{1,3}|>) /, ""))}</Tag>);
    }
  }
  return <div className="blog-body">{out}</div>;
}
const formats = [
  ["H1", "# "],
  ["H2", "## "],
  ["H3", "### "],
  ["Bold", "**", "**"],
  ["Italic", "_", "_"],
  ["Strike", "~~", "~~"],
  ["Quote", "> "],
  ["List", "- "],
  ["Number", "1. "],
  ["Task", "- [ ] "],
  ["Link", "[", "](https://example.org)"],
  ["Image", "![", "](https://example.org/photo.jpg)"],
  ["Code", "\x60", "\x60"],
  ["Block", "\n~~~\n", "\n~~~\n"],
  ["Rule", "\n---\n", "", ""],
  ["Table", "\n| Name | Value |\n| --- | --- |\n| One | Two |\n", "", ""],
];
export function Writer({
  value,
  change,
}: {
  value: string;
  change: (s: string) => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null),
    [mode, set] = useState("Edit"),
    [focus, expand] = useState(false);
  const past = useRef<string[]>([]),
    future = useRef<string[]>([]),
    last = useRef(0);
  function undo(back: boolean) {
    const stack = back ? past : future,
      v = stack.current.pop();
    if (v === undefined) return;
    (back ? future : past).current.push(value);
    last.current = 0;
    change(v);
  }
  function write(next: string, group = false) {
    if (next.length > 50000) return;
    if (!group || Date.now() - last.current > 650) {
      past.current.push(value);
      if (past.current.length > 70) past.current.shift();
    }
    last.current = group ? Date.now() : 0;
    future.current = [];
    change(next);
  }
  function mark([label, start, finish, example = "Text"]: string[]) {
    const el = field.current;
    if (!el) return;
    const a =
        finish === undefined
          ? value.lastIndexOf("\n", el.selectionStart - 1) + 1
          : el.selectionStart,
      b = el.selectionEnd;
    const sel = example === "" ? "" : value.slice(a, b) || example;
    const text =
      finish === undefined
        ? sel
            .split("\n")
            .map((s, i) => (label === "Number" ? i + 1 + ". " : start) + s)
            .join("\n")
        : start + sel + finish;
    write(value.slice(0, a) + text + value.slice(b));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(
        a + start.length,
        a + text.length - (finish || "").length,
      );
    });
  }
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  return (
    <div className="writer studioV" data-focus={focus}>
      <div className="padTools">
        {["Edit", "Split", "Preview"].map((x) => (
          <button
            type="button"
            aria-pressed={mode === x}
            key={x}
            onClick={() => set(x)}
          >
            {x}
          </button>
        ))}
        <button type="button" onClick={() => expand(!focus)}>
          {focus ? "Exit focus" : "Focus"}
        </button>
        <button
          type="button"
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob([value], { type: "text/markdown" }),
            );
            a.download = "SaveFile-draft.md";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          }}
        >
          Export .md
        </button>
      </div>
      {mode !== "Preview" && (
        <div className="padTools">
          <button type="button" onClick={() => undo(true)}>
            Undo
          </button>
          <button type="button" onClick={() => undo(false)}>
            Redo
          </button>
          {formats.map((x) => (
            <button type="button" key={x[0]} onClick={() => mark(x)}>
              {x[0]}
            </button>
          ))}
        </div>
      )}
      <div className="workspaceV" data-split={mode === "Split"}>
        {mode !== "Preview" && (
          <textarea
            ref={field}
            aria-label="Post content"
            required
            maxLength={50000}
            placeholder="Start writing…"
            value={value}
            onChange={(e) => write(e.target.value, true)}
            onKeyDown={(e) => {
              if (!e.ctrlKey && !e.metaKey) return;
              const ch = e.key.toLowerCase(),
                idx = ({ b: 3, i: 4, k: 10 } as Record<string, number>)[ch];
              if (idx !== undefined) {
                e.preventDefault();
                mark(formats[idx]);
              }
              if (ch === "z" || ch === "y") {
                e.preventDefault();
                undo(ch === "z" && !e.shiftKey);
              }
            }}
          />
        )}
        {mode !== "Edit" && <Story value={value} />}
      </div>
      <small>
        {words} words　·　{Math.ceil(words / 210)} min read　·　{value.length} /
        50,000
      </small>
    </div>
  );
}
