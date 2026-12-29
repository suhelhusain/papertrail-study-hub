import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowLeft, Download, FileText, Flame, NotebookText } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { z } from "zod";

import { PdfViewer } from "@/components/pdf-viewer";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { YEARS, getMaterials, getPapers, getQuestions, getSubject, getTrends } from "@/lib/data";

import { formatSize, type StudyFile } from "@/lib/files";
import { fileUrl, openDownload } from "@/lib/files-client";
import { getDownloadLink, listSubjectFiles } from "@/lib/files.functions";

const filesQuery = (subjectId: string) =>
  queryOptions({
    queryKey: ["subject-files", subjectId],
    queryFn: () => listSubjectFiles({ data: { subjectId } }),
  });

const TABS = ["papers", "material", "questions", "trends"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/subjects/$subjectId")({
  validateSearch: z.object({ tab: z.string().optional() }),
  loader: async ({ params, context }) => {
    const subject = getSubject(params.subjectId);
    if (!subject) throw notFound();
    await context.queryClient.ensureQueryData(filesQuery(subject.id));
    return subject;
  },
  head: ({ loaderData }) => {
    const title = loaderData
      ? `${loaderData.name} — papers, notes and trends | PaperTrail`
      : "Subject | PaperTrail";
    const description = loaderData
      ? `Previous year papers, study material, important questions and exam trends for ${loaderData.name}.`
      : "Subject page on PaperTrail.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: SubjectPage,
  notFoundComponent: () => (
    <Fallback title="We couldn't find that subject" text="It may have been renamed or removed." />
  ),
  errorComponent: ({ error }: ErrorComponentProps) => (
    <Fallback
      title="This subject didn't load"
      text={error instanceof Error ? error.message : "Please try again."}
    />
  ),
});

function Fallback({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="font-display text-3xl font-bold">{title}</h1>
      <p className="mt-2 text-muted-foreground">{text}</p>
      <Button asChild className="mt-6 rounded-full">
        <Link to="/">Back to all subjects</Link>
      </Button>
    </div>
  );
}

function sampleFile() {
  toast("This is a sample file", {
    description: "Real PDFs will open here once they're uploaded.",
  });
}

function UploadedFiles({ files }: { files: StudyFile[] }) {
  const getLink = useServerFn(getDownloadLink);
  const [reading, setReading] = useState<{ id: string; filename: string; url: string } | null>(
    null,
  );
  const onError = (error: unknown) =>
    toast.error("That file didn't open", {
      description: error instanceof Error && error.message ? error.message : "Please try again.",
    });
  const download = useMutation({
    mutationFn: (id: string) => getLink({ data: { id } }),
    onSuccess: ({ path }) => openDownload(path),
    onError,
  });
  const read = useMutation({
    mutationFn: (file: StudyFile) => getLink({ data: { id: file.id, view: true } }),
    onSuccess: ({ path }, file) =>
      setReading({ id: file.id, filename: file.filename, url: fileUrl(path) }),
    onError,
  });

  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2">
        {files.map((f) => (
          <li
            key={f.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/60"
          >
            <button
              type="button"
              className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-xl text-left outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-60"
              aria-label={`Open ${f.filename}`}
              disabled={read.isPending && read.variables?.id === f.id}
              onClick={() => read.mutate(f)}
            >
              <span className="flex size-12 items-center justify-center rounded-xl bg-secondary">
                <FileText className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-medium" title={f.filename}>
                  {f.filename}
                </span>
                <span className="block font-mono text-xs text-muted-foreground">
                  {formatSize(f.sizeBytes)} · PDF · tap to read
                </span>
              </span>
            </button>
            <Button
              variant="outline"
              size="icon"
              className="rounded-full"
              aria-label={`Download ${f.filename}`}
              disabled={download.isPending && download.variables === f.id}
              onClick={() => download.mutate(f.id)}
            >
              <Download />
            </Button>
          </li>
        ))}
      </ul>
      <PdfViewer
        file={reading}
        onClose={() => setReading(null)}
        onDownload={() => reading && download.mutate(reading.id)}
      />
    </>
  );
}

function SubjectPage() {
  const subject = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab: Tab = TABS.find((t) => t === search.tab) ?? "papers";

  const { data: files } = useSuspenseQuery(filesQuery(subject.id));
  // Real uploads replace the sample list in their section as soon as there is one.
  const uploadedPapers = files.filter((f) => f.category === "papers");
  const uploadedMaterial = files.filter((f) => f.category === "material");

  const papers = getPapers(subject);
  const materials = getMaterials(subject);
  const questions = getQuestions(subject);
  const trends = getTrends(subject);
  const ranked = [...trends].sort((a, b) => b.score - a.score);

  return (
    <div className="relative">
      <div className="absolute inset-x-0 top-0 h-72 bg-hero" aria-hidden="true" />
      <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Link
          to="/"
          hash="subjects"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          All subjects
        </Link>

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs text-muted-foreground uppercase">
              Year 1 · {subject.cycle} cycle
            </p>
            <h1 className="mt-2 font-display text-5xl font-extrabold sm:text-6xl">
              {subject.name}
            </h1>
            <p className="mt-2 text-muted-foreground">{subject.blurb}</p>
          </div>
          <dl className="flex gap-6 font-mono text-sm">
            <div>
              <dt className="text-muted-foreground">Papers</dt>
              <dd className="text-2xl text-primary">{uploadedPapers.length || papers.length}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Questions</dt>
              <dd className="text-2xl text-primary">{questions.length}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Units</dt>
              <dd className="text-2xl text-primary">{subject.topics.length}</dd>
            </div>
          </dl>
        </div>

        <Tabs
          value={tab}
          onValueChange={(value) =>
            navigate({ to: ".", search: { tab: value }, resetScroll: false })
          }
          className="mt-10"
        >
          <TabsList className="h-auto flex-wrap justify-start rounded-full p-1">
            <TabsTrigger
              value="papers"
              className="rounded-full px-4 py-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              Past papers
            </TabsTrigger>
            <TabsTrigger
              value="material"
              className="rounded-full px-4 py-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              Study material
            </TabsTrigger>
            <TabsTrigger
              value="questions"
              className="rounded-full px-4 py-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              Important questions
            </TabsTrigger>
            <TabsTrigger
              value="trends"
              className="rounded-full px-4 py-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              Trends
            </TabsTrigger>
          </TabsList>

          <TabsContent value="papers" className="mt-6">
            {uploadedPapers.length > 0 ? (
              <UploadedFiles files={uploadedPapers} />
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {papers.map((p) => (
                  <li
                    key={p.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border bg-card p-4"
                  >
                    <span className="flex size-12 items-center justify-center rounded-xl bg-secondary font-mono text-sm">
                      {String(p.year).slice(2)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {p.exam} {p.year}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {p.marks} marks · {p.pages} pages · PDF
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="icon"
                      className="rounded-full"
                      aria-label={`Download ${p.exam} ${p.year}`}
                      onClick={sampleFile}
                    >
                      <Download />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="material" className="mt-6">
            {uploadedMaterial.length > 0 ? (
              <UploadedFiles files={uploadedMaterial} />
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {materials.map((m) => (
                  <li
                    key={m.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border bg-card p-4"
                  >
                    <span className="flex size-12 items-center justify-center rounded-xl bg-violet/20">
                      {m.kind === "Notes" ? (
                        <NotebookText className="size-5" />
                      ) : (
                        <FileText className="size-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{m.title}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {m.kind} · {m.pages} {m.pages === 1 ? "page" : "pages"}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="icon"
                      className="rounded-full"
                      aria-label={`Download ${m.title}`}
                      onClick={sampleFile}
                    >
                      <Download />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="questions" className="mt-6">
            <ol className="space-y-3">
              {questions.map((q, i) => (
                <li
                  key={q.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-2xl border bg-card p-5"
                >
                  <span className="font-mono text-sm text-muted-foreground">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="font-medium">{q.text}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-xs">
                      <span className="rounded-full bg-primary px-2.5 py-1 text-primary-foreground">
                        Asked {q.years.length}×
                      </span>
                      <span className="rounded-full bg-secondary px-2.5 py-1">Unit {q.unit}</span>
                      <span className="rounded-full bg-secondary px-2.5 py-1">{q.marks} marks</span>
                      <span className="text-muted-foreground">{q.years.join(" · ")}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </TabsContent>

          <TabsContent
            value="trends"
            className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
          >
            <div className="rounded-3xl border bg-card p-6">
              <h2 className="font-display text-2xl font-bold">How often each unit was asked</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Brighter squares mean more questions that year.
              </p>
              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-md border-separate border-spacing-1.5 text-sm">
                  <thead>
                    <tr>
                      <th className="text-left font-mono text-xs font-normal text-muted-foreground">
                        Topic
                      </th>
                      {YEARS.map((y) => (
                        <th key={y} className="font-mono text-xs font-normal text-muted-foreground">
                          {y}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {trends.map((t) => (
                      <tr key={t.topic}>
                        <th className="pr-3 text-left font-medium">{t.topic}</th>
                        {t.counts.map((count, i) => (
                          <td
                            key={YEARS[i]}
                            className="h-11 w-14 rounded-lg text-center font-mono text-xs"
                            style={{
                              backgroundColor: `color-mix(in oklab, var(--primary) ${count * 30 + 6}%, var(--secondary))`,
                              color:
                                count >= 2
                                  ? "var(--primary-foreground)"
                                  : "var(--muted-foreground)",
                            }}
                          >
                            {count}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-3xl border bg-card p-6">
              <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
                <Flame className="size-6 text-primary" />
                Likely this year
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Ranked by how often and how recently it came up.
              </p>
              <ol className="mt-6 space-y-5">
                {ranked.map((t, i) => (
                  <li key={t.topic}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate font-medium">
                        <span className="mr-2 font-mono text-xs text-muted-foreground">
                          {i + 1}
                        </span>
                        {t.topic}
                      </span>
                      <span className="shrink-0 font-mono text-sm text-primary">{t.score}%</span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${t.score}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
