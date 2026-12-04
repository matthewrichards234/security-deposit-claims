export function isBenefitSteps(value: unknown): value is { steps: string[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    "steps" in value &&
    Array.isArray(value.steps) &&
    value.steps.every((step) => typeof step === "string")
  );
}
