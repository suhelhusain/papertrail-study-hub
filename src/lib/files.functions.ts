import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { getSubject } from "./data";
import {
  FILES_BUCKET,
  MAX_FILE_BYTES,
  isPdfName,
  isPublicStudyFile,
  storagePath,
  type FileCategory,
  type StudyFile,
} from "./files";
import { passcodeMatches, publicClient, requirePasscode } from "./files.server";

const categorySchema = z.enum(["papers", "material"]);
const passcodeSchema = z.string().min(1).max(200);
const targetSchema = z.object({
  passcode: passcodeSchema,
  subjectId: z.string().min(1).max(60),
  category: categorySchema,
  filename: z.string().min(1).max(200).refine(isPdfName, "Only PDF files can be uploaded."),
});

function resolvePath(input: z.infer<typeof targetSchema>) {
  const subject = getSubject(input.subjectId);
  if (!subject) throw new Error("That subject doesn't exist.");
  return { subject, path: storagePath(subject, input.category, input.filename) };
}

export const listSubjectFiles = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ subjectId: z.string().min(1).max(60) }).parse(d))
  .handler(async ({ data }): Promise<StudyFile[]> => {
    const { data: rows, error } = await publicClient()
      .from("study_files")
      .select("id, category, filename, size_bytes, created_at")
      .eq("subject_id", data.subjectId)
      .order("filename")
      .order("id")
      .limit(500);
    if (error) {
      console.error("listSubjectFiles failed", error);
      return [];
    }
    return rows.map((r) => ({
      id: r.id,
      category: r.category as FileCategory,
      filename: r.filename,
      sizeBytes: r.size_bytes,
      createdAt: r.created_at,
    }));
  });

/** Lets the upload page tell the admin whether the passcode is right before they pick files. */
export const checkUploadPasscode = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ passcode: passcodeSchema }).parse(d))
  .handler(async ({ data }) => ({
    ok: await passcodeMatches(data.passcode, process.env["UPLOAD_PASSCODE"]),
  }));

/** Step 1 of an upload: hands the browser a one-time ticket to send the file straight to storage. */
export const startUpload = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    targetSchema.extend({ size: z.number().int().positive().max(MAX_FILE_BYTES) }).parse(d),
  )
  .handler(async ({ data }) => {
    await requirePasscode(data.passcode);
    const { path } = resolvePath(data);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from(FILES_BUCKET)
      .createSignedUploadUrl(path, { upsert: true });
    if (error || !signed) {
      console.error("startUpload failed", error);
      throw new Error("Couldn't start the upload. Please try again.");
    }
    return { path: signed.path, token: signed.token };
  });

/** Step 2: once the file is in storage, list it on the subject page. */
export const finishUpload = createServerFn({ method: "POST" })
  .inputValidator((d) => targetSchema.parse(d))
  .handler(async ({ data }) => {
    await requirePasscode(data.passcode);
    const { subject, path } = resolvePath(data);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const slash = path.lastIndexOf("/");
    const folder = path.slice(0, slash);
    const name = path.slice(slash + 1);
    const { data: found, error: listError } = await supabaseAdmin.storage
      .from(FILES_BUCKET)
      .list(folder, { search: name, limit: 100 });
    const stored = found?.find((f) => f.name === name);
    if (listError || !stored) {
      console.error("finishUpload: file missing", listError);
      throw new Error("The file didn't reach storage. Please try again.");
    }
    const size = Number((stored.metadata as { size?: number } | null)?.size ?? 0);
    const { error } = await supabaseAdmin.from("study_files").upsert(
      {
        cycle: subject.cycle,
        subject_id: subject.id,
        category: data.category,
        filename: data.filename.trim(),
        storage_path: path,
        size_bytes: size,
      },
      { onConflict: "storage_path" },
    );
    if (error) {
      console.error("finishUpload: save failed", error);
      throw new Error("The file uploaded but couldn't be listed. Please try again.");
    }
    return { ok: true };
  });

/**
 * A short-lived link to the file: by default it downloads under the original name;
 * with `view` it serves the PDF for the on-page reader and lasts long enough to read it.
 */
export const getDownloadLink = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid(), view: z.boolean().optional() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Read under the public catalog policy before issuing a privileged storage link.
    const { data: row } = await publicClient()
      .from("study_files")
      .select("filename, storage_path, cycle, subject_id, category")
      .eq("id", data.id)
      .maybeSingle();
    if (!row || !isPublicStudyFile(row)) throw new Error("That file is no longer available.");
    const { data: signed, error } = await supabaseAdmin.storage
      .from(FILES_BUCKET)
      .createSignedUrl(
        row.storage_path,
        data.view ? 3600 : 300,
        data.view ? undefined : { download: row.filename },
      );
    if (error || !signed) {
      console.error("getDownloadLink failed", error);
      throw new Error("Couldn't open that file. Please try again.");
    }
    // Only the path: the browser adds its own backend address.
    const url = new URL(signed.signedUrl);
    return { path: url.pathname + url.search };
  });
