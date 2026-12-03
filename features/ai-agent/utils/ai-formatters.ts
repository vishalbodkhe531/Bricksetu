export function paiseToRupeesNumber(
  value: bigint | number | string | null | undefined,
): number {
  if (value === null || value === undefined) return 0;
  const num = typeof value === "bigint" ? Number(value) : Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num / 100) * 100) / 100;
}

export function formatPaiseInr(
  value: bigint | number | string | null | undefined,
): string {
  const rupees = paiseToRupeesNumber(value);
  return `₹${rupees.toLocaleString("en-IN", {
    minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatIsoDate(
  value: Date | string | null | undefined,
): string {
  if (!value) return "N/A";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toISOString().slice(0, 10);
}

export function truncateSnippet(text: string, maxLen: number = 420): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLen) return normalized;
  return `${normalized.slice(0, maxLen - 3)}...`;
}

