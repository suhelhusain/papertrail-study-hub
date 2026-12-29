import { useEffect, useRef, useState } from "react";
import { Download, Loader2, X, ZoomIn, ZoomOut } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

const ZOOMS = [1, 1.5, 2, 3] as const;

type Props = {
  /** The file being read, or null when the reader is closed. */
  file: { filename: string; url: string } | null;
  onClose: () => void;
  onDownload: () => void;
};

/** Full-screen reader that draws every page itself, so it works the same on phones and laptops. */
export function PdfViewer({ file, onClose, onDownload }: Props) {
  const [zoomIndex, setZoomIndex] = useState(0);
  const zoom = ZOOMS[zoomIndex] ?? 1;

  return (
    <Dialog
      open={file !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
          setZoomIndex(0);
        }
      }}
    >
      <DialogContent className="top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 sm:rounded-none [&>button:last-child]:hidden">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-3 py-2 sm:px-5">
          <DialogTitle className="truncate text-base leading-normal font-medium">
            {file?.filename}
          </DialogTitle>
          <DialogDescription className="sr-only">PDF reader</DialogDescription>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Zoom out"
              disabled={zoomIndex === 0}
              onClick={() => setZoomIndex((i) => Math.max(0, i - 1))}
            >
              <ZoomOut />
            </Button>
            <span className="hidden w-12 text-center font-mono text-xs text-muted-foreground sm:block">
              {Math.round(zoom * 100)}%
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Zoom in"
              disabled={zoomIndex === ZOOMS.length - 1}
              onClick={() => setZoomIndex((i) => Math.min(ZOOMS.length - 1, i + 1))}
            >
              <ZoomIn />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Download this file"
              onClick={onDownload}
            >
              <Download />
            </Button>
            <DialogClose asChild>
              <Button variant="ghost" size="icon" aria-label="Close reader">
                <X />
              </Button>
            </DialogClose>
          </div>
        </div>
        {file && <Pages key={file.url} url={file.url} zoom={zoom} onDownload={onDownload} />}
      </DialogContent>
    </Dialog>
  );
}

function Pages({ url, zoom, onDownload }: { url: string; zoom: number; onDownload: () => void }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [ratio, setRatio] = useState(1.414);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let stop: (() => void) | undefined;
    (async () => {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const task = pdfjs.getDocument({ url });
      stop = () => void task.destroy();
      if (cancelled) return stop();
      const loaded = await task.promise;
      const first = await loaded.getPage(1);
      if (cancelled) return;
      const size = first.getViewport({ scale: 1 });
      setRatio(size.height / size.width);
      setDoc(loaded);
    })().catch((error: unknown) => {
      if (cancelled) return;
      console.error("PDF failed to open", error);
      setFailed(true);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [url]);

  if (failed) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-muted-foreground">
          This file couldn't be shown here. You can still download it.
        </p>
        <Button className="rounded-full" onClick={onDownload}>
          <Download />
          Download
        </Button>
      </div>
    );
  }

  if (!doc) {
    return (
      <div
        className="flex flex-1 items-center justify-center gap-2 text-muted-foreground"
        role="status"
      >
        <Loader2 className="size-5 animate-spin" />
        Opening…
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto bg-secondary/40" data-testid="pdf-pages">
      <div
        className="mx-auto max-w-4xl space-y-3 p-2 sm:p-4"
        style={{ width: `${zoom * 100}%`, maxWidth: `${56 * zoom}rem` }}
      >
        {Array.from({ length: doc.numPages }, (_, i) => (
          <Page key={i + 1} doc={doc} number={i + 1} ratio={ratio} zoom={zoom} />
        ))}
      </div>
    </div>
  );
}

function Page({
  doc,
  number,
  ratio,
  zoom,
}: {
  doc: PDFDocumentProxy;
  number: number;
  ratio: number;
  zoom: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [ownRatio, setOwnRatio] = useState<number | null>(null);

  // Only pages close to the screen are drawn, so long notes stay light on phones.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setNear(entry?.isIntersecting ?? false),
      {
        rootMargin: "1200px 0px",
      },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    (async () => {
      const page = await doc.getPage(number);
      const el = box.current;
      const target = canvas.current;
      if (cancelled || !el || !target) return;
      const base = page.getViewport({ scale: 1 });
      setOwnRatio(base.height / base.width);
      const sharpness = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: (el.clientWidth / base.width) * sharpness });
      target.width = Math.floor(viewport.width);
      target.height = Math.floor(viewport.height);
      const task = page.render({ canvas: target, viewport });
      stop = () => task.cancel();
      await task.promise;
    })().catch((error: unknown) => {
      if (!cancelled) console.error(`PDF page ${number} failed to draw`, error);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [doc, number, near, zoom]);

  return (
    <div
      ref={box}
      className="overflow-hidden rounded-md bg-white shadow-sm"
      style={{ aspectRatio: `1 / ${ownRatio ?? ratio}` }}
      aria-label={`Page ${number} of ${doc.numPages}`}
      role="img"
    >
      {near && <canvas ref={canvas} className="block size-full" />}
    </div>
  );
}
