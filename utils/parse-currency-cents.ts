export function parseCurrencyCents(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(value * 100);
  }

  if (typeof value !== "string") {
    return null;
  }

  const cleaned = value.trim().replaceAll("$", "").replaceAll(",", "");

  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }

  const negative = cleaned.startsWith("-");
  const [whole, fraction = ""] = (negative ? cleaned.slice(1) : cleaned).split(".");
  const cents = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));

  return negative ? -cents : cents;
}
