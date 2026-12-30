import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Calculator, Check, CircleHelp, GraduationCap, Info, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/grade-predictor")({
  head: () => ({
    meta: [
      { title: "CIE–SEE Grade Predictor | PaperTrail" },
      {
        name: "description",
        content: "Estimate the SEE marks you need for your target grade using your CIE score.",
      },
    ],
  }),
  component: GradePredictorPage,
});

const GRADES = [
  { grade: "S", min: 90, max: 100, points: 10 },
  { grade: "A", min: 75, max: 89, points: 9 },
  { grade: "B", min: 66, max: 74, points: 8 },
  { grade: "C", min: 56, max: 65, points: 7 },
  { grade: "D", min: 50, max: 55, points: 5 },
  { grade: "E", min: 45, max: 49, points: 4 },
  { grade: "F", min: 0, max: 44, points: 0 },
] as const;

const MIN_SEE_PASS = 40;
const SEE_WEIGHT = 0.6;

function gradeFor(total: number) {
  return GRADES.find((item) => total >= item.min) ?? GRADES[GRADES.length - 1];
}

function GradePredictorPage() {
  const [cieInput, setCieInput] = useState("");
  const [targetGrade, setTargetGrade] = useState("A");
  const cie = cieInput === "" ? null : Number(cieInput);

  const result = useMemo(() => {
    if (cie === null || !Number.isFinite(cie) || cie < 0 || cie > 40) return null;

    const targetIndex = GRADES.findIndex((item) => item.grade === targetGrade);
    const passTotal = cie + MIN_SEE_PASS * SEE_WEIGHT;
    const passGrade = gradeFor(passTotal);

    if (GRADES.findIndex((item) => item.grade === passGrade.grade) < targetIndex) {
      return { kind: "better" as const, see: MIN_SEE_PASS, total: passTotal, grade: passGrade.grade };
    }

    for (let see = MIN_SEE_PASS; see <= 100; see += 1) {
      const total = cie + see * SEE_WEIGHT;
      const achieved = gradeFor(total);
      if (GRADES.findIndex((item) => item.grade === achieved.grade) <= targetIndex) {
        return { kind: "reachable" as const, see, total, grade: achieved.grade };
      }
    }

    return { kind: "impossible" as const };
  }, [cie, targetGrade]);

  const invalid = cieInput !== "" && (!Number.isFinite(cie) || cie! < 0 || cie! > 40);

  return (
    <div className="relative isolate min-h-[calc(100vh-8rem)] overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-hero" aria-hidden="true" />
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          Back to PaperTrail
        </Link>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(18rem,0.95fr)] lg:items-start">
          <section>
            <p className="inline-flex items-center gap-2 rounded-full border bg-card/70 px-3 py-1 font-mono text-xs text-muted-foreground">
              <Calculator className="size-3.5 text-primary" />
              MARKS PLANNER
            </p>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-tight text-balance sm:text-5xl">
              Plan your <span className="text-primary">SEE target.</span>
            </h1>
            <p className="mt-4 max-w-xl text-muted-foreground">
              Enter your CIE marks and choose a grade. We’ll estimate the minimum SEE score you need,
              using the grading chart shared for your college.
            </p>

            <div className="mt-8 rounded-3xl border bg-card/80 p-5 shadow-xl shadow-black/10 backdrop-blur sm:p-7">
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="cie-marks" className="text-sm font-semibold">Your CIE marks</label>
                  <div className="relative mt-2">
                    <input
                      id="cie-marks"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max="40"
                      step="0.1"
                      value={cieInput}
                      onChange={(event) => setCieInput(event.target.value)}
                      placeholder="e.g. 34"
                      aria-describedby="cie-help cie-error"
                      aria-invalid={invalid}
                      className="h-12 w-full rounded-xl border bg-background px-4 pr-14 text-lg font-semibold outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 aria-[invalid=true]:border-destructive"
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center font-mono text-sm text-muted-foreground">/ 40</span>
                  </div>
                  <p id="cie-help" className="mt-2 text-xs text-muted-foreground">CIE is already scaled to 40 marks.</p>
                  {invalid && <p id="cie-error" className="mt-2 text-sm text-destructive">Enter a score from 0 to 40.</p>}
                </div>

                <div>
                  <label htmlFor="target-grade" className="text-sm font-semibold">Target grade</label>
                  <select
                    id="target-grade"
                    value={targetGrade}
                    onChange={(event) => setTargetGrade(event.target.value)}
                    className="mt-2 h-12 w-full rounded-xl border bg-background px-4 text-base font-semibold outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                  >
                    {GRADES.map((item) => (
                      <option key={item.grade} value={item.grade}>
                        {item.grade} grade · {item.min}{item.grade === "F" ? " and below" : `–${item.max}`} total
                      </option>
                    ))}
                  </select>
                  <p className="mt-2 text-xs text-muted-foreground">S is the highest grade; F is below 45 total.</p>
                </div>
              </div>

              <div className="mt-7 border-t pt-6" aria-live="polite" aria-atomic="true">
                {cie === null ? (
                  <div className="flex items-start gap-3 rounded-2xl bg-secondary/70 p-4 text-sm text-muted-foreground">
                    <CircleHelp className="mt-0.5 size-5 shrink-0 text-primary" />
                    Add your CIE marks to see the SEE score needed for your target.
                  </div>
                ) : invalid ? null : result?.kind === "impossible" ? (
                  <div className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-4">
                    <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
                    <div>
                      <p className="font-semibold">That target isn’t reachable</p>
                      <p className="mt-1 text-sm text-muted-foreground">Even 100 SEE marks would not reach {targetGrade} grade with this CIE score.</p>
                    </div>
                  </div>
                ) : result?.kind === "better" ? (
                  <div className="rounded-2xl border border-primary/30 bg-primary/10 p-5">
                    <p className="flex items-center gap-2 font-semibold text-primary"><Check className="size-5" /> You’re on track for a better grade</p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      With at least {MIN_SEE_PASS} SEE marks, your estimated grade is {result.grade}, already above your {targetGrade} target.
                    </p>
                    <p className="mt-4 font-mono text-sm">SEE pass score: <strong className="text-foreground">{MIN_SEE_PASS}/100</strong></p>
                  </div>
                ) : result ? (
                  <div className="rounded-2xl border border-primary/30 bg-primary/10 p-5">
                    <p className="font-mono text-xs font-medium tracking-wide text-primary">YOUR ESTIMATE</p>
                    <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-1">
                      <p className="font-display text-5xl font-extrabold tabular-nums">{result.see}</p>
                      <p className="pb-1 text-sm text-muted-foreground">SEE marks out of 100</p>
                      <span className="mb-1 ml-auto rounded-full border border-primary/20 bg-background/60 px-3 py-1 font-mono text-sm">Grade {result.grade}</span>
                    </div>
                    <p className="mt-4 text-sm text-muted-foreground">
                      Your estimated total is <strong className="text-foreground">{result.total.toFixed(1)} / 100</strong> after scaling SEE to 60%.
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          </section>

          <aside className="space-y-4">
            <div className="rounded-3xl border bg-card p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><GraduationCap className="size-5" /></span>
                <div>
                  <h2 className="font-display text-xl font-bold">How the estimate works</h2>
                  <p className="text-xs text-muted-foreground">Based on the shared grading chart</p>
                </div>
              </div>
              <div className="mt-5 rounded-xl bg-secondary/70 p-4 font-mono text-sm">
                <p>total = CIE + (SEE × 0.6)</p>
                <p className="mt-2 text-muted-foreground">SEE pass mark = {MIN_SEE_PASS}</p>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                CIE is entered out of 40. SEE is out of 100 and contributes 60 marks to the final total. The estimate uses whole SEE marks and includes the 40 mark SEE pass requirement.
              </p>
              <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 size-4 shrink-0 text-primary" />
                This is an estimate from the provided chart. Confirm the current rules with your college.
              </p>
            </div>

            <div className="rounded-3xl border bg-card p-5 sm:p-6">
              <h2 className="font-display text-xl font-bold">Grade bands</h2>
              <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
                {GRADES.map((item) => (
                  <li key={item.grade} className="flex items-center justify-between rounded-xl bg-secondary/60 px-3 py-2 text-sm">
                    <span className="font-semibold">{item.grade}</span>
                    <span className="font-mono text-xs text-muted-foreground">{item.grade === "F" ? "< 45" : `${item.min}–${item.max}`}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-muted-foreground">Grade points shown in the chart: S 10 · A 9 · B 8 · C 7 · D 5 · E 4 · F 0.</p>
            </div>
          </aside>
        </div>

        <div className="mt-8 text-center">
          <Button asChild variant="ghost" className="rounded-full text-muted-foreground">
            <Link to="/">Explore papers and notes</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
