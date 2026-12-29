import { describe, expect, it } from "vitest";

import { getSubject, SUBJECTS } from "@/lib/data";
import {
  MAX_FILE_BYTES,
  isPublicStudyFile,
  routeByFolders,
  storagePath,
  uploadProblem,
} from "@/lib/files";
import { passcodeMatches } from "@/lib/files.server";

describe("uploaded files", () => {
  it("keeps papers and material for every supported subject publicly accessible", () => {
    for (const subject of SUBJECTS) {
      for (const category of ["papers", "material"]) {
        expect(isPublicStudyFile({ cycle: subject.cycle, subject_id: subject.id, category })).toBe(
          true,
        );
      }
    }
  });

  it("does not expose files outside the educational catalog", () => {
    expect(getSubject("physics")).toBeUndefined();
    expect(
      isPublicStudyFile({ cycle: "chemistry", subject_id: "maths", category: "private" }),
    ).toBe(false);
    expect(
      isPublicStudyFile({ cycle: "chemistry", subject_id: "unknown", category: "papers" }),
    ).toBe(false);
    expect(isPublicStudyFile({ cycle: "physics", subject_id: "python", category: "papers" })).toBe(
      false,
    );
  });

  it("stores a file under its cycle and subject folders with its original name", () => {
    const maths = getSubject("maths")!;
    expect(storagePath(maths, "papers", "End Sem 2024.pdf")).toBe(
      "chemistry/maths/papers/End Sem 2024.pdf",
    );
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

  it("sends each PDF of a dropped folder to the subject its subfolder is named after", () => {
    expect(routeByFolders(["Sem 1", "Chemistry"], "papers").subject?.id).toBe("chemistry");
    expect(routeByFolders(["Sem 1", "Web Technology"], "papers").subject?.id).toBe("web-tech");
    expect(routeByFolders(["Mathematics", "2024"], "papers").subject?.id).toBe("maths");
    expect(routeByFolders(["Sem 1", "Python"], "papers").subject).toBeUndefined();
    expect(routeByFolders(["Maths PYQ"], "material")).toMatchObject({
      subject: { id: "maths" },
      category: "papers",
    });
    // A cycle folder must not swallow the subjects inside it.
    expect(routeByFolders(["Chemistry", "Web Tech", "Notes"], "papers")).toMatchObject({
      subject: { id: "web-tech" },
      category: "material",
    });
    expect(routeByFolders(["Chemistry cycle", "Holiday photos"], "papers").subject).toBeUndefined();
    expect(routeByFolders([], "papers").subject).toBeUndefined();
  });
});
