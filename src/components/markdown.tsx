import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const components: Components = {
  // Judul halaman sudah memakai h1, jadi judul di dalam jawaban turun satu tingkat.
  h1: ({ children }) => <h2>{children}</h2>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  ),
  // Gambar dari jawaban AI tidak dimuat: alamatnya bisa disisipkan oleh isi
  // sumber untuk membocorkan percakapan ke server lain.
  img: ({ alt }) => (alt ? <span>[Gambar: {alt}]</span> : null),
  table: ({ children }) => (
    <div className="table-wrap">
      <table>{children}</table>
    </div>
  ),
  input: ({ checked }) => <input type="checkbox" checked={Boolean(checked)} readOnly disabled aria-label={checked ? "Selesai" : "Belum selesai"} />,
};

export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="prose-ai">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {text}
      </ReactMarkdown>
    </div>
  );
});
