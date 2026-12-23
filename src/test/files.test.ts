import { describe, expect, it } from "vitest";

import { getSubject } from "@/lib/data";
import { MAX_FILE_BYTES, storagePath, uploadProblem } from "@/lib/files";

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
});
