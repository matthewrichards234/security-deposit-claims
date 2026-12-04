import type { PdfCharge } from "@/utils/pdf/extract-pdf-charges";

const CATEGORY = "Itemization of Security Deposit";
const EMPTY_SLOT = /^\$\s*0?\s*$/;
const AMOUNT_SLOT = /^\$\s*(\d{1,3}(?:,\d{3})*\.\d{2})\s*$/;
const BALANCE_SLOT = /^\$\s*\(\d{1,3}(?:,\d{3})*\.\d{2}\)\s*$/;
const LINE_DESCRIPTIONS = [
  "Damages to the Property, beyond wear and tear",
  "Costs to clean, deodorize, exterminate, or maintain the Property",
  "Unpaid or accelerated rent",
  "Unpaid late charges",
  "Costs of reletting",
  "Unpaid utilities",
  "Unpaid pet charges",
  "Costs to replace unreturned keys or devices",
  "Cost to remove unauthorized locks or fixtures",
  "Landlord's cost to access the Property",
  "Cost to replace missing or burned-out light bulbs",
  "Cost to pack, remove, and store abandoned property",
  "Cost to remove abandoned or illegally parked vehicles",
  "Attorney's fees, costs of court, and costs of service",
  "Mailing costs for lease violations",
  "Costs to restore unapproved alterations",
  "Damages to the Property caused by smoking",
  "Costs to rekey security devices",
  "Other",
];

function columnSlots(columnText: string) {
  const slots: Array<string | null> = [];
  let balance = false;

  for (const line of columnText.split("\n")) {
    const trimmed = line.trim();

    if (!trimmed) {
      continue;
    }

    if (BALANCE_SLOT.test(trimmed)) {
      balance = true;
      break;
    }

    if (EMPTY_SLOT.test(trimmed)) {
      slots.push(null);
      continue;
    }

    const amount = AMOUNT_SLOT.exec(trimmed);

    if (!amount) {
      continue;
    }

    const cents = amount[1].replaceAll(",", "");
    slots.push(cents === "0.00" ? null : cents);
  }

  return { slots, balance };
}

export function extractItemizationCharges(columnText: string): PdfCharge[] {
  const { slots, balance } = columnSlots(columnText);
  let lines = slots;
  let firstLine = 1;

  if (balance) {
    if (slots.length !== 11) {
      return [];
    }

    firstLine = 9;
  } else if (slots.length === 9) {
    lines = slots.slice(1);
  } else if (slots.length === 8) {
    lines = slots;
  } else {
    return [];
  }

  const charges: PdfCharge[] = [];

  lines.forEach((amount, index) => {
    if (!amount) {
      return;
    }

    const lineNumber = firstLine + index;
    const description = LINE_DESCRIPTIONS[lineNumber - 1];

    if (!description) {
      return;
    }

    charges.push({
      description: `(${lineNumber}) ${description}`,
      amount,
      included: true,
      category: CATEGORY,
    });
  });

  return charges;
}
