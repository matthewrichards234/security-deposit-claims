"use client";

import { Loader2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { ClaimRecord } from "@/components/claim-record";
import { BenefitSteps } from "@/components/benefit-steps";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { isBenefitSteps, type BenefitCharge } from "@/utils/is-benefit-steps";
import { isClaimRecord, type ClaimRecordData } from "@/utils/is-claim-record";
import { trackingNumberError } from "@/utils/tracking-number";

export function TrackingNumberForm() {
  const [trackingNumber, setTrackingNumber] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [claim, setClaim] = useState<ClaimRecordData | null>(null);
  const [recordMissing, setRecordMissing] = useState(false);
  const [isIngesting, setIsIngesting] = useState(false);
  const [ingestNotice, setIngestNotice] = useState<string | null>(null);
  const [showSteps, setShowSteps] = useState(true);
  const [benefitSteps, setBenefitSteps] = useState<string[] | null>(null);
  const [charges, setCharges] = useState<BenefitCharge[]>([]);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);
  const isIngestingRef = useRef(false);
  const error = trackingNumberError(trackingNumber);
  const canSubmit = trackingNumber.trim() !== "" && error === null;
  const canIngest = claim !== null && Object.keys(claim).length > 0;
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const viewSwitchId = useId();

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
          setLookupError(null);
          setClaim(null);
          setRecordMissing(false);
          setShowSteps(true);
          setBenefitSteps(null);
          setCharges([]);

          try {
            const response = await fetch(
              `/api/tracking-number/${encodeURIComponent(trackingNumber.trim())}`,
            );
            const result: unknown = await response.json();

            if (response.status === 404) {
              setClaim(null);
              setRecordMissing(true);
            } else if (response.ok && isClaimRecord(result)) {
              setClaim(result);
              setRecordMissing(false);
              const stepsResponse = await fetch(
                `/api/tracking-number/${encodeURIComponent(trackingNumber.trim())}/benefit-steps`,
              );
              const stepsResult: unknown = await stepsResponse.json().catch(() => null);
              if (stepsResponse.ok && isBenefitSteps(stepsResult)) {
                setBenefitSteps(stepsResult.steps);
                setCharges(stepsResult.charges);
              } else {
                setBenefitSteps(["The benefit steps could not be loaded."]);
                setCharges([]);
              }
            } else {
              setLookupError("The claim lookup failed.");
            }
          } catch {
            setLookupError("The claim lookup failed.");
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
        {lookupError ? (
          <p role="alert" className="text-sm text-destructive">
            {lookupError}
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
                  { method: "POST" },
                );
                const result: unknown = await response.json().catch(() => null);
                const message =
                  result &&
                  typeof result === "object" &&
                  "error" in result &&
                  typeof result.error === "string"
                    ? result.error
                    : null;

                if (response.ok || response.status === 409) {
                  const stepsResponse = await fetch(
                    `/api/tracking-number/${encodeURIComponent(String(claim["Tracking Number"]))}/benefit-steps`,
                  );
                  const stepsResult: unknown = await stepsResponse.json().catch(() => null);
                  setShowSteps(true);
                  if (stepsResponse.ok && isBenefitSteps(stepsResult)) {
                    setBenefitSteps(stepsResult.steps);
                    setCharges(stepsResult.charges);
                  } else {
                    setBenefitSteps(["The benefit steps could not be loaded."]);
                    setCharges([]);
                  }
                }

                if (response.ok) {
                  setIngestNotice("Documents ingested.");
                  return;
                }

                setIngestNotice(message ?? "The ingest failed.");
              } catch {
                setIngestNotice("The ingest failed.");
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
            role={ingestNotice === "Documents ingested." ? "status" : "alert"}
            className={
              ingestNotice === "Documents ingested."
                ? "text-sm"
                : "text-sm text-destructive"
            }
          >
            {ingestNotice}
          </p>
        ) : null}
      </form>
      {claim ? (
        <div className="mt-8">
          <div className="flex items-center gap-3">
            <span className={showSteps ? "text-sm font-medium" : "text-sm text-muted-foreground"}>
              Steps
            </span>
            <Switch
              id={viewSwitchId}
              checked={!showSteps}
              aria-label="Show claim"
              onCheckedChange={(checked) => {
                setShowSteps(!checked);
              }}
            />
            <label
              htmlFor={viewSwitchId}
              className={showSteps ? "text-sm text-muted-foreground" : "text-sm font-medium"}
            >
              Claim
            </label>
          </div>
          {showSteps ? (
            <BenefitSteps steps={benefitSteps} charges={charges} />
          ) : (
            <ClaimRecord record={claim} />
          )}
        </div>
      ) : (
        <ClaimRecord record={claim} missing={recordMissing} />
      )}
    </>
  );
}
