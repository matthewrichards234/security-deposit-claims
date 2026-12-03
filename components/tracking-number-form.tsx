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
  const [isIngesting, setIsIngesting] = useState(false);
  const [ingestNotice, setIngestNotice] = useState<
    "saved" | "exists" | "failed" | null
  >(null);
  const isSubmittingRef = useRef(false);
  const isIngestingRef = useRef(false);
  const error = trackingNumberError(trackingNumber);
  const canSubmit = trackingNumber.trim() !== "" && error === null;
  const canIngest = claim !== null && Object.keys(claim).length > 0;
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

          if (!canSubmit || isSubmittingRef.current || isIngestingRef.current) {
            return;
          }

          isSubmittingRef.current = true;
          setIsSubmitting(true);
          setIngestNotice(null);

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
        <div className="mt-2 flex gap-2">
          <Button
            type="submit"
            className="w-fit"
            disabled={!canSubmit || isSubmitting || isIngesting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? <Loader2 className="animate-spin" /> : null}
            {isSubmitting ? "Finding" : "Find record"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            disabled={!canIngest || isIngesting || isSubmitting}
            aria-busy={isIngesting}
            onClick={async () => {
              if (!claim || !canIngest || isIngestingRef.current) {
                return;
              }

              isIngestingRef.current = true;
              setIsIngesting(true);
              setIngestNotice(null);

              try {
                const response = await fetch(
                  `/api/tracking-number/${encodeURIComponent(String(claim["Tracking Number"]))}`,
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(claim),
                  },
                );

                if (response.status === 409) {
                  setIngestNotice("exists");
                  return;
                }

                if (!response.ok) {
                  setIngestNotice("failed");
                  return;
                }

                setIngestNotice("saved");
              } catch {
                setIngestNotice("failed");
              } finally {
                isIngestingRef.current = false;
                setIsIngesting(false);
              }
            }}
          >
            {isIngesting ? <Loader2 className="animate-spin" /> : null}
            {isIngesting ? "Ingesting" : "Ingest data"}
          </Button>
        </div>
        {ingestNotice ? (
          <p
            role={ingestNotice === "saved" ? "status" : "alert"}
            className={
              ingestNotice === "saved"
                ? "text-sm"
                : "text-sm text-destructive"
            }
          >
            {ingestNotice === "saved"
              ? "Record ingested."
              : ingestNotice === "exists"
                ? "Record already exists."
                : "The ingest failed."}
          </p>
        ) : null}
      </form>
      <ClaimRecord record={claim} missing={recordMissing} />
    </>
  );
}
