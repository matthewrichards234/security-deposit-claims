"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trackingNumberError } from "@/utils/tracking-number";

export function TrackingNumberForm() {
  const [trackingNumber, setTrackingNumber] = useState("");
  const error = trackingNumberError(trackingNumber);
  const canSubmit = trackingNumber.trim() !== "" && error === null;
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  return (
    <form
      className="mt-6 flex flex-col gap-2"
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();

        if (!canSubmit) {
          return;
        }

        const response = await fetch(
          `/api/tracking-number/${encodeURIComponent(trackingNumber.trim())}`,
        );
        const result = await response.json();
        console.log(result);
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
      <Button type="submit" className="mt-2 w-fit" disabled={!canSubmit}>
        Submit
      </Button>
    </form>
  );
}
