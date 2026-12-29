import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUp, BookOpen, LoaderCircle, Sparkles, UserRound } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SUBJECTS } from "@/lib/data";
import { askStudyAssistant } from "@/lib/assistant.functions";

export const Route = createFileRoute("/assistant")({
  head: () => ({
    meta: [
      { title: "Study assistant — ask about any subject | PaperTrail" },
      {
        name: "description",
        content:
          "Ask the PaperTrail study assistant what to revise, what repeats and how questions are usually asked.",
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

type Citation = { filename: string; page: number };
type Message = {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  note?: string;
};

function Assistant() {
  const [text, setText] = useState("");
  const [subjectId, setSubjectId] = useState(SUBJECTS[0]?.id ?? "chemistry");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const ask = useServerFn(askStudyAssistant);
  const subject = SUBJECTS.find((item) => item.id === subjectId) ?? SUBJECTS[0]!;
  const suggestions = [
    `Explain ${subject.topics[0]} in simple steps`,
    `Give me a simple example of ${subject.topics[0]}`,
    `What do the uploaded PDFs say about ${subject.topics[1] ?? subject.topics[0]}?`,
  ];

  async function sendQuestion(question = text) {
    const trimmed = question.trim();
    if (!trimmed || loading) return;
    setMessages((current) => [...current, { role: "user", content: trimmed }]);
    setText("");
    setError("");
    setLoading(true);
    try {
      const result = await ask({ data: { subjectId, question: trimmed } });
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: result.answer,
          citations: result.citations,
          ...(result.citations.length === 0
            ? {
                note: "No PDF page was cited for this answer. Treat it as general study guidance and check your course material.",
              }
            : {}),
        },
      ]);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The assistant could not answer just now. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative">
      <div className="absolute inset-x-0 top-0 h-72 bg-hero" aria-hidden="true" />
      <div className="relative mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <p className="inline-flex items-center gap-2 rounded-full border bg-card/60 px-3 py-1 font-mono text-xs text-muted-foreground">
          <Sparkles className="size-3.5 text-primary" />
          AI study help · no saved chat history
        </p>
        <h1 className="mt-4 font-display text-5xl font-extrabold">Study assistant</h1>
        <p className="mt-2 text-muted-foreground">
          Ask about a topic or your uploaded papers. Answers won’t predict what will appear on an
          exam.
        </p>

        <div className="mt-6 max-w-sm space-y-2">
          <label htmlFor="assistant-subject" className="text-sm font-medium">
            Subject
          </label>
          <Select
            value={subjectId}
            onValueChange={(value) => {
              setSubjectId(value);
              setMessages([]);
              setError("");
            }}
          >
            <SelectTrigger id="assistant-subject" className="h-11 rounded-xl bg-card">
              <SelectValue placeholder="Choose a subject" />
            </SelectTrigger>
            <SelectContent>
              {SUBJECTS.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div
          className="mt-6 min-h-72 space-y-4 rounded-3xl border bg-card p-5 sm:p-6"
          role="log"
          aria-live="polite"
          aria-label="Study assistant conversation"
        >
          {messages.length === 0 ? (
            <div className="flex min-h-60 flex-col items-center justify-center text-center">
              <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                <BookOpen className="size-6" />
              </span>
              <p className="mt-4 font-semibold">What are you studying today?</p>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Ask anything about {subject.name}. I’ll explain it clearly and use your uploaded PDFs
                when they add useful course details.
              </p>
            </div>
          ) : (
            messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={
                  message.role === "user" ? "flex justify-end gap-2" : "flex items-start gap-2"
                }
              >
                {message.role === "assistant" && (
                  <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <Sparkles className="size-4" />
                  </span>
                )}
                <div
                  className={
                    message.role === "user"
                      ? "max-w-[88%] rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground"
                      : "max-w-[90%] rounded-2xl rounded-bl-sm bg-secondary px-4 py-3"
                  }
                >
                  {message.role === "user" && (
                    <UserRound className="mb-1 size-4 opacity-70" aria-hidden="true" />
                  )}
                  <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
                  {message.citations && message.citations.length > 0 && (
                    <p className="mt-3 border-t border-border/70 pt-2 text-xs text-muted-foreground">
                      Sources:{" "}
                      {message.citations
                        .map((citation) => `${citation.filename} · p. ${citation.page}`)
                        .join("; ")}
                    </p>
                  )}
                  {message.note && (
                    <p className="mt-2 text-xs text-muted-foreground">{message.note}</p>
                  )}
                </div>
              </div>
            ))
          )}
          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <LoaderCircle className="size-4 animate-spin text-primary" /> Thinking through your
              question…
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              disabled={loading}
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
            void sendQuestion();
          }}
        >
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ask about a subject or topic…"
            aria-label="Your question"
            maxLength={2000}
            rows={1}
            className="min-h-12 resize-y rounded-2xl px-5 py-3"
            disabled={loading}
          />
          <Button
            type="submit"
            size="icon"
            className="size-12 shrink-0 rounded-full"
            aria-label="Send question"
            disabled={loading || !text.trim()}
          >
            {loading ? <LoaderCircle className="animate-spin" /> : <ArrowUp />}
          </Button>
        </form>
        {error && (
          <p className="mt-2 text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Questions and matching PDF excerpts are sent to Google Gemini to answer. On Gemini’s free
          tier, Google may use prompts and responses to improve its products. Chat history is not
          saved by PaperTrail.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Topic trend values elsewhere on this site are prototype samples, not verified exam
          statistics.
        </p>
      </div>
    </div>
  );
}
