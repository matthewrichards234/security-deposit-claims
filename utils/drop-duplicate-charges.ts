type DuplicateCharge = {
  description: string;
  amount: string;
  included: boolean;
  category: string | null;
};

export function dropDuplicateCharges<T extends { charges: DuplicateCharge[] }>(rows: T[]) {
  const seen = new Set<string>();

  for (const row of rows) {
    if (row.charges.length === 0) {
      continue;
    }

    const signature = row.charges
      .map((charge) => `${charge.description}\0${charge.amount}\0${charge.included}\0${charge.category ?? ""}`)
      .sort()
      .join("\n");

    if (seen.has(signature)) {
      row.charges = [];
      continue;
    }

    seen.add(signature);
  }
}
