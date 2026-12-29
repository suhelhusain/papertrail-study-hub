// Browser-side helpers for sending a file to storage and opening a download.
import { FILES_BUCKET } from "./files";

const BASE = import.meta.env["VITE_SUPABASE_URL"] as string;
const KEY = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string;

/** Sends the file with the one-time ticket from startUpload, reporting 0–100 as it goes. */
export function sendFile(
  file: File,
  ticket: { path: string; token: string },
  onProgress: (percent: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const path = ticket.path.split("/").map(encodeURIComponent).join("/");
    const xhr = new XMLHttpRequest();
    xhr.open(
      "PUT",
      `${BASE}/storage/v1/object/upload/sign/${FILES_BUCKET}/${path}?token=${encodeURIComponent(ticket.token)}`,
    );
    xhr.setRequestHeader("apikey", KEY);
    xhr.setRequestHeader("x-upsert", "true");
    xhr.setRequestHeader("content-type", "application/pdf");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      if (xhr.status === 413) return reject(new Error("This file is larger than 50 MB."));
      if (xhr.status === 415) return reject(new Error("Only PDF files can be uploaded."));
      reject(new Error("The upload was rejected. Please try again."));
    };
    xhr.onerror = () =>
      reject(new Error("The connection dropped. Check your internet and try again."));
    xhr.send(file);
  });
}

export function openDownload(path: string) {
  window.location.assign(`${BASE}${path}`);
}

/** Full address of a link from getDownloadLink, for the on-page reader. */
export function fileUrl(path: string) {
  return `${BASE}${path}`;
}
