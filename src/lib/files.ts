// Shared rules for uploaded PDFs: where a file is stored and what counts as a valid upload.
import type { Subject } from "./data";

export const FILES_BUCKET = "study-files";
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

export const CATEGORIES = [
  { id: "papers", label: "Past papers" },
  { id: "material", label: "Study material" },
] as const;
export type FileCategory = (typeof CATEGORIES)[number]["id"];

export type StudyFile = {
  id: string;
  category: FileCategory;
  filename: string;
  sizeBytes: number;
  createdAt: string;
};

export function isPdfName(name: string): boolean {
  return /\.pdf$/i.test(name.trim());
}

/** Storage only accepts a limited set of characters, so anything else becomes "_". The original name is kept separately for display and download. */
export function storageSafeName(filename: string): string {
  const cleaned = filename
    .normalize("NFKD")
    .replace(/[^\w.\-() ]/g, "_")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.replace(/^\.+/, "") || "file.pdf";
}

/** Files live in cycle/subject/section folders, e.g. physics/python/papers/End Sem 2024.pdf */
export function storagePath(subject: Pick<Subject, "id" | "cycle">, category: FileCategory, filename: string): string {
  return `${subject.cycle}/${subject.id}/${category}/${storageSafeName(filename)}`;
}

/** Returns a message when the file can't be uploaded, otherwise null. */
export function uploadProblem(file: { name: string; size: number }): string | null {
  if (!isPdfName(file.name)) return "Only PDF files can be uploaded.";
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_FILE_BYTES) return "This file is larger than 50 MB.";
  return null;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
