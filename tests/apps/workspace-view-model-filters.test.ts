import { describe, expect, it } from "vitest";
import {
  type BidCardViewModel,
  DEFAULT_WORKSPACE_FILTER,
  filterAndSortCards,
  getPriorityDisplay,
} from "../../src/apps/bid-workspace-view-model.js";

function makeCard(overrides: Partial<BidCardViewModel> & { key: string }): BidCardViewModel {
  return {
    projectName: `案件 ${overrides.key}`,
    organizationName: "東京都",
    prefectureName: "東京都",
    category: "役務",
    cftIssueDate: "2026-07-01",
    submissionDeadline: "2026-08-10",
    openingDate: "2026-08-15",
    officialUrl: "https://example.go.jp/notice",
    hasPdf: false,
    daysUntilDeadline: 10,
    deadlineUrgency: "normal",
    quickScore: 60,
    priorityLabel: "review",
    actionState: "unread",
    ...overrides,
  };
}

describe("Workspace ViewModel Filtering, Sorting & Priority Cues", () => {
  it("filters out overdue bids when onlyActiveDeadline is true", () => {
    const cards = [
      makeCard({ key: "A", deadlineUrgency: "normal", daysUntilDeadline: 10 }),
      makeCard({ key: "B", deadlineUrgency: "overdue", daysUntilDeadline: -1 }),
      makeCard({ key: "C", deadlineUrgency: "urgent", daysUntilDeadline: 3 }),
    ];

    const result = filterAndSortCards(cards, new Map(), {
      ...DEFAULT_WORKSPACE_FILTER,
      onlyActiveDeadline: true,
    });
    expect(result.map((c) => c.key)).toEqual(["A", "C"]);
  });

  it("filters to PDF-backed bids when onlyWithPdf is true and respects category filter", () => {
    const cards = [
      makeCard({ key: "A", hasPdf: true, category: "役務" }),
      makeCard({ key: "B", hasPdf: false, category: "役務" }),
      makeCard({ key: "C", hasPdf: true, category: "物品" }),
    ];

    const pdfOnly = filterAndSortCards(cards, new Map(), {
      ...DEFAULT_WORKSPACE_FILTER,
      onlyWithPdf: true,
    });
    expect(pdfOnly.map((c) => c.key)).toEqual(["A", "C"]);

    const pdfAndCategory = filterAndSortCards(cards, new Map(), {
      ...DEFAULT_WORKSPACE_FILTER,
      onlyWithPdf: true,
      category: "物品",
    });
    expect(pdfAndCategory.map((c) => c.key)).toEqual(["C"]);
  });

  it("sorts deterministically by score_desc and deadline_asc without mutating source array", () => {
    const cards = [
      makeCard({ key: "A", daysUntilDeadline: 14, serverScore: 55 }),
      makeCard({ key: "B", daysUntilDeadline: 3 }),
      makeCard({ key: "C", daysUntilDeadline: null }),
      makeCard({ key: "D", daysUntilDeadline: -1 }),
    ];
    const originalOrder = cards.map((c) => c.key);

    const scores = new Map([
      ["B", { score: 92, priority: "pursue" as const }],
      ["C", { score: 71, priority: "pursue" as const }],
    ]);

    const byScore = filterAndSortCards(cards, scores, {
      ...DEFAULT_WORKSPACE_FILTER,
      sortBy: "score_desc",
    });
    expect(byScore.map((c) => c.key)).toEqual(["B", "C", "A", "D"]);

    const byDeadline = filterAndSortCards(cards, scores, {
      ...DEFAULT_WORKSPACE_FILTER,
      sortBy: "deadline_asc",
    });
    expect(byDeadline.map((c) => c.key)).toEqual(["B", "A", "C", "D"]);
    expect(cards.map((c) => c.key)).toEqual(originalOrder);
  });

  it("provides non-color priority cues for all priority labels", () => {
    expect(getPriorityDisplay("pursue")).toEqual({ icon: "★", label: "追う" });
    expect(getPriorityDisplay("review")).toEqual({ icon: "▲", label: "要確認" });
    expect(getPriorityDisplay("skip")).toEqual({ icon: "−", label: "見送り" });
  });
});
