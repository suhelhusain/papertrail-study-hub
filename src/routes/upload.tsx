import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2,
  CircleAlert,
  FileUp,
  FolderUp,
  Loader2,
  LockKeyhole,
  UploadCloud,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CYCLES, SUBJECTS, getSubject } from "@/lib/data";
import {
  CATEGORIES,
  formatSize,
  isPdfName,
  routeByFolders,
  storagePath,
  uploadProblem,
  type FileCategory,
} from "@/lib/files";
import { sendFile } from "@/lib/files-client";
import { checkUploadPasscode, finishUpload, startUpload } from "@/lib/files.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/upload")({
  head: () => ({
    meta: [
      { title: "Upload PDFs | PaperTrail" },
      {
        name: "description",
        content: "Add past papers and study material to a PaperTrail subject.",
      },
      { property: "og:title", content: "Upload PDFs | PaperTrail" },
      {
        property: "og:description",
        content: "Add past papers and study material to a PaperTrail subject.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: UploadPage,
});

type Item = {
  key: string;
  name: string;
  size: number;
  folder: string;
  subjectId: string;
  status: "waiting" | "uploading" | "done" | "error";
  progress: number;
  message?: string;
};

/** A chosen file and the folders it sat in, outermost first. */
type Picked = { file: File; folders: string[] };

/** Stands in for a subject in the picker: each PDF goes to the subject its folder is named after. */
const BY_FOLDER = "by-folder";

/** Every file inside what was dropped, including files in folders and their subfolders. */
async function droppedFiles(data: DataTransfer): Promise<{ files: Picked[]; hadFolder: boolean }> {
  const entries = Array.from(data.items)
    .map((item) => item.webkitGetAsEntry())
    .filter((entry): entry is FileSystemEntry => entry !== null);
  if (!entries.some((e) => e.isDirectory)) {
    return { files: Array.from(data.files, (file) => ({ file, folders: [] })), hadFolder: false };
  }

  const files: Picked[] = [];
  async function walk(entry: FileSystemEntry, folders: string[]): Promise<void> {
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) =>
        (entry as FileSystemFileEntry).file(resolve, reject),
      );
      files.push({ file, folders });
      return;
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    // readEntries returns a batch at a time; keep asking until it is empty.
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
        reader.readEntries(resolve, reject),
      );
      if (batch.length === 0) break;
      for (const child of batch) await walk(child, [...folders, entry.name]);
    }
  }
  for (const entry of entries) await walk(entry, []);
  return { files, hadFolder: true };
}

function UploadPage() {
  // Kept only while this page is open: the passcode is never saved on the device.
  const [passcode, setPasscode] = useState<string | null>(null);
  return passcode === null ? (
    <PasscodeGate onUnlock={setPasscode} />
  ) : (
    <Uploader passcode={passcode} />
  );
}

function PasscodeGate({ onUnlock }: { onUnlock: (passcode: string) => void }) {
  const [value, setValue] = useState("");
  const check = useServerFn(checkUploadPasscode);
  const unlock = useMutation({
    mutationFn: (passcode: string) => check({ data: { passcode } }),
    onSuccess: (result, passcode) => {
      if (result.ok) onUnlock(passcode);
    },
  });
  const wrong = unlock.isSuccess && !unlock.data.ok;

  return (
    <div className="relative">
      <div className="absolute inset-x-0 top-0 h-72 bg-hero" aria-hidden="true" />
      <div className="relative mx-auto max-w-md px-4 py-16 sm:px-6">
        <LockKeyhole className="size-10 text-primary" aria-hidden="true" />
        <h1 className="mt-4 font-display text-4xl font-extrabold">Admins only</h1>
        <p className="mt-2 text-muted-foreground">
          Enter the admin passcode to upload papers and notes.
        </p>
        <form
          className="mt-8 space-y-4 rounded-3xl border bg-card p-5 sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (value) unlock.mutate(value);
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="passcode">Passcode</Label>
            <Input
              id="passcode"
              type="password"
              autoComplete="current-password"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={wrong}
              aria-describedby="passcode-error"
            />
            <p id="passcode-error" role="alert" className="min-h-5 text-sm text-destructive">
              {wrong && "That passcode isn't right."}
              {unlock.isError && "Couldn't check the passcode. Please try again."}
            </p>
          </div>
          <Button
            type="submit"
            className="w-full rounded-full"
            disabled={!value || unlock.isPending}
          >
            {unlock.isPending ? <Loader2 className="animate-spin" /> : <LockKeyhole />}
            Unlock
          </Button>
        </form>
      </div>
    </div>
  );
}

function Uploader({ passcode }: { passcode: string }) {
  const [subjectId, setSubjectId] = useState(BY_FOLDER);
  const [category, setCategory] = useState<FileCategory>("papers");
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const counter = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const start = useServerFn(startUpload);
  const finish = useServerFn(finishUpload);
  const queryClient = useQueryClient();

  const byFolder = subjectId === BY_FOLDER;
  const subject = byFolder ? undefined : getSubject(subjectId);
  const ready = byFolder || subject !== undefined;
  const busy = items.some((i) => i.status === "waiting" || i.status === "uploading");
  const done = items.filter((i) => i.status === "done").length;
  const failed = items.filter((i) => i.status === "error").length;

  function patch(key: string, change: Partial<Item>) {
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...change } : i)));
  }

  async function uploadOne(
    key: string,
    file: File,
    filename: string,
    target: { subjectId: string; category: FileCategory },
  ) {
    patch(key, { status: "uploading", progress: 0 });
    try {
      const ticket = await start({ data: { ...target, passcode, filename, size: file.size } });
      await sendFile(file, ticket, (progress) => patch(key, { progress }));
      await finish({ data: { ...target, passcode, filename } });
      patch(key, { status: "done", progress: 100 });
      await queryClient.invalidateQueries({ queryKey: ["subject-files", target.subjectId] });
    } catch (error) {
      patch(key, {
        status: "error",
        message:
          error instanceof Error && error.message
            ? error.message
            : "Something went wrong. Please try again.",
      });
    }
  }

  function addFiles(picked: Picked[]) {
    if (!ready || picked.length === 0) return;
    const planned = picked.map(({ file, folders }) => ({
      file,
      folders,
      ...(subject ? { subject, category } : routeByFolders(folders, category)),
    }));
    // Two PDFs with one name in different subfolders (2023/End Sem.pdf, 2024/End Sem.pdf) would replace each other, so those get their folder's name in front.
    const sameSpot = new Map<string, number>();
    const spot = (p: (typeof planned)[number]) =>
      p.subject ? storagePath(p.subject, p.category, p.file.name).toLowerCase() : "";
    for (const p of planned) sameSpot.set(spot(p), (sameSpot.get(spot(p)) ?? 0) + 1);

    const added = planned.map((p) => {
      const parent = p.folders.at(-1);
      const name =
        p.subject && parent && (sameSpot.get(spot(p)) ?? 0) > 1
          ? `${parent} - ${p.file.name}`
          : p.file.name;
      const problem =
        uploadProblem({ name, size: p.file.size }) ??
        (p.subject
          ? null
          : "None of its folders is named after a subject. Rename the folder, or pick the subject above.");
      const path = p.subject ? storagePath(p.subject, p.category, name) : "";
      const item: Item = {
        key: `f${counter.current++}`,
        name,
        size: p.file.size,
        folder: p.subject ? path.slice(0, path.lastIndexOf("/")) : p.folders.join(" / "),
        subjectId: p.subject?.id ?? "",
        status: problem ? "error" : "waiting",
        progress: 0,
        ...(problem ? { message: problem } : {}),
      };
      return {
        item,
        file: p.file,
        target: p.subject ? { subjectId: p.subject.id, category: p.category } : null,
      };
    });
    setItems((list) => [...added.map((a) => a.item), ...list]);
    // One file at a time, so progress is easy to follow and slow connections cope.
    for (const { item, file, target } of added) {
      if (item.status === "waiting" && target) {
        queue.current = queue.current.then(() => uploadOne(item.key, file, item.name, target));
      }
    }
  }

  /** A folder usually holds other things too, so only its PDFs are taken. */
  function addFolder(files: Picked[]) {
    if (!ready) return;
    const pdfs = files.filter((f) => isPdfName(f.file.name));
    const skipped = files.length - pdfs.length;
    if (pdfs.length === 0) {
      toast.error("No PDFs found in that folder");
      return;
    }
    if (skipped > 0)
      toast(
        `Skipped ${skipped} ${skipped === 1 ? "file that isn't a PDF" : "files that aren't PDFs"}`,
      );
    addFiles(pdfs);
  }

  return (
    <div className="relative">
      <div className="absolute inset-x-0 top-0 h-72 bg-hero" aria-hidden="true" />
      <div className="relative mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <p className="font-mono text-xs text-muted-foreground uppercase">
          For the people running PaperTrail
        </p>
        <h1 className="mt-2 font-display text-5xl font-extrabold">Upload PDFs</h1>
        <p className="mt-2 text-muted-foreground">
          Drop one folder that has a subfolder per subject and every PDF goes to its own subject. Or
          pick a single subject and add PDFs to it.
        </p>

        <div className="mt-8 space-y-6 rounded-3xl border bg-card p-5 sm:p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="subject">Subject</Label>
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger id="subject" className="w-full">
                  <SelectValue placeholder="Choose a subject" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={BY_FOLDER}>Sort by folder name</SelectItem>
                  </SelectGroup>
                  {CYCLES.map((cycle) => (
                    <SelectGroup key={cycle.id}>
                      <SelectLabel>{cycle.name}</SelectLabel>
                      {SUBJECTS.filter((s) => s.cycle === cycle.id).map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-sm leading-none font-medium" id="section-label">
                Section
              </p>
              <div
                role="radiogroup"
                aria-labelledby="section-label"
                className="grid grid-cols-2 gap-1 rounded-full bg-secondary p-1"
              >
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={category === c.id}
                    onClick={() => setCategory(c.id)}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                      category === c.id
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              {byFolder && (
                <p className="text-xs text-muted-foreground">
                  Used when a folder name doesn't say papers or notes.
                </p>
              )}
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (ready) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (!ready) return;
              void droppedFiles(e.dataTransfer).then(({ files, hadFolder }) => {
                if (hadFolder) addFolder(files);
                else if (byFolder) toast.error("Drop a folder, or pick a subject for single PDFs");
                else addFiles(files);
              });
            }}
            className={cn(
              "flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-10 text-center transition-colors",
              dragging && "border-primary bg-primary/5",
              !ready && "opacity-60",
            )}
          >
            <UploadCloud className="size-10 text-primary" aria-hidden="true" />
            <p className="font-medium">
              {byFolder
                ? "Drop your whole folder here"
                : subject
                  ? "Drop PDFs or a whole folder here"
                  : "Choose a subject first"}
            </p>
            {byFolder && (
              <p className="max-w-md text-sm text-muted-foreground">
                Each PDF goes to the subject its folder is named after, such as Maths, Chemistry or
                Web Tech.
              </p>
            )}
            {subject && (
              <p className="font-mono text-xs break-all text-muted-foreground">
                Goes into {subject.cycle} / {subject.id} / {category}
              </p>
            )}
            <input
              ref={input}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              className="sr-only"
              aria-label="Choose PDF files"
              tabIndex={-1}
              onChange={(e) => {
                addFiles(Array.from(e.target.files ?? [], (file) => ({ file, folders: [] })));
                e.target.value = "";
              }}
            />
            <input
              ref={folderInput}
              type="file"
              multiple
              className="sr-only"
              aria-label="Choose a folder of PDFs"
              tabIndex={-1}
              {...{ webkitdirectory: "" }}
              onChange={(e) => {
                addFolder(
                  Array.from(e.target.files ?? [], (file) => ({
                    file,
                    folders: file.webkitRelativePath.split("/").slice(0, -1),
                  })),
                );
                e.target.value = "";
              }}
            />
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                type="button"
                className="rounded-full"
                disabled={!ready}
                onClick={() => folderInput.current?.click()}
              >
                <FolderUp />
                Choose a folder
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                disabled={!subject}
                onClick={() => input.current?.click()}
              >
                <FileUp />
                Choose PDFs
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              A folder uploads every PDF inside it, subfolders included. PDF only, up to 50 MB each.
              A file with the same name replaces the old one.
            </p>
          </div>

          {items.length > 0 && (
            <div>
              <p className="text-sm text-muted-foreground" role="status">
                {busy
                  ? `Uploading… ${done} of ${items.length} done`
                  : `${done} uploaded${failed > 0 ? `, ${failed} failed` : ""}`}
              </p>
              <ul className="mt-3 space-y-2">
                {items.map((item) => (
                  <li key={item.key} className="rounded-2xl border bg-background/40 p-4">
                    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                      {item.status === "done" ? (
                        <CheckCircle2 className="size-5 shrink-0 text-primary" aria-hidden="true" />
                      ) : item.status === "error" ? (
                        <CircleAlert
                          className="size-5 shrink-0 text-destructive"
                          aria-hidden="true"
                        />
                      ) : (
                        <Loader2
                          className="size-5 shrink-0 animate-spin text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium">{item.name}</p>
                        <p className="truncate font-mono text-xs text-muted-foreground">
                          {formatSize(item.size)} · {item.folder}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-muted-foreground">
                        {item.status === "done" && "Uploaded"}
                        {item.status === "waiting" && "Waiting"}
                        {item.status === "uploading" && `${item.progress}%`}
                        {item.status === "error" && "Failed"}
                      </span>
                    </div>
                    {item.status === "uploading" && (
                      <Progress
                        value={item.progress}
                        className="mt-3 h-1.5"
                        aria-label={`Upload progress for ${item.name}`}
                      />
                    )}
                    {item.status === "error" && (
                      <p className="mt-2 text-sm text-destructive">{item.message}</p>
                    )}
                    {item.status === "done" && (
                      <Link
                        to="/subjects/$subjectId"
                        params={{ subjectId: item.subjectId }}
                        search={{ tab: item.folder.endsWith("/material") ? "material" : "papers" }}
                        className="mt-2 inline-block text-sm text-primary underline-offset-4 hover:underline"
                      >
                        See it on the subject page
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
