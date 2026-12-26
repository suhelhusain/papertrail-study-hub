import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, CalendarDays, Clock, FileText, Flame, Sparkles, TrendingUp, Upload } from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { CYCLES, DATESHEET, EXAM_MONTH, EXAM_SESSION, SUBJECTS, getSubject, getTrends, type CycleId } from "@/lib/data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  validateSearch: z.object({ cycle: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "PaperTrail — past papers, notes and exam trends for our batch" },
      {
        name: "description",
        content:
          "Previous year papers, study material, important questions and AI-spotted exam trends for every first-year subject.",
      },
      { property: "og:title", content: "PaperTrail — past papers, notes and exam trends" },
      {
        property: "og:description",
        content: "Every past paper and every pattern, for the Chemistry and Physics cycles.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const STEPS = [
  { icon: Upload, title: "Papers go in", text: "Past papers and notes are uploaded once, subject by subject." },
  { icon: Sparkles, title: "AI reads them", text: "Every question is sorted by unit, topic and marks." },
  { icon: TrendingUp, title: "Patterns come out", text: "You see what repeats, and what's likely to show up next." },
];

function Home() {
  const search = Route.useSearch();
  const cycle: CycleId = search.cycle === "physics" ? "physics" : "chemistry";
  const subjects = SUBJECTS.filter((s) => s.cycle === cycle);
  const demo = getSubject("physics");
  const hot = demo ? [...getTrends(demo)].sort((a, b) => b.score - a.score).slice(0, 4) : [];

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-hero" aria-hidden="true" />
        <div className="absolute inset-0 bg-grid" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border bg-card/60 px-3 py-1 font-mono text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-primary" />
              Year 1 · 14 subjects · 2 cycles
            </p>
            <h1 className="mt-6 font-display text-5xl leading-[0.95] font-extrabold text-balance sm:text-7xl">
              Every past paper. <span className="text-primary">Every pattern.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              Previous year papers, notes and the questions that keep coming back — sorted by AI so
              you know what to study first.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full shadow-glow">
                <Link to="/" hash="subjects">
                  Pick your subject
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link to="/assistant">
                  <Sparkles />
                  Ask the study assistant
                </Link>
              </Button>
            </div>
          </div>

          {demo && (
            <div className="rounded-3xl border bg-card/70 p-6 backdrop-blur-md">
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                  <Flame className="size-4 text-primary" />
                  TREND RADAR · {demo.name.toUpperCase()}
                </p>
                <span className="rounded-full bg-violet/20 px-2.5 py-0.5 font-mono text-xs">sample</span>
              </div>
              <ul className="mt-6 space-y-5">
                {hot.map((t) => (
                  <li key={t.topic}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate font-medium">{t.topic}</span>
                      <span className="shrink-0 font-mono text-sm text-primary">{t.score}%</span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${t.score}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
              <Link
                to="/subjects/$subjectId"
                params={{ subjectId: demo.id }}
                search={{ tab: "trends" }}
                className="mt-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              >
                See the full trend map
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
          )}
        </div>
      </section>

      <section id="datesheet" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-16 sm:px-6">
        <div className="flex items-center gap-3">
          <CalendarDays className="size-7 shrink-0 text-primary" />
          <h2 className="font-display text-3xl font-bold sm:text-4xl">Exam datesheet</h2>
        </div>
        <p className="mt-2 text-muted-foreground">
          Semester end exams, first semester B.E. · {EXAM_SESSION}
        </p>
        <ol className="mt-8 divide-y rounded-2xl border bg-card">
          {DATESHEET.map((d) => (
            <li
              key={d.day}
              className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-6"
            >
              <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary">
                <span className="font-display text-xl leading-none font-bold">{d.day}</span>
                <span className="mt-1 font-mono text-[11px] uppercase">{EXAM_MONTH}</span>
              </div>
              <ul className="min-w-0 space-y-1">
                {d.papers.map((p) => (
                  <li key={p.title} className="font-medium">
                    {p.subjectId ? (
                      <Link
                        to="/subjects/$subjectId"
                        params={{ subjectId: p.subjectId }}
                        className="underline-offset-4 hover:text-primary hover:underline"
                      >
                        {p.title}
                      </Link>
                    ) : (
                      p.title
                    )}
                    {p.note && (
                      <span className="ml-2 text-sm font-normal text-muted-foreground">({p.note})</span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="col-start-2 flex items-center gap-1.5 font-mono text-xs text-muted-foreground sm:col-start-3">
                <Clock className="size-3.5 shrink-0" />
                {d.weekday} · {d.time}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section id="subjects" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-3xl font-bold sm:text-4xl">Choose your cycle</h2>
            <p className="mt-2 text-muted-foreground">Then open a subject to see papers, notes and trends.</p>
          </div>
          <div className="inline-flex self-start rounded-full border bg-card p-1">
            {CYCLES.map((c) => (
              <Link
                key={c.id}
                to="/"
                search={{ cycle: c.id }}
                hash="subjects"
                resetScroll={false}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-medium transition-colors",
                  c.id === cycle
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {c.name}
              </Link>
            ))}
          </div>
        </div>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {subjects.map((s) => (
            <li key={s.id}>
              <Link
                to="/subjects/$subjectId"
                params={{ subjectId: s.id }}
                className="group flex h-full flex-col rounded-2xl border bg-card p-5 transition-all hover:-translate-y-1 hover:border-primary/60 hover:shadow-glow"
              >
                <div className="flex items-start justify-between">
                  <span
                    className={cn(
                      "flex size-12 items-center justify-center rounded-xl font-mono text-sm font-medium",
                      cycle === "chemistry" ? "bg-chem/15 text-chem" : "bg-phys/15 text-phys",
                    )}
                  >
                    {s.code}
                  </span>
                  <ArrowUpRight className="size-5 text-muted-foreground transition-colors group-hover:text-primary" />
                </div>
                <h3 className="mt-5 font-display text-xl font-bold">{s.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{s.blurb}</p>
                <p className="mt-4 flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                  <FileText className="size-3.5" />
                  10 papers · {s.topics.length} units
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t bg-card/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-display text-3xl font-bold sm:text-4xl">How it works</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="rounded-2xl border bg-card p-6">
                <div className="flex items-center justify-between">
                  <step.icon className="size-6 text-primary" />
                  <span className="font-mono text-sm text-muted-foreground">0{i + 1}</span>
                </div>
                <h3 className="mt-6 font-display text-xl font-bold">{step.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
