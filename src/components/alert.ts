import type { SweetAlertOptions } from "sweetalert2";
import { buttonClass } from "./ui";

/** SweetAlert2 baru diunduh saat pertama dipakai. */
const load = () => import("sweetalert2").then((module) => module.default);

const LOOK = {
  buttonsStyling: false,
  heightAuto: false,
  scrollbarPadding: false,
  cancelButtonText: "Batal",
} satisfies SweetAlertOptions;

const buttons = (confirm: "primary" | "danger") => ({
  popup: "alert-ael",
  confirmButton: buttonClass(confirm),
  cancelButton: buttonClass("quiet"),
});

/** Isi di luar <dialog> yang terbuka tidak bisa diklik, jadi alert ditaruh di dalamnya. */
const target = () => [...document.querySelectorAll<HTMLElement>("dialog[open]")].at(-1) ?? document.body;

/** `run` mengembalikan pesan galat, atau null jika berhasil. Alert tetap terbuka selama `run` berjalan atau gagal. */
export async function confirmAlert(options: { title: string; body: string; action: string; run: () => Promise<string | null | void> }) {
  const Swal = await load();
  const { isConfirmed } = await Swal.fire({
    ...LOOK,
    target: target(),
    icon: "warning",
    iconColor: "var(--danger)",
    title: options.title,
    text: options.body,
    customClass: buttons("danger"),
    confirmButtonText: options.action,
    showCancelButton: true,
    reverseButtons: true,
    focusCancel: true,
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    allowEscapeKey: () => !Swal.isLoading(),
    preConfirm: async () => {
      const error = await options.run();
      if (error) Swal.showValidationMessage(error);
      return !error;
    },
  });
  return isConfirmed;
}

/** Dengan `timer` (milidetik), alert menutup sendiri. */
export async function successAlert(title: string, body: string, timer?: number) {
  const Swal = await load();
  await Swal.fire({
    ...LOOK,
    target: target(),
    icon: "success",
    iconColor: "var(--ink-strong)",
    title,
    text: body,
    customClass: buttons("primary"),
    confirmButtonText: "Oke",
    showConfirmButton: !timer,
    timer,
    timerProgressBar: Boolean(timer),
  });
}

export async function errorAlert(title: string, body: string) {
  const Swal = await load();
  await Swal.fire({
    ...LOOK,
    target: target(),
    icon: "error",
    iconColor: "var(--danger)",
    title,
    text: body,
    customClass: buttons("primary"),
    confirmButtonText: "Oke",
  });
}

export async function toastAlert(text: string, danger = false) {
  const Swal = await load();
  await Swal.fire({
    toast: true,
    // Lapisan teratas browser, supaya terlihat di atas dialog yang terbuka.
    topLayer: true,
    position: "top",
    icon: danger ? "error" : "success",
    iconColor: danger ? "var(--danger)" : "var(--ink-strong)",
    title: text,
    customClass: { popup: "alert-ael" },
    showConfirmButton: false,
    timer: danger ? 7000 : 3500,
    timerProgressBar: true,
  });
}
