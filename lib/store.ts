import AsyncStorage from "@react-native-async-storage/async-storage";
import { WorkDay, Advance, UserSettings } from "../drizzle/schema";

const KEYS = {
  workDays: "work_days_cache",
  advances: "advances_cache",
  settings: "user_settings_cache",
  pendingSync: "pending_sync_ops",
};

// Cache work days locally
export async function cacheWorkDays(days: WorkDay[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.workDays, JSON.stringify(days));
}

export async function getCachedWorkDays(): Promise<WorkDay[]> {
  const raw = await AsyncStorage.getItem(KEYS.workDays);
  return raw ? JSON.parse(raw) : [];
}

// Cache advances locally
export async function cacheAdvances(advances: Advance[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.advances, JSON.stringify(advances));
}

export async function getCachedAdvances(): Promise<Advance[]> {
  const raw = await AsyncStorage.getItem(KEYS.advances);
  return raw ? JSON.parse(raw) : [];
}

// Cache settings locally
export async function cacheSettings(settings: UserSettings | null): Promise<void> {
  await AsyncStorage.setItem(KEYS.settings, JSON.stringify(settings));
}

export async function getCachedSettings(): Promise<UserSettings | null> {
  const raw = await AsyncStorage.getItem(KEYS.settings);
  return raw ? JSON.parse(raw) : null;
}

// Utility: format currency
export function formatCurrency(value: number | string | any): string {
  let num = 0;
  if (typeof value === "number") {
    num = value;
  } else if (typeof value === "string") {
    num = parseFloat(value);
  } else if (value && typeof value === "object" && "toString" in value) {
    // Handle Decimal objects from database
    num = parseFloat(value.toString());
  }
  
  // Handle NaN
  if (isNaN(num)) {
    num = 0;
  }
  
  return `R$${num.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

// Utility: parse date parts — handles both string "YYYY-MM-DD" and Date objects
export function parseDateParts(dateStr: string | Date | any): { year: number; month: number; day: number } {
  let str: string;
  if (dateStr instanceof Date) {
    str = dateStr.toISOString().split("T")[0];
  } else if (typeof dateStr === "string") {
    // Handle ISO strings like "2025-03-14T00:00:00.000Z"
    str = dateStr.split("T")[0];
  } else if (dateStr && typeof dateStr === "object" && dateStr.toISOString) {
    str = dateStr.toISOString().split("T")[0];
  } else {
    str = String(dateStr).split("T")[0];
  }
  const [year, month, day] = str.split("-").map(Number);
  return { year, month, day };
}

export function toDateString(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// Compute month summary from work days and advances
export function computeMonthSummary(
  days: WorkDay[],
  advances: Advance[],
  year: number,
  month: number
) {
  const parseValue = (val: any): number => {
    if (typeof val === "number") return val;
    if (typeof val === "string") return parseFloat(val);
    if (val && typeof val === "object" && "toString" in val) return parseFloat(val.toString());
    return 0;
  };

  const monthDays = days.filter((d) => {
    const { year: y, month: m } = parseDateParts(d.workDate);
    return y === year && m === month;
  });
  const monthAdvances = advances.filter((a) => a.year === year && a.month === month);

  const pendingDays = monthDays.filter((d) => d.status === "pending");
  const receivedDays = monthDays.filter((d) => d.status === "received");

  const pendingValue = pendingDays.reduce((s, d) => s + parseValue(d.value), 0);
  const receivedValue = receivedDays.reduce((s, d) => s + parseValue(d.value), 0);
  const advanceValue = monthAdvances.reduce((s, a) => s + parseValue(a.value), 0);
  const totalValue = pendingValue + receivedValue;
  const balance = pendingValue - advanceValue;

  return {
    year,
    month,
    totalDays: monthDays.length,
    pendingDays: pendingDays.length,
    receivedDays: receivedDays.length,
    totalValue,
    pendingValue,
    receivedValue,
    advanceValue,
    balance,
  };
}

// Compute overall summary across all months
export function computeOverallSummary(days: WorkDay[], advances: Advance[]) {
  const parseValue = (val: any): number => {
    if (typeof val === "number") return val;
    if (typeof val === "string") return parseFloat(val);
    if (val && typeof val === "object" && "toString" in val) return parseFloat(val.toString());
    return 0;
  };

  const totalValue = days.reduce((s, d) => s + parseValue(d.value), 0);
  const pendingValue = days.filter((d) => d.status === "pending").reduce((s, d) => s + parseValue(d.value), 0);
  const receivedValue = days.filter((d) => d.status === "received").reduce((s, d) => s + parseValue(d.value), 0);
  const advanceValue = advances.reduce((s, a) => s + parseValue(a.value), 0);
  const avgPerDay = days.length > 0 ? totalValue / days.length : 0;

  return {
    totalDays: days.length,
    totalValue,
    pendingValue,
    receivedValue,
    advanceValue,
    balance: pendingValue - advanceValue,
    avgPerDay,
  };
}
