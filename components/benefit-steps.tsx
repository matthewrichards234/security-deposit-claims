import { ChargeList } from "@/components/charge-list";
import type { BenefitCharge } from "@/utils/is-benefit-steps";

export function BenefitSteps({
  steps,
  charges,
}: {
  steps: string[] | null;
  charges: BenefitCharge[];
}) {
  return (
    <section className="mt-6">
      <h2 className="text-lg font-medium">Approved benefit steps</h2>
      {steps ? (
        <>
          <ol className="mt-3 list-decimal space-y-3 pl-6 text-lg" aria-live="polite">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <ChargeList charges={charges} />
        </>
      ) : (
        <p className="mt-3 text-lg text-muted-foreground" aria-live="polite">
          Loading the benefit steps.
        </p>
      )}
    </section>
  );
}
