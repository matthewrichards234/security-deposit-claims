"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import type { BenefitCharge } from "@/utils/is-benefit-steps";

export function ChargeList({ charges }: { charges: BenefitCharge[] }) {
  const [open, setOpen] = useState(false);
  const listId = useId();

  if (charges.length === 0) {
    return null;
  }

  return (
    <div className="mt-4">
      <Button
        type="button"
        variant="outline"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => {
          setOpen((current) => !current);
        }}
      >
        {open ? "Hide charges" : "Show charges"}
      </Button>
      {open ? (
        <ul id={listId} className="mt-3 space-y-2 text-lg">
          {charges.map((charge, index) => (
            <li key={`${charge.description}-${charge.amount}-${index}`} className="flex justify-between gap-4">
              <span>{charge.description}</span>
              <span className="shrink-0 tabular-nums">{charge.amount}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
