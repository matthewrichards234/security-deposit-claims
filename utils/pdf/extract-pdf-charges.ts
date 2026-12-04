export type PdfCharge = {
  description: string;
  amount: string;
  included: true;
  category: string | null;
};

const CHARGE_LINE = /^(\d{2}\/\d{2}\/\d{4})\s+(.+?)\s+\$(\d{1,3}(?:,\d{3})*\.\d{2})$/;

export function extractPdfCharges(text: string) {
  const charges: PdfCharge[] = [];
  let category: string | null = null;

  for (const line of text.split("\n")) {
    const trimmed = line.trim();

    if (!trimmed) {
      continue;
    }

    if (trimmed === "Current Unpaid Charges") {
      category = trimmed;
      continue;
    }

    const match = CHARGE_LINE.exec(trimmed);

    if (!match) {
      continue;
    }

    charges.push({
      description: `${match[1]} ${match[2].trim()}`,
      amount: match[3].replaceAll(",", ""),
      included: true,
      category,
    });
  }

  return charges;
}
