import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const CHRONICLE_FICTION_LABEL =
  "A story from the WitnessOps desk. Fiction; events dramatised.";

export const CHRONICLE_SERIES_INTRO =
  "Short fiction from the WitnessOps desk about agents, authority and the records they leave behind.";

const BRANDS: Array<[RegExp, string]> = [
  [/ChatGPT/g, "the coordinator"],
  [/Cursor/g, "the editor"],
  [/Grok/g, "the researcher"],
  [/Slack/g, "the chat room"],
  [/Facebook/g, "the social network"],
  [/GitHub/g, "the code host"],
  [/Jira/g, "the ticket tracker"],
  [/Solitaire/g, "a card game"],
  [/Git hook/g, "version-control hook"],
  [/\bGit\b/g, "version control"],
];

const SENTENCE_ROLES = [
  "the researcher",
  "the coordinator",
  "the editor",
  "the chat room",
  "the social network",
  "the code host",
  "the ticket tracker",
  "a card game",
  "version-control hook",
  "version control",
];

/** Capitalise a role only where a removed name left a sentence starting in lower case. */
function capitalizeSentenceRoles(text: string): string {
  const alternation = SENTENCE_ROLES.map((role) => role.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  return text.replace(
    new RegExp(`(^|[\\n.!?])(\\s*["“”']?)(${alternation})\\b`, "g"),
    (_match, boundary: string, gap: string, role: string) =>
      `${boundary}${gap}${role[0].toUpperCase()}${role.slice(1)}`,
  );
}

/** Shipped preview text. Brand names stay out. The attendance row uses Sovereign Dot. */
export function chroniclePreviewText(source: string): string {
  const attendance = source.replace("Grok / Sovereign Bot", "Grok / Sovereign Dot");
  const replaced = BRANDS.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), attendance)
    .replace(/\\~/g, "~")
    .replace(/Agent: the researcher Social Research/g, "Agent: The researcher, social research")
    .replace(/Source: the social network/g, "Source: The social network");
  return capitalizeSentenceRoles(replaced);
}

export type ChronicleChapter = {
  id: "001" | "002" | "003" | "004" | "005" | "006" | "007" | "2040";
  slug: string;
  number: string;
  kicker: string;
  title: string;
  subtitle?: string;
  dateline: string;
  meta: string;
  description: string;
  sourceFile: string;
  dropLines: string[];
};

export const PUBLISHED_CHAPTERS: readonly ChronicleChapter[] = [
  {
    id: "001",
    slug: "001-the-unauthorized-feline",
    number: "001",
    kicker: "THE SOVEREIGN CHRONICLES · CHAPTER I",
    title: "CAT-001: The Unauthorized Feline",
    dateline: "WitnessOps Headquarters · 17:23 · An otherwise normal Tuesday",
    meta: "CH-001 · FICTION · 3 MIN READ",
    description: "A story from the WitnessOps desk about an unauthorized feline and the record it left.",
    sourceFile: "chapter-001.md",
    dropLines: [
      "WitnessOps Headquarters · 17:23 · An otherwise normal Tuesday",
    ],
  },
  {
    id: "002",
    slug: "002-sir-whiskers-opens-a-pull-request",
    number: "002",
    kicker: "THE SOVEREIGN CHRONICLES · CHAPTER II",
    title: "Sir Whiskers Opens a Pull Request",
    dateline: "WitnessOps Headquarters · 09:12 · A quiet Wednesday",
    meta: "CH-002 · FICTION · 4 MIN READ",
    description: "A story from the WitnessOps desk about a pull request nobody wrote.",
    sourceFile: "chapter-002.md",
    dropLines: [
      "WitnessOps Headquarters · 09:12 · A quiet Wednesday",
    ],
  },
  {
    id: "003",
    slug: "003-the-meeting-nobody-authorized",
    number: "003",
    kicker: "THE SOVEREIGN CHRONICLES · CHAPTER III",
    title: "The Meeting That Nobody Authorized but Everybody Attended",
    subtitle: "An Incident in Distributed Artificial Intelligence",
    dateline: "WitnessOps Headquarters · 15 October 2026 · 02:40 Warsaw Time",
    meta: "CH-003 · FICTION · 8 MIN READ",
    description: "A story from the WitnessOps desk about a meeting nobody authorized.",
    sourceFile: "chapter-003.md",
    dropLines: [
      "An Incident in Distributed Artificial Intelligence",
      "WitnessOps Headquarters · 15 October 2026 · 02:40 Warsaw Time",
    ],
  },
  {
    id: "004",
    slug: "004-the-agent-who-scheduled-a-meeting-with-himself",
    number: "004",
    kicker: "THE SOVEREIGN CHRONICLES · CHAPTER IV",
    title: "The Agent Who Scheduled a Meeting With Himself",
    subtitle:
      "In which the Founder discovers that removing nine services requires more intelligence than inventing ten, Sovereign becomes a bad influence, and a meeting nobody attended produces four action items.",
    dateline: "WitnessOps Headquarters — 27 October 2026",
    meta: "CH-004 · FICTION · 10 MIN READ",
    description:
      "A story from the WitnessOps desk about a meeting the organizer declined, and the one review that remained.",
    sourceFile: "chapter-004.md",
    dropLines: [
      "In which the Founder discovers that removing nine services requires more intelligence than inventing ten, Sovereign becomes a bad influence, and a meeting nobody attended produces four action items.",
      "WitnessOps Headquarters — 27 October 2026",
    ],
  },
  {
    id: "005",
    slug: "005-the-dashboard-that-never-was",
    number: "005",
    kicker: "THE SOVEREIGN CHRONICLES · CHAPTER V",
    title: "The Dashboard That Never Was",
    subtitle: "A fictionalised episode with The Crew.",
    dateline: "13 November 2026",
    meta: "CH-005 · FICTION · 9 MIN READ",
    description: "A story from the WitnessOps desk about the dashboard that never was.",
    sourceFile: "chapter-005.md",
    dropLines: [
      "A fictionalised episode with The Crew.",
      "13 November 2026",
    ],
  },
  {
    id: "006",
    slug: "006-before-the-cut",
    number: "006",
    kicker: "THE SOVEREIGN CHRONICLES · CHAPTER VI",
    title: "Before the Cut",
    subtitle: "A dramatized reconstruction.",
    dateline: "Weekend of 14–15 November 2026 · Europe/Warsaw",
    meta: "CH-006 · FICTION · 8 MIN READ",
    description: "A story from the WitnessOps desk about the weekend before the cut.",
    sourceFile: "chapter-006.md",
    dropLines: [
      "A dramatized reconstruction.",
      "Weekend of 14–15 November 2026 · Europe/Warsaw",
    ],
  },
  {
    id: "007",
    slug: "007-the-agent-was-debugging",
    number: "007",
    kicker: "THE SOVEREIGN CHRONICLES · CHAPTER VII",
    title: "The Agent Was Debugging",
    dateline: "Dublin · November 2026",
    meta: "CH-007 · FICTION · 6 MIN READ",
    description: "A builder in Dublin takes a photograph while an agent waits for a test result.",
    sourceFile: "chapter-007.md",
    dropLines: ["Dublin · November 2026"],
  },
] as const;

export const BONUS_CHAPTERS: readonly ChronicleChapter[] = [
  {
    id: "2040",
    slug: "2040-the-scope-escalation",
    number: "2040",
    kicker: "RECEIPTS FROM THE FUTURE · 2040",
    title: "The Scope Escalation",
    subtitle: "A fictional trip to 2040, and back to the next unfinished task.",
    dateline: "29 October 2026 → 29 October 2040",
    meta: "FICTION · 7 MIN READ",
    description: "A story from the WitnessOps desk about a journey to 2040 that exceeds the approved scope.",
    sourceFile: "bonus-2040.md",
    dropLines: ["29 OCTOBER 2026 → 29 OCTOBER 2040"],
  },
] as const;

export const ALL_CHAPTERS: readonly ChronicleChapter[] = [...PUBLISHED_CHAPTERS, ...BONUS_CHAPTERS];

export const RESERVED_CHAPTERS: readonly {
  id: string;
  title: string;
  teaser: string;
}[] = [];

export function readChronicleSource(fileName: string): string {
  return readFileSync(resolve(process.cwd(), "src/content/chronicles", fileName), "utf8");
}

export function chronicleBodySource(chapter: ChronicleChapter): string {
  let text = chroniclePreviewText(readChronicleSource(chapter.sourceFile));
  text = text.replace(/^# .+\n+/, "");
  text = text.replace(/^#{2,3} .+\n+/, "");
  for (const line of chapter.dropLines) {
    text = text.replace(`${line}\n`, "");
  }
  return text.trim();
}

export function chronicleJsonLd(chapter: ChronicleChapter) {
  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: chapter.title,
    genre: "Fiction",
    description: chapter.description,
    isPartOf: {
      "@type": "CreativeWorkSeries",
      name: "The Sovereign Chronicles",
    },
    publisher: {
      "@type": "Organization",
      name: "WitnessOps",
    },
  };
}
