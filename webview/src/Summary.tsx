type Block = { kind: "text" | "bullets" | "steps"; lines: string[] };

function blocks(text: string): Block[] {
  const out: Block[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const kind = /^[-*]\s/.test(line) ? "bullets" : /^\d+[.)]\s/.test(line) ? "steps" : "text";
    const content = kind === "text" ? line : line.replace(/^\S+\s+/, "");
    const last = out.at(-1);
    if (last?.kind === kind) last.lines.push(content);
    else out.push({ kind, lines: [content] });
  }
  return out;
}

export function withCode(text: string) {
  return text.split(/`([^`]+)`/).map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));
}

export function Summary({ text }: { text: string }) {
  return (
    <div className="summary">
      {blocks(text).map(({ kind, lines }, i) => {
        if (kind === "text") return lines.map((line, j) => <p key={`${i}.${j}`}>{withCode(line)}</p>);
        const List = kind === "bullets" ? "ul" : "ol";
        return <List key={i}>{lines.map((line, j) => <li key={j}>{withCode(line)}</li>)}</List>;
      })}
    </div>
  );
}
