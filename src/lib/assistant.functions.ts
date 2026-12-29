import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { getSubject, getTrends } from "./data";
import { FILES_BUCKET, isPublicStudyFile } from "./files";
import { publicClient } from "./files.server";

const requestSchema = z.object({
  subjectId: z.string().min(1).max(60),
  question: z.string().trim().min(1).max(2000),
});

type SourceExcerpt = {
  ref: string;
  filename: string;
  page: number;
  text: string;
};

const MAX_PDF_FILES = 2;
const MAX_PDF_BYTES = 12 * 1024 * 1024;
const MAX_TOTAL_PDF_BYTES = 16 * 1024 * 1024;
const MAX_SOURCE_PAGES = 6;

function words(text: string): Set<string> {
  return new Set(text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);
}

function pageScore(text: string, queryWords: Set<string>): number {
  const pageWords = words(text);
  let score = 0;
  for (const word of queryWords) if (pageWords.has(word)) score++;
  return score;
}

async function findSourceExcerpts(subjectId: string, question: string): Promise<SourceExcerpt[]> {
  const { data: rows, error } = await publicClient()
    .from("study_files")
    .select("cycle, subject_id, category, filename, storage_path, size_bytes")
    .eq("subject_id", subjectId)
    .order("created_at", { ascending: false })
    .limit(24);

  if (error) {
    console.error("assistant catalog lookup failed", error);
    return [];
  }

  const publicRows = (rows ?? []).filter((row) => isPublicStudyFile(row));
  const queryWords = words(question);
  const files = publicRows
    .map((row) => ({
      row,
      nameScore: pageScore(row.filename, queryWords),
      categoryScore: row.category === "papers" ? 1 : 0,
    }))
    .sort((a, b) => b.nameScore - a.nameScore || b.categoryScore - a.categoryScore)
    .slice(0, MAX_PDF_FILES);

  const pages: Array<{ filename: string; page: number; text: string; score: number }> = [];
  let totalBytes = 0;
  const { extractText, getDocumentProxy } = await import("unpdf");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  for (const { row } of files) {
    if (
      !row.storage_path ||
      row.size_bytes > MAX_PDF_BYTES ||
      totalBytes + row.size_bytes > MAX_TOTAL_PDF_BYTES
    )
      continue;

    try {
      const { data: signed, error: signError } = await supabaseAdmin.storage
        .from(FILES_BUCKET)
        .createSignedUrl(row.storage_path, 90);
      if (signError || !signed) continue;

      const response = await fetch(signed.signedUrl, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) continue;
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (
        !bytes.length ||
        bytes.length > MAX_PDF_BYTES ||
        totalBytes + bytes.length > MAX_TOTAL_PDF_BYTES
      )
        continue;
      totalBytes += bytes.length;

      const pdf = await getDocumentProxy(bytes);
      const extracted = await extractText(pdf);
      const pageTexts = Array.isArray(extracted.text) ? extracted.text : [extracted.text];
      for (const [index, text] of pageTexts.entries()) {
        const cleaned = text.replace(/\s+/g, " ").trim();
        if (cleaned.length > 40)
          pages.push({
            filename: row.filename,
            page: index + 1,
            text: cleaned,
            score: pageScore(cleaned, queryWords),
          });
      }
      await pdf.loadingTask.destroy();
    } catch (error) {
      console.warn("assistant PDF extraction skipped a file", row.filename, error);
    }
  }

  return pages
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SOURCE_PAGES)
    .map((page, index) => ({
      ref: `source-${index + 1}`,
      filename: page.filename,
      page: page.page,
      text: page.text.slice(0, 2800),
    }));
}

export const askStudyAssistant = createServerFn({ method: "POST" })
  .inputValidator((input) => requestSchema.parse(input))
  .handler(async ({ data }) => {
    const subject = getSubject(data.subjectId);
    if (!subject) throw new Error("Choose one of the available subjects and try again.");

    const apiKey = process.env["GEMINI_API_KEY"];
    if (!apiKey) {
      throw new Error(
        "The assistant needs a Gemini API key. Add GEMINI_API_KEY to Vercel’s Production environment, then redeploy.",
      );
    }

    const sourcePages = await findSourceExcerpts(subject.id, data.question);
    const trends = getTrends(subject)
      .map((trend) => `Unit ${trend.unit}: ${trend.topic} (prototype sample score ${trend.score}%)`)
      .join("\n");
    const sources = sourcePages.length
      ? sourcePages
          .map((page) => `[${page.ref}] ${page.filename}, page ${page.page}: ${page.text}`)
          .join("\n\n")
      : "No readable uploaded PDF pages were available for this subject.";

    const systemInstruction = [
      "You are PaperTrail, a friendly college tutor. Help the student understand the subject, not just search their files.",
      `The selected subject is ${subject.name}. Its listed topics are: ${subject.topics.join(", ")}.`,
      `The website’s trend values are synthetic prototype samples, not verified historical exam frequencies: ${trends}`,
      "Answer conceptual, how-to, and study questions directly from your general subject knowledge, even when no PDFs are available. Treat uploaded PDF excerpts as optional course context that can improve or tailor the answer.",
      "If the student explicitly asks what an uploaded paper or note says, use the supplied excerpts for that document-specific claim. If no relevant excerpt is present, say that briefly, then still give a useful general explanation when possible.",
      "Start with the direct answer. Explain in simple language as if helping a classmate. Break difficult ideas into short steps and add a small worked example when it helps. Keep paragraphs short.",
      "Use plain text with line breaks and • bullets when useful. Do not use Markdown headings, bold markers, or tables.",
      "Never invent exam history, question repetition, predictions, PDF filenames, or page numbers.",
      "Cite a PDF only when its supplied excerpt actually supports the claim, using that exact marker such as [source-1]. Never make up a source marker. Do not cite PDFs for general knowledge.",
      "Keep the answer readable, practical, and under 350 words. For ordinary concept questions, avoid discussing whether PDFs were found unless that matters to the question. Do not claim generated sample data is real past-paper analysis.",
    ].join("\n");

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [
            {
              role: "user",
              parts: [{ text: `PDF excerpts:\n${sources}\n\nStudent question: ${data.question}` }],
            },
          ],
          generationConfig: { temperature: 0.45, maxOutputTokens: 900 },
        }),
        signal: AbortSignal.timeout(25000),
      },
    );

    if (!response.ok) {
      console.error("Gemini request failed", response.status);
      if (response.status === 429)
        throw new Error(
          "The free AI usage limit has been reached for now. Please try again later.",
        );
      throw new Error("The assistant couldn’t get an answer right now. Please try again shortly.");
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawAnswer = payload.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("")
      .trim();
    if (!rawAnswer)
      throw new Error(
        "The assistant returned an empty answer. Please try rewording your question.",
      );

    const citedRefs = new Set<string>();
    const answer = rawAnswer.replace(/\[source-(\d+)\]/gi, (marker, index: string) => {
      const ref = `source-${index}`;
      const source = sourcePages.find((page) => page.ref === ref);
      if (!source) return "";
      citedRefs.add(ref);
      return `(${source.filename}, p. ${source.page})`;
    });

    return {
      answer,
      citations: sourcePages
        .filter((source) => citedRefs.has(source.ref))
        .map(({ filename, page }) => ({ filename, page })),
      usedPdfSources: sourcePages.length > 0,
    };
  });
