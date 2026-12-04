export type BenefitCharge = {
  description: string;
  amount: string;
};

export function isBenefitSteps(
  value: unknown,
): value is { steps: string[]; charges: BenefitCharge[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    "steps" in value &&
    Array.isArray(value.steps) &&
    value.steps.every((step) => typeof step === "string") &&
    "charges" in value &&
    Array.isArray(value.charges) &&
    value.charges.every(
      (charge) =>
        typeof charge === "object" &&
        charge !== null &&
        "description" in charge &&
        typeof charge.description === "string" &&
        "amount" in charge &&
        typeof charge.amount === "string",
    )
  );
}
