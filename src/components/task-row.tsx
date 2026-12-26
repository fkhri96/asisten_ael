import type { ActionItem } from "@/lib/types";

export function TaskRow({
  item,
  onToggle,
  children,
}: {
  item: Pick<ActionItem, "content" | "done">;
  onToggle: () => void;
  children?: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-1">
      <label className="tap flex min-w-0 flex-1 items-start gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-raised">
        <input type="checkbox" checked={item.done} onChange={onToggle} className="mt-0.5 size-4.5 shrink-0 accent-link" />
        <span className={`min-w-0 [overflow-wrap:anywhere] ${item.done ? "text-muted line-through" : "text-ink"}`}>{item.content}</span>
      </label>
      {children}
    </li>
  );
}
