import "server-only";
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import type { Readable } from "node:stream";
import zlib from "node:zlib";
import { AppError } from "./errors";

/*
 * Tautan berasal dari pengguna, jadi server tidak boleh bisa diarahkan ke
 * jaringan internal (SSRF). Alamat IP diperiksa tepat saat koneksi dibuat,
 * bukan sebelumnya, supaya DNS yang berubah di tengah jalan tidak lolos.
 */
const blocked = new net.BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(address, prefix, "ipv4");
}
// Hanya 2000::/3 yang merupakan IPv6 publik. Sisanya, dan rentang terowongan ke IPv4, ditolak.
const publicV6 = new net.BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
const tunnelV6 = new net.BlockList();
for (const [address, prefix] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16]] as const) {
  tunnelV6.addSubnet(address, prefix, "ipv6");
}

export function isPublicAddress(address: string): boolean {
  const family = net.isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  if (family === 6) return publicV6.check(address, "ipv6") && !tunnelV6.check(address, "ipv6");
  return false;
}

const guardedLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0);
    if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address))) {
      return callback(Object.assign(new Error("Alamat internal"), { code: "EBLOCKED" }), "", 0);
    }
    if (options.all) {
      (callback as unknown as (e: null, list: dns.LookupAddress[]) => void)(null, addresses);
    } else {
      callback(null, addresses[0].address, addresses[0].family);
    }
  });
};

const MAX_BYTES = 10 * 1024 * 1024;
const TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 5;

export function parsePublicUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new AppError(400, "Tautan tidak valid. Contoh yang benar: https://contoh.com/artikel");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new AppError(400, "Tautan harus diawali http:// atau https://");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (url.username || url.password || url.port || (net.isIP(host) && !isPublicAddress(host))) {
    throw new AppError(400, "Tautan ini tidak bisa dibuka dari server.");
  }
  return url;
}

function open(url: URL, signal: AbortSignal): Promise<http.IncomingMessage> {
  return new Promise((resolve, reject) => {
    const request = (url.protocol === "https:" ? https : http).get(
      url,
      {
        lookup: guardedLookup,
        signal,
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; Ael/1.0)",
          accept: "text/html,application/xhtml+xml,application/pdf,text/plain;q=0.9",
          "accept-language": "id,en;q=0.8",
          "accept-encoding": "gzip, br",
        },
      },
      resolve,
    );
    request.on("error", reject);
  });
}

async function readCapped(response: http.IncomingMessage): Promise<Uint8Array> {
  const encoding = response.headers["content-encoding"];
  let stream: Readable = response;
  if (encoding === "gzip" || encoding === "x-gzip") stream = response.pipe(zlib.createGunzip());
  else if (encoding === "br") stream = response.pipe(zlib.createBrotliDecompress());
  else if (encoding === "deflate") stream = response.pipe(zlib.createInflate());
  if (stream !== response) response.on("error", (error) => stream.destroy(error));

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BYTES) {
      response.destroy();
      throw new AppError(413, "Halaman ini terlalu besar untuk dibaca (lebih dari 10 MB).");
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function fetchPage(rawUrl: string) {
  let url = parsePublicUrl(rawUrl);
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await open(url, signal);
      const status = response.statusCode ?? 0;
      if (status >= 300 && status < 400 && response.headers.location) {
        response.destroy();
        url = parsePublicUrl(new URL(response.headers.location, url).href);
        continue;
      }
      if (status < 200 || status >= 300) {
        response.destroy();
        throw new AppError(
          422,
          status === 401 || status === 403
            ? "Situs ini menolak dibuka otomatis. Salin isi artikelnya lalu tempel di sini."
            : `Situs menjawab dengan kode ${status}. Periksa lagi tautannya.`,
        );
      }
      const [type = "", ...params] = (response.headers["content-type"] ?? "").toLowerCase().split(";");
      const charset = params.join(";").match(/charset=["']?([\w-]+)/)?.[1];
      return { url: url.href, type: type.trim(), charset, bytes: await readCapped(response) };
    }
    throw new AppError(422, "Tautan ini terlalu banyak dialihkan.");
  } catch (error) {
    if (error instanceof AppError) throw error;
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "EBLOCKED") throw new AppError(400, "Tautan ini tidak bisa dibuka dari server.");
    if (code === "ENOTFOUND") throw new AppError(422, "Alamat situs tidak ditemukan. Periksa lagi tautannya.");
    if (signal.aborted) throw new AppError(504, "Situs terlalu lama menjawab. Coba lagi atau tempel isinya langsung.");
    throw new AppError(422, "Situs tidak bisa dihubungi. Coba lagi atau tempel isinya langsung.");
  }
}
