import { formatCents } from "@/utils/format-cents";

export function benefitSteps(input: {
  chargeTotalCents: number | null;
  maxBenefitCents: number | null;
  approvedBenefitCents: number | null;
}) {
  if (input.chargeTotalCents === null) {
    return ["Ingest the PDFs to show how the approved benefit amount was reached."];
  }

  const steps = [
    `Added the included move-out charges. The total is ${formatCents(input.chargeTotalCents)}.`,
  ];

  if (input.maxBenefitCents === null) {
    steps.push("The max benefit could not be read.");
    return steps;
  }

  const limitedByMaxBenefit = input.chargeTotalCents > input.maxBenefitCents;
  const resultCents = limitedByMaxBenefit ? input.maxBenefitCents : input.chargeTotalCents;

  steps.push(`The max benefit is ${formatCents(input.maxBenefitCents)}.`);
  steps.push(
    limitedByMaxBenefit
      ? `The charge total is above the max benefit, so the approved benefit is ${formatCents(resultCents)}.`
      : `The charge total is within the max benefit, so the approved benefit is ${formatCents(resultCents)}.`,
  );

  if (input.approvedBenefitCents === null) {
    steps.push("The stored approved benefit amount could not be read.");
    return steps;
  }

  steps.push(
    `The stored approved benefit amount is ${formatCents(input.approvedBenefitCents)}.`,
  );

  return steps;
}
