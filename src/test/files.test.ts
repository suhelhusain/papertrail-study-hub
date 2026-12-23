import { describe, expect, it } from "vitest";

import { getSubject } from "@/lib/data";
import { MAX_FILE_BYTES, storagePath, uploadProblem } from "@/lib/files";
import { passcodeMatches } from "@/lib/files.server";

describe("uploaded files", () => {
  it("stores a file under its cycle and subject folders with its original name", () => {
    const python = getSubject("python")!;
    expect(storagePath(python, "papers", "End Sem 2024.pdf")).toBe("physics/python/papers/End Sem 2024.pdf");
    expect(storagePath(getSubject("maths")!, "material", "Unit-1 notes.pdf")).toBe(
      "chemistry/maths/material/Unit-1 notes.pdf",
    );
  });

  it("accepts only PDFs up to 50 MB", () => {
    expect(uploadProblem({ name: "paper.PDF", size: 1000 })).toBeNull();
    expect(uploadProblem({ name: "paper.docx", size: 1000 })).toMatch(/PDF/);
    expect(uploadProblem({ name: "paper.pdf", size: MAX_FILE_BYTES + 1 })).toMatch(/50 MB/);
  });

  it("lets only the exact admin passcode upload, and nobody when no passcode is set", async () => {
    expect(await passcodeMatches("open-sesame", "open-sesame")).toBe(true);
    expect(await passcodeMatches("open-sesam", "open-sesame")).toBe(false);
    expect(await passcodeMatches("anything", undefined)).toBe(false);
    expect(await passcodeMatches("", "")).toBe(false);
  });
});
