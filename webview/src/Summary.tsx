export function withCode(text: string) {
  return text.split(/`([^`]+)`/).map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));
}

export function Summary({ text }: { text: string }) {
  return <p className="summary">{withCode(text)}</p>;
}
