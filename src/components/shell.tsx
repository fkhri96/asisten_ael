"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, Suspense, useContext, useEffect, useRef, useState } from "react";
import { useStored } from "@/lib/storage-state";
import { Icon, AelMark, type IconName } from "./icons";
import { useLibrary } from "./library";
import { SearchDialog } from "./search-dialog";
import { SettingsDialog } from "./settings-dialog";
import { Button, IconButton } from "./ui";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/koleksi", label: "Koleksi", icon: "bookmark" },
  { href: "/dokumen", label: "Dokumen", icon: "file" },
  { href: "/action-items", label: "Action Items", icon: "check" },
  { href: "/folder", label: "Folder", icon: "folder" },
];
const HISTORY_STEP = 40;

const DrawerContext = createContext<() => void>(() => undefined);

export function Shell({ children }: { children: React.ReactNode }) {
  const { status, error, reload } = useLibrary();
  const [collapsed, setCollapsed] = useStored("sidebar", "open");
  const [dialog, setDialog] = useState<"search" | "settings" | null>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const closeDrawer = () => drawer.current?.close();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setDialog("search");
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const open = (name: "search" | "settings") => {
    closeDrawer();
    setDialog(name);
  };

  return (
    <DrawerContext value={() => drawer.current?.showModal()}>
      <a href="#konten" className="sr-only z-50 rounded-xl bg-ink px-4 py-2 font-semibold text-canvas focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Lewati ke konten
      </a>
      <div className="flex h-dvh">
        <div className="hidden md:block">
          <Suspense fallback={<div className="h-full w-65 bg-surface" />}>
            <Sidebar
              collapsed={collapsed === "collapsed"}
              onCollapse={() => setCollapsed(collapsed === "collapsed" ? "open" : "collapsed")}
              onSearch={() => open("search")}
              onSettings={() => open("settings")}
            />
          </Suspense>
        </div>
        <dialog
          ref={drawer}
          aria-label="Menu"
          onClick={(event) => event.target === event.currentTarget && closeDrawer()}
          className="drawer m-0 h-dvh max-h-none w-[min(300px,85vw)] max-w-none bg-surface p-0 md:hidden"
        >
          <Suspense>
            <Sidebar onNavigate={closeDrawer} onClose={closeDrawer} onSearch={() => open("search")} onSettings={() => open("settings")} />
          </Suspense>
        </dialog>

        <main id="konten" className="min-w-0 flex-1">
          {status === "error" ? (
            <div className="mx-auto max-w-lg px-4 pt-24">
              <h1 className="text-2xl font-bold text-strong">Data tidak bisa dimuat</h1>
              <p role="alert" className="mt-2">
                {error}
              </p>
              <Button className="mt-5" onClick={() => void reload()}>
                Coba lagi
              </Button>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
      <SearchDialog open={dialog === "search"} onClose={() => setDialog(null)} />
      <SettingsDialog open={dialog === "settings"} onClose={() => setDialog(null)} />
    </DrawerContext>
  );
}

export function TopBar({ title, children }: { title?: string; children?: React.ReactNode }) {
  const openDrawer = useContext(DrawerContext);
  return (
    <header className="flex h-14 shrink-0 items-center gap-1 px-2 md:px-4">
      <IconButton icon="menu" label="Buka menu" onClick={openDrawer} className="md:hidden" />
      {title ? <h1 className="min-w-0 flex-1 truncate px-1 font-semibold text-strong">{title}</h1> : <div className="flex-1" />}
      {children}
    </header>
  );
}

export function Page({ title, intro, action, children }: { title: string; intro: string; action?: React.ReactNode; children: React.ReactNode }) {
  const openDrawer = useContext(DrawerContext);
  return (
    <div className="relative h-full overflow-y-auto">
      <div className="flex h-14 items-center px-2 md:hidden">
        <IconButton icon="menu" label="Buka menu" onClick={openDrawer} />
      </div>
      <div className="mx-auto max-w-[800px] px-4 pb-16 md:pt-14">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[28px] leading-tight font-bold [overflow-wrap:anywhere] text-strong">{title}</h1>
            <p className="mt-1.5 max-w-[56ch] text-muted">{intro}</p>
          </div>
          {action}
        </div>
        {children}
      </div>
    </div>
  );
}

function Sidebar({
  collapsed,
  onCollapse,
  onNavigate,
  onClose,
  onSearch,
  onSettings,
}: {
  collapsed?: boolean;
  onCollapse?: () => void;
  onNavigate?: () => void;
  onClose?: () => void;
  onSearch: () => void;
  onSettings: () => void;
}) {
  const pathname = usePathname();
  const { sessions, status, profile, user } = useLibrary();
  const [limit, setLimit] = useState(HISTORY_STEP);
  const name = profile?.display_name ?? "";
  const row = "tap flex h-10 items-center gap-3 rounded-full px-3 text-sm transition-colors";

  return (
    <div className={`flex h-full flex-col bg-surface ${onCollapse ? (collapsed ? "w-17" : "w-65") : "w-full"}`}>
      <div className={`flex items-center px-3 pt-3 pb-2 ${collapsed ? "flex-col gap-1" : "gap-0.5"}`}>
        <Link
          href="/"
          onClick={onNavigate}
          aria-label="Ael, halaman utama"
          className={`flex items-center gap-2 rounded-full text-base font-bold text-strong ${collapsed ? "size-10 justify-center" : "h-11 min-w-0 flex-1 px-2"}`}
        >
          <AelMark size={26} />
          {!collapsed && "Ael"}
        </Link>
        <IconButton icon="search" label="Cari riwayat (Ctrl+K)" onClick={onSearch} />
        {onCollapse && (
          <IconButton icon="sidebar" label={collapsed ? "Lebarkan sidebar" : "Ciutkan sidebar"} aria-expanded={!collapsed} onClick={onCollapse} />
        )}
        {onClose && <IconButton icon="close" label="Tutup menu" onClick={onClose} />}
      </div>

      <div className="px-3 pt-1">
        <Link
          href="/"
          onClick={onNavigate}
          aria-label="Ringkasan Baru"
          title={collapsed ? "Ringkasan Baru" : undefined}
          className={`tap flex h-10 items-center gap-3 rounded-xl border border-line text-sm font-semibold transition-colors hover:bg-raised active:bg-line ${collapsed ? "justify-center" : "px-3"}`}
        >
          <Icon name="plus" />
          {!collapsed && "Ringkasan Baru"}
        </Link>
      </div>

      <nav aria-label="Utama" className="mt-3 px-3">
        <ul className="space-y-0.5">
          {NAV.map(({ href, label, icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  aria-label={label}
                  title={collapsed ? label : undefined}
                  className={`${row} ${collapsed ? "justify-center px-0" : ""} ${active ? "bg-raised font-semibold text-strong" : "text-ink hover:bg-raised"}`}
                >
                  <Icon name={icon} />
                  {!collapsed && label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {collapsed ? (
        <div className="flex-1" />
      ) : (
        <nav aria-label="Riwayat" className="relative mt-4 min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          <h2 className="px-3 pb-1.5 text-[13px] font-semibold text-muted">Semua</h2>
          {status === "loading" && (
            <div role="status" className="space-y-2 px-3 pt-1">
              <span className="sr-only">Memuat riwayat</span>
              {[80, 62, 71].map((width) => (
                <div key={width} aria-hidden="true" className="h-4 rounded bg-raised" style={{ width: `${width}%` }} />
              ))}
            </div>
          )}
          {status === "ready" && !sessions.length && (
            <p className="px-3 text-sm text-muted">Belum ada riwayat. Ringkasan pertamamu akan muncul di sini.</p>
          )}
          <ul className="space-y-0.5">
            {sessions.slice(0, limit).map((session) => {
              const active = pathname === `/s/${session.id}`;
              return (
                <li key={session.id}>
                  <Link
                    href={`/s/${session.id}`}
                    onClick={onNavigate}
                    title={session.title}
                    aria-current={active ? "page" : undefined}
                    className={`tap flex h-9 items-center rounded-full px-3 text-sm transition-colors ${active ? "bg-raised font-semibold text-strong" : "text-ink hover:bg-raised"}`}
                  >
                    <span className="truncate">{session.title}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {sessions.length > limit && (
            <button
              type="button"
              onClick={() => setLimit((value) => value + HISTORY_STEP)}
              className="tap mt-1 h-9 px-3 text-sm font-semibold text-link hover:underline"
            >
              Tampilkan lebih banyak
            </button>
          )}
        </nav>
      )}

      <div className="border-t border-line p-2 pb-[max(8px,env(safe-area-inset-bottom))]">
        <button
          type="button"
          title="Pengaturan"
          onClick={onSettings}
          className={`flex min-h-13 w-full items-center gap-2 rounded-xl p-1.5 text-left transition-colors hover:bg-raised active:bg-line ${collapsed ? "justify-center" : ""}`}
        >
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-raised text-sm font-bold text-strong"
          >
            {name.charAt(0).toUpperCase()}
          </span>
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{name || "Memuat…"}</span>
                {profile && (
                  <span className="block text-[13px] text-muted">
                    {profile.plan === "pro" ? "Pro" : "Free"}
                    {user?.isGuest && ", mode tamu"}
                  </span>
                )}
              </span>
              <Icon name="settings" className="mr-1.5" />
            </>
          )}
          <span className="sr-only">Pengaturan</span>
        </button>
      </div>
    </div>
  );
}
