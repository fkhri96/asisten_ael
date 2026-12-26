"use client";

import Link from "next/link";
import { formatDate } from "@/lib/format";
import type { ChatSession } from "@/lib/types";
import { Icon } from "./icons";
import { useLibrary } from "./library";

export function SessionList({ sessions, showFolder = true }: { sessions: ChatSession[]; showFolder?: boolean }) {
  const { folders } = useLibrary();
  return (
    <ul className="divide-y divide-line border-y border-line">
      {sessions.map((session) => {
        const folder = showFolder && folders.find((f) => f.id === session.folder_id);
        return (
          <li key={session.id}>
            <Link href={`/s/${session.id}`} className="-mx-2 block rounded-xl px-2 py-3.5 transition-colors hover:bg-surface">
              <span className="flex items-baseline justify-between gap-4">
                <span className="min-w-0 truncate font-semibold text-strong">{session.title}</span>
                <span className="shrink-0 text-[13px] text-muted">{formatDate(session.updated_at)}</span>
              </span>
              {(folder || session.tags.length > 0) && (
                <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
                  {folder && (
                    <span className="flex items-center gap-1.5">
                      <Icon name="folder" size={15} />
                      {folder.name}
                    </span>
                  )}
                  {session.tags.map((tag) => (
                    <span key={tag}>#{tag}</span>
                  ))}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function FilterGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`tap h-9 rounded-lg px-3 text-sm transition-colors ${value === option.value ? "bg-ink font-semibold text-canvas" : "bg-surface text-ink hover:bg-raised"}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
