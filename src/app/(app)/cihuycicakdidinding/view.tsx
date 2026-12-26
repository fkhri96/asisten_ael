"use client";

import { useEffect, useState } from "react";
import { confirmAlert, successAlert } from "@/components/alert";
import { useLibrary } from "@/components/library";
import { FilterGroup } from "@/components/session-list";
import { Page } from "@/components/shell";
import { Button, EmptyState, FIELD, LoadingRows } from "@/components/ui";
import { errorText, formatDate } from "@/lib/format";
import type { AdminAccount } from "@/lib/types";

const SHOWN = 50;

async function call<T>(init?: RequestInit): Promise<T> {
  const response = await fetch("/api/admin", init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? "Server tidak menjawab. Coba lagi.");
  return body as T;
}

export function View() {
  const { user, notify, reload } = useLibrary();
  const [accounts, setAccounts] = useState<AdminAccount[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [plan, setPlan] = useState<"" | "pro">("");
  const [saving, setSaving] = useState<string | null>(null);

  const load = () =>
    call<{ accounts: AdminAccount[] }>().then(
      (body) => {
        setAccounts(body.accounts);
        setError(null);
      },
      (cause) => setError(errorText(cause, "Daftar akun tidak bisa dimuat.")),
    );
  useEffect(() => {
    void load();
  }, []);

  async function save(account: AdminAccount, next: AdminAccount["plan"]) {
    try {
      await call({
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: account.id, plan: next }),
      });
    } catch (cause) {
      return errorText(cause, "Paketnya tidak bisa diubah.");
    }
    setAccounts((list) => list && list.map((entry) => (entry.id === account.id ? { ...entry, plan: next } : entry)));
    if (account.id === user?.id) void reload();
    return null;
  }

  async function give(account: AdminAccount) {
    setSaving(account.id);
    const failed = await save(account, "pro");
    setSaving(null);
    if (failed) notify(failed, true);
    else await successAlert("Pro aktif", `${account.email} sekarang bebas batas harian.`);
  }

  async function revoke(account: AdminAccount) {
    const done = await confirmAlert({
      title: "Cabut Pro?",
      body: `${account.email} kembali ke paket Free: 5 ringkasan per hari. Riwayatnya tidak hilang.`,
      action: "Cabut Pro",
      run: () => save(account, "free"),
    });
    if (done) notify(`Pro untuk ${account.email} dicabut.`);
  }

  const words = query.trim().toLowerCase();
  const found = (accounts ?? []).filter(
    (account) => (!plan || account.plan === plan) && `${account.email} ${account.name}`.toLowerCase().includes(words),
  );

  return (
    <Page title="Panel admin" intro="Beri atau cabut paket Pro. Halaman ini hanya terbuka untuk akun admin.">
      {error ? (
        <EmptyState title="Daftar akun tidak bisa dimuat" body={error}>
          <Button onClick={() => void load()}>Coba lagi</Button>
        </EmptyState>
      ) : !accounts ? (
        <LoadingRows label="Memuat daftar akun" />
      ) : (
        <>
          <div className="mb-5 space-y-3">
            <label className="block text-sm font-semibold">
              Cari email atau nama
              <input
                type="search"
                value={query}
                autoComplete="off"
                onChange={(event) => setQuery(event.target.value)}
                className={`${FIELD} mt-1.5 font-normal`}
              />
            </label>
            <FilterGroup
              label="Paket"
              value={plan}
              onChange={setPlan}
              options={[
                { value: "" as const, label: `Semua akun (${accounts.length})` },
                { value: "pro" as const, label: `Pro (${accounts.filter((account) => account.plan === "pro").length})` },
              ]}
            />
          </div>
          {found.length > 0 && (
            <ul className="divide-y divide-line border-y border-line">
              {found.slice(0, SHOWN).map((account) => {
                const pro = account.plan === "pro";
                return (
                  <li key={account.id} className="flex items-center gap-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-strong" title={account.email}>
                        {account.email}
                      </p>
                      <p className="text-[13px] text-muted">
                        {pro ? <strong className="text-strong">Pro</strong> : "Free"}, {account.name}, daftar {formatDate(account.created_at)}
                        {!account.confirmed && ", email belum dikonfirmasi"}
                      </p>
                    </div>
                    <Button
                      variant={pro ? "quiet" : "primary"}
                      className="h-11 shrink-0"
                      disabled={saving !== null}
                      aria-label={pro ? `Cabut Pro dari ${account.email}` : `Beri Pro ke ${account.email}`}
                      onClick={() => void (pro ? revoke(account) : give(account))}
                    >
                      {saving === account.id ? "Menyimpan…" : pro ? "Cabut Pro" : "Beri Pro"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-4 text-sm text-muted">
            {!found.length
              ? words
                ? "Tidak ada akun yang cocok dengan pencarian ini."
                : "Belum ada akun Pro. Pilih Semua akun, lalu tekan Beri Pro."
              : found.length > SHOWN
                ? `Menampilkan ${SHOWN} dari ${found.length} akun. Ketik emailnya untuk mempersempit.`
                : "Tamu tidak muncul di sini. Minta mereka menyimpan riwayatnya dengan email dulu di Pengaturan."}
          </p>
        </>
      )}
    </Page>
  );
}
