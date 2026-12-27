// Shared rules for uploaded PDFs: where a file is stored and what counts as a valid upload.
import { SUBJECTS, type Subject } from "./data";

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

/** Keep in sync with the public study_files read policy: only the educational catalog is public. */
export function isPublicStudyFile(file: { cycle: string; subject_id: string; category: string }): boolean {
  return (
    CATEGORIES.some((category) => category.id === file.category) &&
    SUBJECTS.some((subject) => subject.id === file.subject_id && subject.cycle === file.cycle)
  );
}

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

// Other names a subject's folder is likely to have, written the way squash() leaves them.
const SUBJECT_ALIASES: Record<string, string[]> = {
  maths: ["math", "mathematics", "maths1", "math1", "mathematics1", "m1"],
  "maths-2": ["maths2", "math2", "mathematics2", "m2"],
  "web-tech": ["webtechnology", "webtechnologies", "web"],
  "cyber-security": ["cyber"],
  iot: ["internetofthings"],
  "c-programming": ["c", "clanguage", "cprog", "programminginc"],
  python: ["pythonprogramming"],
};

const PAPER_WORDS = /papers?|pyqs?|previousyears?|questions?|exams?|midsem|endsem/g;
const MATERIAL_WORDS = /notes?|materials?|study|syllabus|books?|slides?|ppts?/g;

function squash(text: string): string {
  return text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function subjectByKey(key: string): Subject | undefined {
  if (!key) return undefined;
  return SUBJECTS.find(
    (s) => squash(s.id) === key || squash(s.name) === key || (SUBJECT_ALIASES[s.id] ?? []).includes(key),
  );
}

/** The subject a folder is named after, e.g. "Web Technology", "Engineering Physics" or "Maths PYQ". */
export function subjectForFolder(folderName: string): Subject | undefined {
  const key = squash(folderName);
  const trimmed = key.replace(/^(engineering|basic|applied)/, "").replace(/engineering$/, "");
  return (
    subjectByKey(key) ??
    subjectByKey(trimmed) ??
    subjectByKey(trimmed.replace(PAPER_WORDS, "").replace(MATERIAL_WORDS, ""))
  );
}

/** The section a folder name points to, e.g. "Past papers" or "Notes", if it says. */
export function categoryForFolder(folderName: string): FileCategory | undefined {
  const key = squash(folderName);
  if (key.search(PAPER_WORDS) >= 0) return "papers";
  if (key.search(MATERIAL_WORDS) >= 0) return "material";
  return undefined;
}

/** Where a PDF from a dropped folder goes: the nearest folder above it that names a subject, and a section if one says so. */
export function routeByFolders(
  folders: string[],
  fallbackCategory: FileCategory,
): { subject: Subject | undefined; category: FileCategory } {
  let subject: Subject | undefined;
  let category: FileCategory | undefined;
  for (const folder of [...folders].reverse()) {
    subject ??= subjectForFolder(folder);
    category ??= categoryForFolder(folder);
  }
  return { subject, category: category ?? fallbackCategory };
}
