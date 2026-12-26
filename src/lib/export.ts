"use client";

import type { Token, Tokens } from "marked";
import type { Content, ContentText, TDocumentDefinitions } from "pdfmake/interfaces";
import { modeLabel } from "./modes";
import type { Message, Source } from "./types";

export function fileName(title: string, extension: string) {
  const base = title.replace(/[\\/:*?"<>|\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  return `${base || "Ael"}.${extension}`;
}

export function conversationMarkdown(title: string, messages: Message[], sources: Source[]) {
  const parts = [`# ${title}`];
  if (sources.length) {
    parts.push(`Sumber:\n${sources.map((s) => `- ${s.url ? `[${s.name}](${s.url})` : s.name}`).join("\n")}`);
  }
  for (const message of messages) {
    if (message.role === "assistant") parts.push(message.content);
    else {
      const question = message.content || `Ringkas: ${modeLabel(message.mode)}`;
      parts.push(question.split("\n").map((line) => `> ${line}`).join("\n"));
    }
  }
  return `${parts.join("\n\n")}\n`;
}

export function downloadMarkdown(title: string, markdown: string) {
  const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName(title, "md");
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
const decode = (text: string) => text.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity]);

type Style = Pick<ContentText, "bold" | "italics" | "decoration" | "color" | "link" | "background">;

function inline(tokens: Token[] | undefined, style: Style = {}): Content[] {
  return (tokens ?? []).flatMap((token): Content[] => {
    switch (token.type) {
      case "strong":
        return inline(token.tokens, { ...style, bold: true });
      case "em":
        return inline(token.tokens, { ...style, italics: true });
      case "del":
        return inline(token.tokens, { ...style, decoration: "lineThrough" });
      case "link":
        return inline(token.tokens, { ...style, color: "#1d4ed8", decoration: "underline", link: token.href });
      case "codespan":
        return [{ text: decode(token.text), ...style }];
      case "br":
        return ["\n"];
      case "checkbox":
      case "image":
        return [];
      default:
        return "tokens" in token && token.tokens ? inline(token.tokens, style) : [{ text: decode(token.raw), ...style }];
    }
  });
}

const HEADING_SIZE = [18, 15, 13, 12, 11, 11];
const GAP: [number, number, number, number] = [0, 0, 0, 8];

function blocks(tokens: Token[]): Content[] {
  return tokens.flatMap((token): Content[] => {
    switch (token.type) {
      case "heading":
        return [{ text: inline(token.tokens), bold: true, fontSize: HEADING_SIZE[token.depth - 1], margin: [0, 10, 0, 5] }];
      case "paragraph":
      case "text":
        return [{ text: token.tokens ? inline(token.tokens) : decode(token.raw), margin: GAP }];
      case "list": {
        const list = token as Tokens.List;
        if (list.items.some((item) => item.task)) {
          return [
            {
              stack: list.items.map((item) => ({
                columns: [
                  {
                    width: 16,
                    canvas: [
                      { type: "rect" as const, x: 0, y: 2.5, w: 8, h: 8, lineWidth: 0.8, lineColor: "#55595e" },
                      ...(item.checked
                        ? [{ type: "polyline" as const, lineWidth: 1.2, points: [{ x: 1.5, y: 6.5 }, { x: 3.5, y: 8.5 }, { x: 7, y: 4 }] }]
                        : []),
                    ],
                  },
                  { width: "*", stack: tight(item) },
                ],
                margin: [0, 0, 0, 4] as [number, number, number, number],
              })),
              margin: GAP,
            },
          ];
        }
        const items = list.items.map((item) => ({ stack: tight(item), margin: [0, 0, 0, 3] as [number, number, number, number] }));
        return [list.ordered ? { ol: items, start: Number(list.start) || 1, margin: GAP } : { ul: items, margin: GAP }];
      }
      case "blockquote":
        return [{ stack: blocks(token.tokens ?? []), color: "#55595e", margin: [12, 0, 0, 4] }];
      case "code":
        return [{ text: token.text, fontSize: 9, background: "#eceff1", preserveLeadingSpaces: true, margin: GAP }];
      case "table": {
        const table = token as Tokens.Table;
        return [
          {
            table: {
              headerRows: 1,
              widths: table.header.map(() => "*"),
              body: [
                table.header.map((cell) => ({ text: inline(cell.tokens), bold: true })),
                ...table.rows.map((row) => row.map((cell) => ({ text: inline(cell.tokens) }))),
              ],
            },
            layout: "lightHorizontalLines",
            margin: [0, 2, 0, 10],
          },
        ];
      }
      case "hr":
        return [{ canvas: [{ type: "line", x1: 0, y1: 0, x2: 499, y2: 0, lineWidth: 0.5, lineColor: "#c4c8cc" }], margin: [0, 6, 0, 12] }];
      default:
        return [];
    }
  });
}

function tight(item: Tokens.ListItem): Content[] {
  return blocks(item.tokens).map((block) =>
    typeof block === "object" && "text" in block ? { ...block, margin: [0, 0, 0, 1] as [number, number, number, number] } : block,
  );
}

export function pdfDefinition(title: string, tokens: Token[]): TDocumentDefinitions {
  return {
    info: { title, creator: "Ael" },
    pageSize: "A4",
    pageMargins: [48, 48, 48, 56],
    defaultStyle: { font: "Roboto", fontSize: 10.5, lineHeight: 1.35, color: "#1f2022" },
    footer: (page, count) => ({
      columns: [
        { text: "Dibuat dengan Ael. Periksa kembali informasi penting." },
        { text: `${page} / ${count}`, alignment: "right" },
      ],
      margin: [48, 16, 48, 0],
      fontSize: 8,
      color: "#55595e",
    }),
    content: blocks(tokens),
  };
}

export async function downloadPdf(title: string, markdown: string) {
  const [{ marked }, pdf, fonts] = await Promise.all([
    import("marked"),
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
  ]);
  const pdfMake = (pdf as unknown as { default: typeof pdf }).default ?? pdf;
  const vfs = (fonts as unknown as { default: Record<string, string> }).default ?? fonts;
  (pdfMake as unknown as { addVirtualFileSystem: (files: unknown) => void }).addVirtualFileSystem(vfs);
  await pdfMake.createPdf(pdfDefinition(title, marked.lexer(markdown))).download(fileName(title, "pdf"));
}
