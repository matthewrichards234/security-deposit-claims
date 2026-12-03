import { isClaimRecord } from "@/utils/is-claim-record";
import { createClaimsClient } from "@/utils/supabase/claims";
import { trackingNumberError } from "@/utils/tracking-number";

const MAX_INT8 = BigInt("9223372036854775807");

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ trackingNumber: string }> },
) {
  const { trackingNumber } = await params;
  const validationError = trackingNumberError(trackingNumber);

  if (validationError || BigInt(trackingNumber) > MAX_INT8) {
    return Response.json(
      { error: "Enter a whole number of 1 or greater." },
      { status: 400 },
    );
  }

  const supabase = createClaimsClient();

  if (!supabase) {
    return Response.json(
      { error: "Claims lookup is not configured." },
      { status: 500 },
    );
  }

  const { data, error } = await supabase
    .from("security-deposit-claims")
    .select("*")
    .eq("Tracking Number", trackingNumber)
    .maybeSingle();

  if (error) {
    console.error(error.message);
    return Response.json({ error: "The claim lookup failed." }, { status: 500 });
  }

  if (!data) {
    return Response.json(
      { error: "No claim was found for that tracking number." },
      { status: 404 },
    );
  }

  return Response.json(data);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ trackingNumber: string }> },
) {
  const { trackingNumber } = await params;

  if (trackingNumberError(trackingNumber) || BigInt(trackingNumber) > MAX_INT8) {
    return Response.json(
      { error: "Enter a whole number of 1 or greater." },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "The claim record could not be read." },
      { status: 400 },
    );
  }

  if (!isClaimRecord(body)) {
    return Response.json(
      { error: "The claim record could not be read." },
      { status: 400 },
    );
  }

  const recordTrackingNumber = trackingNumberValue(body["Tracking Number"]);
  if (recordTrackingNumber !== trackingNumber) {
    return Response.json(
      { error: "The claim record could not be read." },
      { status: 400 },
    );
  }

  const supabase = createClaimsClient();

  if (!supabase) {
    return Response.json(
      { error: "Claims lookup is not configured." },
      { status: 500 },
    );
  }

  const { error } = await supabase.from("ingested-claims").insert(body);

  if (error?.code === "23505") {
    return Response.json({ error: "Record already exists." }, { status: 409 });
  }

  if (error) {
    console.error(error.message);
    return Response.json({ error: "The ingest failed." }, { status: 500 });
  }

  return Response.json({ ok: true }, { status: 201 });
}

function trackingNumberValue(value: unknown): string | null {
  if (typeof value === "number" && Number.isSafeInteger(value)) {
    return String(value);
  }

  if (typeof value === "string") {
    return value.trim();
  }

  return null;
}
