/** Mengambil isi baris `- [ ] tugas` dari Markdown. */
export function parseTasks(markdown: string): string[] {
  const tasks: string[] = [];
  for (const line of markdown.split("\n")) {
    const match = /^\s*(?:[-*+]|\d+[.)])\s+\[[ xX]\]\s+(.+)$/.exec(line);
    if (!match) continue;
    const text = match[1].replace(/\*\*|__|`/g, "").trim();
    if (text) tasks.push(text.slice(0, 500));
  }
  return tasks;
}
