"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function TrackingNumberForm() {
  const [trackingNumber, setTrackingNumber] = useState("");
  const error = trackingNumberError(trackingNumber);
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  return (
    <form
      className="mt-6 flex flex-col gap-2"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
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
      <Button type="submit" className="mt-2 w-fit">
        Submit
      </Button>
    </form>
  );
}

export function trackingNumberError(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === "") {
    return null;
  }

  if (!/^\d+$/.test(trimmed)) {
    return "Enter a whole number of 1 or greater.";
  }

  if (BigInt(trimmed) < BigInt(1)) {
    return "Enter a whole number of 1 or greater.";
  }

  return null;
}
