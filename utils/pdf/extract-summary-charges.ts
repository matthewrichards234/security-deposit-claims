import type { PdfCharge } from "@/utils/pdf/extract-pdf-charges";

const AMOUNT = "(\\d{1,3}(?:,\\d{3})*\\.\\d{2})";

function toCents(amount: string) {
  const [whole, fraction = "0"] = amount.replaceAll(",", "").split(".");
  return Number(whole) * 100 + Number(fraction);
}

function charge(description: string, amount: string, category = "Charges"): PdfCharge {
  const cleaned = description.replace(/[$]+/g, " ").replace(/\s+/g, " ").trim();

  return {
    description: (cleaned || "Charge").slice(0, 160),
    amount: amount.replaceAll(",", ""),
    included: true,
    category,
  };
}

function sumCents(charges: PdfCharge[]) {
  return charges.reduce((sum, item) => sum + toCents(item.amount), 0);
}

function chargeAmounts(text: string) {
  const lines = text.split("\n").map((line) => line.trim());
  const amounts: string[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const previous = lines.slice(0, index).findLast((item) => item.length > 0) ?? "";

    if (/web pay|last payment/i.test(line) || /last payment/i.test(previous)) {
      continue;
    }

    for (const match of line.matchAll(/\$\s*(\d{1,3}(?:,\d{3})*\.\d{2})/g)) {
      if (match[1] !== "0.00") {
        amounts.push(match[1]);
      }
    }
  }

  return amounts;
}

export function extractSummaryCharges(text: string): PdfCharge[] {
  const amounts = chargeAmounts(text);

  if (text.length < 1500 && /amount due|total/i.test(text) && amounts.length === 1) {
    return [charge("Total amount due", amounts[0], "Amount due")];
  }

  const lineItems: PdfCharge[] = [];
  const labeled: PdfCharge[] = [];
  const totals: number[] = [];
  const subtotalEcho = new RegExp(`^\\$${AMOUNT}\\s+\\d+(?:\\.\\d+)?\\s+\\$${AMOUNT}$`);
  const totalLine = new RegExp(
    `^(?:total(?:\\s+amount|\\s+due)?|balance due|amount due(?:\\s+\\([^)]*\\))?|total due)(?:\\s+\\w+)?[:\\s]*\\$?\\s*${AMOUNT}\\$?\\s*$`,
    "i",
  );
  const numbered = new RegExp(`^\\d+\\.\\s+(.+?)\\$?\\s*${AMOUNT}\\s*$`);
  const quantity = new RegExp(`^\\d+(?:\\.\\d+)?\\s+\\$${AMOUNT}\\s+\\$${AMOUNT}\\s*$`);
  const bare = new RegExp(`^\\$${AMOUNT}\\s*$`);
  const endingAmount = new RegExp(`${AMOUNT}\\s*$`);

  for (const raw of text.split("\n")) {
    const line = raw.trim();

    if (!line || subtotalEcho.test(line)) {
      continue;
    }

    const total = totalLine.exec(line);

    if (total) {
      totals.push(toCents(total[1]));
      continue;
    }

    const numberedLine = numbered.exec(line);

    if (numberedLine) {
      lineItems.push(charge(numberedLine[1], numberedLine[2]));
      continue;
    }

    const quantityLine = quantity.exec(line);

    if (quantityLine) {
      lineItems.push(charge("Charge", quantityLine[2]));
      continue;
    }

    const bareLine = bare.exec(line);

    if (bareLine) {
      if (bareLine[1] !== "0.00") {
        lineItems.push(charge("Charge", bareLine[1]));
      }
      continue;
    }

    if (line.includes("$")) {
      continue;
    }

    const ending = endingAmount.exec(line);

    if (!ending) {
      continue;
    }

    if (/\b(?:charge|fee|rent)\b/i.test(line)) {
      labeled.push(charge("Charge", ending[1]));
    }
  }

  const items = lineItems.length > 0 ? lineItems : [];
  const uniqueTotals = [...new Set(totals)];
  const itemSum = sumCents(items);
  const totalSum = uniqueTotals.reduce((sum, total) => sum + total, 0);
  const itemsMatchATotal = uniqueTotals.some((total) => total === itemSum) || totalSum === itemSum;

  if (items.length > 0 && (uniqueTotals.length === 0 || itemsMatchATotal)) {
    return items;
  }

  if (uniqueTotals.length > 0) {
    const chosen = Math.max(...uniqueTotals);
    return [charge("Balance due", (chosen / 100).toFixed(2))];
  }

  if (labeled.length >= 3) {
    return labeled;
  }

  return [];
}
