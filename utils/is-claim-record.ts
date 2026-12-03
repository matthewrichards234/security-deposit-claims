export type ClaimRecordData = Record<string, unknown>;

export function isClaimRecord(value: unknown): value is ClaimRecordData {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
