"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLibrary } from "@/components/library";
import { FilterGroup } from "@/components/session-list";
import { Page } from "@/components/shell";
import { TaskRow } from "@/components/task-row";
import { Button, EmptyState, IconButton, LoadingRows } from "@/components/ui";
import { errorText } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { ActionItem } from "@/lib/types";

async function fetchItems(): Promise<ActionItem[]> {
  const { data, error } = await createClient()
    .from("action_items")
    .select("*")
    .order("created_at", { ascending: false })
    .order("position")
    .limit(1000);
  if (error) throw error;
  return data as ActionItem[];
}

export function View() {
  const { sessions, notify } = useLibrary();
  const [items, setItems] = useState<ActionItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"open" | "done" | "all">("open");

  const load = () =>
    fetchItems().then(
      (list) => {
        setItems(list);
        setError(null);
      },
      (cause) => setError(errorText(cause, "Tugas tidak bisa dimuat.")),
    );
  useEffect(() => {
    void load();
  }, []);

  async function toggle(item: ActionItem) {
    const set = (done: boolean) => setItems((list) => list?.map((i) => (i.id === item.id ? { ...i, done } : i)) ?? null);
    set(!item.done);
    const { error: failed } = await createClient().from("action_items").update({ done: !item.done }).eq("id", item.id);
    if (failed) {
      set(item.done);
      notify(errorText(failed, "Perubahan tugas tidak tersimpan."), true);
    }
  }

  async function remove(item: ActionItem) {
    const { error: failed } = await createClient().from("action_items").delete().eq("id", item.id);
    if (failed) notify(errorText(failed, "Tugas tidak terhapus."), true);
    else setItems((list) => list?.filter((i) => i.id !== item.id) ?? null);
  }

  const count = (done: boolean) => items?.filter((i) => i.done === done).length ?? 0;
  const shown = (items ?? []).filter((i) => filter === "all" || i.done === (filter === "done"));
  const groups = Map.groupBy(shown, (item) => item.session_id);

  return (
    <Page title="Action Items" intro="Tugas dari semua ringkasan, dikelompokkan menurut percakapan asalnya.">
      {error ? (
        <EmptyState title="Tugas tidak bisa dimuat" body={error}>
          <Button onClick={() => void load()}>Coba lagi</Button>
        </EmptyState>
      ) : !items ? (
        <LoadingRows label="Memuat tugas" />
      ) : !items.length ? (
        <EmptyState title="Belum ada tugas" body="Di bawah jawaban mana pun, pilih Ubah jadi To-Do List. Tugasnya akan terkumpul di sini." />
      ) : (
        <>
          <FilterGroup
            label="Status tugas"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "open", label: `Belum selesai (${count(false)})` },
              { value: "done", label: `Selesai (${count(true)})` },
              { value: "all", label: "Semua" },
            ]}
          />
          {!shown.length && (
            <p className="mt-6 text-muted">{filter === "open" ? "Semua tugas sudah selesai." : "Belum ada tugas yang selesai."}</p>
          )}
          {[...groups].map(([sessionId, group]) => (
            <section key={sessionId} className="mt-7">
              <h2 className="mb-1 truncate text-lg font-bold text-strong">
                <Link href={`/s/${sessionId}`} className="tap inline-flex items-center hover:underline">
                  {sessions.find((s) => s.id === sessionId)?.title ?? "Percakapan"}
                </Link>
              </h2>
              <ul className="-mx-2">
                {group.map((item) => (
                  <TaskRow key={item.id} item={item} onToggle={() => void toggle(item)}>
                    <IconButton icon="trash" size={18} label={`Hapus tugas: ${item.content}`} onClick={() => void remove(item)} />
                  </TaskRow>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </Page>
  );
}
