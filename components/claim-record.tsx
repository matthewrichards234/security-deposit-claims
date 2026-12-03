import { formatClaimValue } from "@/utils/format-claim-value";
import type { ClaimRecordData } from "@/utils/is-claim-record";

export function ClaimRecord({
  record,
  missing = false,
}: {
  record: ClaimRecordData | null;
  missing?: boolean;
}) {
  if (missing) {
    return (
      <p className="mt-8 border-t border-border pt-6 text-sm" role="status">
        Record does not exist.
      </p>
    );
  }

  if (!record || Object.keys(record).length === 0) {
    return null;
  }

  return (
    <section className="mt-8 border-t border-border pt-6" aria-live="polite">
      <h2 className="text-sm font-medium">Most recent claim</h2>
      <dl className="mt-3 flex flex-col gap-3">
        {Object.entries(record).map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm break-words">{formatClaimValue(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
