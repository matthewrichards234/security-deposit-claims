import type { PdfCharge } from "@/utils/pdf/extract-pdf-charges";

const AMOUNT = "(\\d{1,3}(?:,\\d{3})*\\.\\d{2}|\\d+\\.\\d{2})";
const DEDUCTION = new RegExp(`^(.+?)\\s+\\$\\s*${AMOUNT}\\s*[_~.:-]*\\s*$`);
const TOTAL = new RegExp(`total\\s+deductions\\s*:?\\s*(?:[^\\d$]{0,8})\\$\\s*${AMOUNT}`, "i");

function toCents(amount: string) {
  const [whole, fraction = "0"] = amount.replaceAll(",", "").split(".");
  return Number(whole) * 100 + Number(fraction);
}

export function extractStatementDeductions(text: string): PdfCharge[] {
  const total = TOTAL.exec(text);

  if (!total) {
    return [];
  }

  const charges: PdfCharge[] = [];

  for (const raw of text.split("\n")) {
    const match = DEDUCTION.exec(raw.trim());

    if (!match || match[2] === "0.00" || /total|amount due|credit|resident|check/i.test(match[1])) {
      continue;
    }

    charges.push({
      description: match[1].replace(/\s+/g, " ").slice(0, 160),
      amount: match[2].replaceAll(",", ""),
      included: true,
      category: "Statement of Accounting",
    });
  }

  const sum = charges.reduce((totalCents, charge) => totalCents + toCents(charge.amount), 0);

  if (charges.length === 0 || sum !== toCents(total[1])) {
    return [];
  }

  return charges;
}
