"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "./icons";

export function IconButton({
  icon,
  label,
  size = 20,
  className = "",
  ...props
}: { icon: IconName; label: string; size?: number } & Omit<React.ComponentProps<"button">, "children">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`tap inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-raised active:bg-line disabled:opacity-40 disabled:hover:bg-transparent ${className}`}
      {...props}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}

const BUTTON = {
  primary: "bg-ink text-canvas hover:bg-strong active:opacity-80",
  quiet: "border border-line text-ink hover:bg-raised active:bg-line",
  danger: "border border-danger text-danger hover:bg-raised active:bg-line",
};

export function Button({
  variant = "quiet",
  className = "",
  ...props
}: { variant?: keyof typeof BUTTON } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={`tap inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors disabled:opacity-50 ${BUTTON[variant]} ${className}`}
      {...props}
    />
  );
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // showModal() memindahkan fokus ke tombol pertama, jadi autoFocus React tidak bertahan.
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className={`m-auto max-h-[85dvh] w-[calc(100%-32px)] flex-col overflow-hidden rounded-2xl border border-line bg-surface p-0 open:flex ${wide ? "max-w-xl" : "max-w-md"}`}
    >
      {open && (
        <>
          <header className="flex items-center justify-between gap-3 py-3 pr-3 pl-5">
            <h2 id={titleId} className="text-lg font-bold text-strong">
              {title}
            </h2>
            <IconButton icon="close" label="Tutup" onClick={onClose} />
          </header>
          <div className="min-h-0 overflow-y-auto px-5 pb-5">{children}</div>
        </>
      )}
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  title,
  body,
  action,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  body: string;
  action: string;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <p className="text-ink">{body}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Batal</Button>
        <Button
          variant="danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm();
            setBusy(false);
          }}
        >
          {busy ? "Menghapus…" : action}
        </Button>
      </div>
    </Dialog>
  );
}

export const FIELD =
  "h-11 w-full rounded-xl border border-line bg-canvas px-3 text-base text-ink placeholder:text-muted sm:text-[15px]";

export function TextDialog({
  open,
  onClose,
  title,
  label,
  placeholder,
  hint,
  initial = "",
  action,
  type = "text",
  maxLength,
  allowEmpty,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  label: string;
  placeholder?: string;
  hint?: string;
  initial?: string;
  action: string;
  type?: "text" | "url";
  maxLength?: number;
  allowEmpty?: boolean;
  /** Mengembalikan pesan galat, atau null jika berhasil. */
  onSubmit: (value: string) => Promise<string | null>;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <TextForm {...{ label, placeholder, hint, initial, action, type, maxLength, allowEmpty, onSubmit, onClose }} />
    </Dialog>
  );
}

function TextForm({
  label,
  placeholder,
  hint,
  initial,
  action,
  type,
  maxLength,
  allowEmpty,
  onSubmit,
  onClose,
}: Omit<React.ComponentProps<typeof TextDialog>, "open" | "title">) {
  const id = useId();
  const [value, setValue] = useState(initial ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        if (!value.trim() && !allowEmpty) {
          setError("Bagian ini belum diisi.");
          return;
        }
        setBusy(true);
        const message = await onSubmit(value.trim());
        setBusy(false);
        if (message) setError(message);
        else onClose();
      }}
    >
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        data-autofocus
        type={type}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-hint`}
        onChange={(event) => {
          setValue(event.target.value);
          setError(null);
        }}
        className={FIELD}
      />
      <p id={`${id}-hint`} role={error ? "alert" : undefined} className={`mt-1.5 text-sm ${error ? "text-danger" : "text-muted"}`}>
        {error ?? hint}
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Batal</Button>
        <Button type="submit" variant="primary" disabled={busy}>
          {action}
        </Button>
      </div>
    </form>
  );
}

export type MenuItem = {
  label: string;
  hint?: string;
  icon?: React.ReactNode;
  danger?: boolean;
  checked?: boolean;
  onSelect: () => void;
};

export function Menu({
  label,
  trigger,
  triggerClassName,
  items,
  side = "bottom",
  align = "end",
  disabled,
}: {
  label: string;
  trigger: React.ReactNode;
  triggerClassName: string;
  items: MenuItem[];
  side?: "top" | "bottom";
  align?: "start" | "end";
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const radio = items.some((item) => item.checked !== undefined);

  useEffect(() => {
    if (!open) return;
    const options = list.current?.querySelectorAll<HTMLElement>("button");
    const checked = list.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    (checked ?? options?.[0])?.focus();
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function onKeyDown(event: React.KeyboardEvent) {
    const options = [...(list.current?.querySelectorAll<HTMLElement>("button") ?? [])];
    const index = options.indexOf(document.activeElement as HTMLElement);
    const move = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: options.length - 1 }[event.key];
    if (move !== undefined) {
      event.preventDefault();
      options.at(move % options.length)?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      button.current?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {open && (
        <div
          ref={list}
          role="menu"
          aria-label={label}
          onKeyDown={onKeyDown}
          className={`absolute z-30 w-max max-w-[calc(100vw-32px)] min-w-56 rounded-2xl border border-line bg-surface p-1.5 shadow-lg shadow-black/30 ${side === "top" ? "bottom-full mb-2" : "top-full mt-2"} ${align === "start" ? "left-0" : "right-0"}`}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role={radio ? "menuitemradio" : "menuitem"}
              aria-checked={radio ? Boolean(item.checked) : undefined}
              onClick={() => {
                setOpen(false);
                button.current?.focus();
                item.onSelect();
              }}
              className={`tap flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-raised active:bg-line ${item.danger ? "text-danger" : "text-ink"}`}
            >
              {item.icon}
              <span className="flex-1">
                <span className="block font-medium">{item.label}</span>
                {item.hint && <span className="block text-[13px] text-muted">{item.hint}</span>}
              </span>
              {item.checked && <Icon name="tick" size={18} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function EmptyState({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="py-10">
      <p className="text-lg font-bold text-strong">{title}</p>
      <p className="mt-1 max-w-[52ch] text-muted">{body}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

export function LoadingRows({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden="true" className="my-3 h-12 rounded-xl bg-surface" style={{ width: `${100 - i * 9}%` }} />
      ))}
    </div>
  );
}
