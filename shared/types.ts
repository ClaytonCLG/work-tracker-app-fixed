/**
 * Unified type exports
 * Import shared types from this single entry point.
 */

export type * from "../drizzle/schema";
export * from "./_core/errors";

// App-specific shared types
export type WorkDayStatus = "pending" | "received";

export interface MonthSummary {
  year: number;
  month: number;
  totalDays: number;
  pendingDays: number;
  receivedDays: number;
  totalValue: number;
  pendingValue: number;
  receivedValue: number;
  advanceValue: number;
  balance: number;
}

export const PRESET_VALUES = [60, 100, 120, 150, 200];

export const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

export const WEEKDAY_NAMES = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
