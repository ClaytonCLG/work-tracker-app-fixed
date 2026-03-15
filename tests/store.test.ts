import { describe, it, expect } from "vitest";
import {
  formatCurrency,
  parseDateParts,
  toDateString,
  computeMonthSummary,
  computeOverallSummary,
} from "../lib/store";

describe("formatCurrency", () => {
  it("formats integer values", () => {
    expect(formatCurrency(100)).toBe("R$100");
    expect(formatCurrency(1450)).toBe("R$1.450");
    expect(formatCurrency(0)).toBe("R$0");
  });

  it("formats string values", () => {
    expect(formatCurrency("150")).toBe("R$150");
    expect(formatCurrency("1200")).toBe("R$1.200");
  });
});

describe("parseDateParts", () => {
  it("parses date string correctly", () => {
    expect(parseDateParts("2026-03-09")).toEqual({ year: 2026, month: 3, day: 9 });
    expect(parseDateParts("2026-01-01")).toEqual({ year: 2026, month: 1, day: 1 });
    expect(parseDateParts("2026-12-31")).toEqual({ year: 2026, month: 12, day: 31 });
  });
});

describe("toDateString", () => {
  it("formats date parts to string", () => {
    expect(toDateString(2026, 3, 9)).toBe("2026-03-09");
    expect(toDateString(2026, 1, 1)).toBe("2026-01-01");
    expect(toDateString(2026, 12, 31)).toBe("2026-12-31");
  });
});

const now = new Date();
const mockWorkDays = [
  { id: 1, userId: 1, workDate: "2026-03-02", value: "100", status: "pending" as const, description: null, receivedAt: null, createdAt: now, updatedAt: now },
  { id: 2, userId: 1, workDate: "2026-03-03", value: "150", status: "pending" as const, description: "Mato soja", receivedAt: null, createdAt: now, updatedAt: now },
  { id: 3, userId: 1, workDate: "2026-03-05", value: "100", status: "received" as const, description: null, receivedAt: now, createdAt: now, updatedAt: now },
  { id: 4, userId: 1, workDate: "2026-02-15", value: "120", status: "pending" as const, description: null, receivedAt: null, createdAt: now, updatedAt: now },
];

const mockAdvances = [
  { id: 1, userId: 1, month: 3, year: 2026, value: "50", description: null, createdAt: now, updatedAt: now },
];

describe("computeMonthSummary", () => {
  it("computes correct summary for March 2026", () => {
    const summary = computeMonthSummary(mockWorkDays, mockAdvances, 2026, 3);
    expect(summary.year).toBe(2026);
    expect(summary.month).toBe(3);
    expect(summary.totalDays).toBe(3);
    expect(summary.pendingDays).toBe(2);
    expect(summary.receivedDays).toBe(1);
    expect(summary.pendingValue).toBe(250);
    expect(summary.receivedValue).toBe(100);
    expect(summary.totalValue).toBe(350);
    expect(summary.advanceValue).toBe(50);
    expect(summary.balance).toBe(200); // 250 pending - 50 advance
  });

  it("returns zeros for a month with no data", () => {
    const summary = computeMonthSummary(mockWorkDays, mockAdvances, 2026, 6);
    expect(summary.totalDays).toBe(0);
    expect(summary.pendingValue).toBe(0);
    expect(summary.receivedValue).toBe(0);
    expect(summary.balance).toBe(0);
  });
});

describe("computeOverallSummary", () => {
  it("computes correct overall summary", () => {
    const summary = computeOverallSummary(mockWorkDays, mockAdvances);
    expect(summary.totalDays).toBe(4);
    expect(summary.totalValue).toBe(470); // 100+150+100+120
    expect(summary.pendingValue).toBe(370); // 100+150+120
    expect(summary.receivedValue).toBe(100);
    expect(summary.advanceValue).toBe(50);
    expect(summary.balance).toBe(320); // 370 - 50
    expect(summary.avgPerDay).toBeCloseTo(117.5);
  });

  it("handles empty data", () => {
    const summary = computeOverallSummary([], []);
    expect(summary.totalDays).toBe(0);
    expect(summary.totalValue).toBe(0);
    expect(summary.avgPerDay).toBe(0);
  });
});
