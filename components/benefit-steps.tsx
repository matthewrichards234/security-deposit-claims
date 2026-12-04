export function BenefitSteps({ steps }: { steps: string[] | null }) {
  return (
    <section className="mt-6" aria-live="polite">
      <h2 className="text-lg font-medium">Approved benefit steps</h2>
      {steps ? (
        <ol className="mt-3 list-decimal space-y-3 pl-6 text-lg">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-lg text-muted-foreground">Loading the benefit steps.</p>
      )}
    </section>
  );
}
