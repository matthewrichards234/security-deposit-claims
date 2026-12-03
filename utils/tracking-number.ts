export function trackingNumberError(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === "") {
    return null;
  }

  if (!/^[1-9]\d*$/.test(trimmed)) {
    return "Enter a whole number of 1 or greater.";
  }

  return null;
}
