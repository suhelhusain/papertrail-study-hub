import { Link } from "@tanstack/react-router";
import { Calculator, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SITE_NAME } from "@/lib/data";

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" className="size-8 shrink-0" aria-hidden="true">
        <rect width="64" height="64" rx="16" className="fill-secondary" />
        <path
          d="M14 44 L26 30 L35 37 L50 18"
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-primary"
        />
        <circle cx="50" cy="18" r="5" className="fill-primary" />
      </svg>
      <span className="font-display text-xl font-bold">{SITE_NAME}</span>
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" aria-label={`${SITE_NAME} home`}>
          <Logo />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/" hash="datesheet">
              Datesheet
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link to="/" hash="subjects">
              Subjects
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="rounded-full">
            <Link to="/grade-predictor">
              <Calculator />
              <span className="hidden sm:inline">Grade tool</span>
              <span className="sm:hidden">Grades</span>
            </Link>
          </Button>
          <Button asChild size="sm" className="rounded-full">
            <Link to="/assistant">
              <Sparkles />
              Ask AI
            </Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Logo />
        <p>
          Prototype with sample content — made by classmates, for classmates.{" "}
          <Link to="/upload" className="underline underline-offset-4 hover:text-foreground">
            Upload files
          </Link>
        </p>
      </div>
    </footer>
  );
}
