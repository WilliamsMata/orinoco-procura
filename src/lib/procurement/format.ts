export function formatNumber(
  value: number | null | undefined,
  maxDecimals = 2,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }

  const factor = 10 ** maxDecimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  const [integerPart, decimalPart = ""] = rounded.toFixed(maxDecimals).split(".");
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const trimmed = decimalPart.replace(/0+$/, "");

  return trimmed ? `${grouped},${trimmed}` : grouped;
}

export function formatMoney(
  value: number | null | undefined,
  currency: string,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return `${currency === "UNKNOWN" ? "—" : currency} ${formatNumber(value, 2)}`;
}

export function formatPower(
  value: number | null,
  unit: string,
  regime: string,
): string {
  if (value === null) {
    return "No declarada";
  }
  const regimeLabel = regime && regime !== "UNKNOWN" ? ` ${regime}` : "";
  const unitLabel = unit && unit !== "UNKNOWN" ? ` ${unit}` : "";
  return `${formatNumber(value, 2)}${unitLabel}${regimeLabel}`.trim();
}

export function formatDateTimeUtc(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return `${date.toISOString().replace("T", " ").replace(/\.\d{3}Z$/, "")} UTC`;
}

export function formatDateForFilename(iso: string): string {
  return iso.replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}
