import { createFileRoute } from "@tanstack/react-router";
import { ArrowUp, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/assistant")({
  head: () => ({
    meta: [
      { title: "Study assistant — ask about any subject | PaperTrail" },
      {
        name: "description",
        content: "Ask the PaperTrail study assistant what to revise, what repeats and how questions are usually asked.",
      },
      { property: "og:title", content: "Study assistant | PaperTrail" },
      {
        property: "og:description",
        content: "Ask what to revise, what repeats and how questions are usually asked.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Assistant,
});

const SUGGESTIONS = [
  "What should I revise first for Physics?",
  "Which Python topics repeat every year?",
  "Give me 5 likely questions on Laplace transforms",
];

function Assistant() {
  const [text, setText] = useState("");

  function notYet() {
    toast("The assistant isn't switched on yet", {
      description: "This page shows how it will look. Answers come once real papers are added.",
    });
  }

  return (
    <div className="relative">
      <div className="absolute inset-x-0 top-0 h-72 bg-hero" aria-hidden="true" />
      <div className="relative mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <p className="inline-flex items-center gap-2 rounded-full border bg-card/60 px-3 py-1 font-mono text-xs text-muted-foreground">
          <Sparkles className="size-3.5 text-primary" />
          Preview
        </p>
        <h1 className="mt-4 font-display text-5xl font-extrabold">Study assistant</h1>
        <p className="mt-2 text-muted-foreground">Ask anything about your subjects, papers and patterns.</p>

        <div className="mt-8 space-y-4 rounded-3xl border bg-card p-5 sm:p-6">
          <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground">
            What should I revise first for Physics?
          </p>
          <div className="max-w-[90%] rounded-2xl rounded-bl-sm bg-secondary px-4 py-3">
            <p>Start with these — they came up most in the last three years:</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>Lasers and optical fibres</li>
              <li>Quantum mechanics</li>
              <li>Interference and diffraction</li>
            </ol>
            <p className="mt-2 text-sm text-muted-foreground">Sample answer for the prototype.</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setText(s)}
              className="rounded-full border bg-card px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground"
            >
              {s}
            </button>
          ))}
        </div>

        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            notYet();
          }}
        >
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ask about a subject or topic…"
            aria-label="Your question"
            className="h-12 rounded-full px-5"
          />
          <Button type="submit" size="icon" className="size-12 shrink-0 rounded-full" aria-label="Send question">
            <ArrowUp />
          </Button>
        </form>
      </div>
    </div>
  );
}
