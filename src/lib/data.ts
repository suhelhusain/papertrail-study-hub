// Sample content for the prototype. Real papers, notes and AI results replace this later.

export type CycleId = "chemistry" | "physics";

export type Subject = {
  id: string;
  name: string;
  code: string;
  cycle: CycleId;
  blurb: string;
  topics: string[];
};

export const SITE_NAME = "PaperTrail";

export const CYCLES: { id: CycleId; name: string; tagline: string }[] = [
  { id: "chemistry", name: "Chemistry cycle", tagline: "7 subjects" },
  { id: "physics", name: "Physics cycle", tagline: "7 subjects" },
];

export const SUBJECTS: Subject[] = [
  { id: "maths", name: "Maths", code: "MA", cycle: "chemistry", blurb: "Calculus, matrices and series.", topics: ["Differential calculus", "Matrices and eigenvalues", "Partial differentiation", "Infinite series", "Multiple integrals"] },
  { id: "chemistry", name: "Chemistry", code: "CH", cycle: "chemistry", blurb: "Electrochemistry to polymers.", topics: ["Electrochemistry", "Corrosion and its control", "Polymers", "Water treatment", "Spectroscopy"] },
  { id: "electronics", name: "Electronics", code: "EC", cycle: "chemistry", blurb: "Diodes, transistors and logic.", topics: ["PN junction diode", "Rectifiers and filters", "BJT biasing", "Operational amplifiers", "Logic gates and Boolean algebra"] },
  { id: "mechanics", name: "Mechanics", code: "ME", cycle: "chemistry", blurb: "Forces, friction and motion.", topics: ["Force systems and resultants", "Equilibrium of rigid bodies", "Friction", "Centroid and moment of inertia", "Kinematics of particles"] },
  { id: "cyber-security", name: "Cyber Security", code: "CS", cycle: "chemistry", blurb: "Threats, crypto and cyber law.", topics: ["Types of cyber attacks", "Cryptography basics", "Network security", "Malware and phishing", "Cyber laws and ethics"] },
  { id: "web-tech", name: "Web Tech", code: "WT", cycle: "chemistry", blurb: "HTML, CSS and JavaScript.", topics: ["HTML structure and forms", "CSS selectors and layout", "JavaScript fundamentals", "DOM and events", "Client and server basics"] },
  { id: "english", name: "English", code: "EN", cycle: "chemistry", blurb: "Grammar, writing and speaking.", topics: ["Grammar and usage", "Reading comprehension", "Report and letter writing", "Vocabulary building", "Presentation skills"] },
  { id: "physics", name: "Physics", code: "PH", cycle: "physics", blurb: "Optics, quantum and lasers.", topics: ["Interference and diffraction", "Quantum mechanics", "Lasers and optical fibres", "Semiconductor physics", "Electromagnetic theory"] },
  { id: "mechanical", name: "Mechanical", code: "MC", cycle: "physics", blurb: "Thermodynamics and machines.", topics: ["Laws of thermodynamics", "IC engines", "Power transmission", "Manufacturing processes", "Refrigeration and air conditioning"] },
  { id: "maths-2", name: "Mathematics-2", code: "M2", cycle: "physics", blurb: "ODEs, Laplace and vectors.", topics: ["Ordinary differential equations", "Laplace transforms", "Vector calculus", "Fourier series", "Complex numbers"] },
  { id: "iot", name: "IoT", code: "IO", cycle: "physics", blurb: "Sensors, boards and protocols.", topics: ["IoT architecture", "Sensors and actuators", "Arduino and Raspberry Pi", "Communication protocols", "IoT applications"] },
  { id: "electrical", name: "Electrical", code: "EE", cycle: "physics", blurb: "Circuits, AC and machines.", topics: ["DC circuit analysis", "AC fundamentals", "Three-phase systems", "Transformers", "DC and AC machines"] },
  { id: "python", name: "Python", code: "PY", cycle: "physics", blurb: "From variables to files.", topics: ["Data types and operators", "Control flow and loops", "Functions and modules", "Lists, tuples and dictionaries", "File handling and exceptions"] },
  { id: "c-programming", name: "C Programming", code: "C", cycle: "physics", blurb: "Pointers, arrays and structs.", topics: ["Operators and expressions", "Loops and decision making", "Arrays and strings", "Pointers", "Structures and file handling"] },
];

export const YEARS = [2021, 2022, 2023, 2024, 2025] as const;

export function getSubject(id: string): Subject | undefined {
  return SUBJECTS.find((s) => s.id === id);
}

function hash(text: string): number {
  let h = 7;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 100003;
  return h;
}

export type TopicTrend = {
  topic: string;
  unit: number;
  /** Times asked in each year of YEARS, 0 to 3. */
  counts: number[];
  total: number;
  /** 0 to 100, weighted towards recent years. */
  score: number;
};

export function getTrends(subject: Subject): TopicTrend[] {
  return subject.topics.map((topic, index) => {
    const counts = YEARS.map((year) => hash(`${subject.id}:${topic}:${year}`) % 4);
    const total = counts.reduce((a, b) => a + b, 0);
    const weighted = counts.reduce((sum, count, i) => sum + count * (i + 1), 0);
    return { topic, unit: index + 1, counts, total, score: Math.round((weighted / 45) * 100) };
  });
}

export type Paper = { id: string; year: number; exam: "Mid Sem" | "End Sem"; marks: number; pages: number };

export function getPapers(subject: Subject): Paper[] {
  return [...YEARS].reverse().flatMap((year) =>
    (["End Sem", "Mid Sem"] as const).map((exam) => ({
      id: `${subject.id}-${year}-${exam}`,
      year,
      exam,
      marks: exam === "End Sem" ? 100 : 30,
      pages: exam === "End Sem" ? 4 : 2,
    })),
  );
}

export type Material = { id: string; title: string; kind: "Notes" | "Formula sheet" | "Syllabus"; pages: number };

export function getMaterials(subject: Subject): Material[] {
  return [
    { id: `${subject.id}-syllabus`, title: `${subject.name} syllabus`, kind: "Syllabus", pages: 2 },
    ...subject.topics.map((topic, i) => ({
      id: `${subject.id}-notes-${i}`,
      title: `Unit ${i + 1} — ${topic}`,
      kind: "Notes" as const,
      pages: 12 + (hash(topic) % 20),
    })),
    { id: `${subject.id}-formulas`, title: "One-page revision sheet", kind: "Formula sheet", pages: 1 },
  ];
}

export type ImportantQuestion = { id: string; text: string; topic: string; unit: number; marks: number; years: number[] };

const QUESTION_SHAPES = [
  (t: string) => `Explain ${t.toLowerCase()} with a neat diagram or worked example.`,
  (t: string) => `Write short notes on ${t.toLowerCase()} and list two applications.`,
];

export function getQuestions(subject: Subject): ImportantQuestion[] {
  return getTrends(subject)
    .flatMap((trend) =>
      QUESTION_SHAPES.map((shape, i) => ({
        id: `${subject.id}-${trend.unit}-${i}`,
        text: shape(trend.topic),
        topic: trend.topic,
        unit: trend.unit,
        marks: i === 0 ? 10 : 5,
        years: YEARS.filter((_, y) => (trend.counts[y] ?? 0) > i),
      })),
    )
    .filter((q) => q.years.length > 0)
    .sort((a, b) => b.years.length - a.years.length);
}

// Semester end exam datesheet (B.E. first semester, Dec 2026 / Jan 2027), from the university's time table.
export type ExamDay = {
  day: number;
  weekday: string;
  time: string;
  papers: { title: string; subjectId?: string; note?: string }[];
};

export const EXAM_SESSION = "Dec 2026 / Jan 2027";
export const EXAM_MONTH = "Jan";

const LONG = "9:30 AM – 12:30 PM";
const SHORT = "9:30 AM – 11:30 AM";

export const DATESHEET: ExamDay[] = [
  { day: 4, weekday: "Mon", time: LONG, papers: [{ title: "Engineering Mathematics - I", subjectId: "maths" }] },
  {
    day: 7,
    weekday: "Thu",
    time: LONG,
    papers: [
      { title: "Engineering Physics", subjectId: "physics" },
      { title: "Biology for Engineers", note: "time to be announced" },
    ],
  },
  { day: 8, weekday: "Fri", time: LONG, papers: [{ title: "Engineering Chemistry", subjectId: "chemistry" }] },
  { day: 9, weekday: "Sat", time: LONG, papers: [{ title: "Elements of Electrical Engineering", subjectId: "electrical" }] },
  { day: 11, weekday: "Mon", time: LONG, papers: [{ title: "Engineering Mechanics", subjectId: "mechanics" }] },
  {
    day: 12,
    weekday: "Tue",
    time: LONG,
    papers: [
      { title: "Elements of Mechanical Engineering", subjectId: "mechanical" },
      { title: "Mechatronics and Robotics" },
    ],
  },
  { day: 13, weekday: "Wed", time: LONG, papers: [{ title: "Elements of Electronics Engineering", subjectId: "electronics" }] },
  {
    day: 14,
    weekday: "Thu",
    time: LONG,
    papers: [
      { title: "C Programming", subjectId: "c-programming" },
      { title: "Python Programming", subjectId: "python" },
      { title: "Introduction to Programming" },
    ],
  },
  {
    day: 16,
    weekday: "Sat",
    time: SHORT,
    papers: [
      { title: "Introduction to Cyber Security", subjectId: "cyber-security" },
      { title: "Web Technology", subjectId: "web-tech" },
      { title: "Environmental Studies" },
    ],
  },
  { day: 18, weekday: "Mon", time: SHORT, papers: [{ title: "Innovation & Design Thinking" }] },
  {
    day: 19,
    weekday: "Tue",
    time: SHORT,
    papers: [{ title: "Communication English / Functional English", subjectId: "english" }],
  },
];
