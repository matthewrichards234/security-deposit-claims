"use client";

import { Loader2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { ClaimRecord } from "@/components/claim-record";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isClaimRecord, type ClaimRecordData } from "@/utils/is-claim-record";
import { trackingNumberError } from "@/utils/tracking-number";

export function TrackingNumberForm() {
  const [trackingNumber, setTrackingNumber] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [claim, setClaim] = useState<ClaimRecordData | null>(null);
  const [recordMissing, setRecordMissing] = useState(false);
  const isSubmittingRef = useRef(false);
  const error = trackingNumberError(trackingNumber);
  const canSubmit = trackingNumber.trim() !== "" && error === null;
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  return (
    <>
      <form
        className="mt-6 flex flex-col gap-2"
        noValidate
        onSubmit={async (event) => {
          event.preventDefault();

          if (!canSubmit || isSubmittingRef.current) {
            return;
          }

          isSubmittingRef.current = true;
          setIsSubmitting(true);

          try {
            const response = await fetch(
              `/api/tracking-number/${encodeURIComponent(trackingNumber.trim())}`,
            );
            const result: unknown = await response.json();
            console.log(result);

            if (response.status === 404) {
              setClaim(null);
              setRecordMissing(true);
            } else if (response.ok && isClaimRecord(result)) {
              setClaim(result);
              setRecordMissing(false);
            }
          } finally {
            isSubmittingRef.current = false;
            setIsSubmitting(false);
          }
        }}
      >
        <label htmlFor={inputId} className="text-sm font-medium">
          Tracking number
        </label>
        <p id={hintId} className="text-sm text-muted-foreground">
          Please enter a tracking number to search for the security deposit
          claim record.
        </p>
        <Input
          id={inputId}
          name="trackingNumber"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          placeholder="e.g. 1042"
          value={trackingNumber}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${hintId} ${errorId}` : hintId}
          onChange={(event) => {
            setTrackingNumber(event.target.value);
          }}
        />
        {error ? (
          <p id={errorId} role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Button
          type="submit"
          className="mt-2 w-fit"
          disabled={!canSubmit || isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? <Loader2 className="animate-spin" /> : null}
          {isSubmitting ? "Submitting" : "Submit"}
        </Button>
      </form>
      <ClaimRecord record={claim} missing={recordMissing} />
    </>
  );
}
