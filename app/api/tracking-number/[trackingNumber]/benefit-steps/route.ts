import { benefitSteps } from "@/utils/benefit-steps";
import { formatCents } from "@/utils/format-cents";
import type { BenefitCharge } from "@/utils/is-benefit-steps";
import { parseCurrencyCents } from "@/utils/parse-currency-cents";
import { createClaimsClient } from "@/utils/supabase/claims";
import { trackingNumberError } from "@/utils/tracking-number";

const MAX_INT8 = BigInt("9223372036854775807");

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ trackingNumber: string }> },
) {
  const { trackingNumber } = await params;

  if (trackingNumberError(trackingNumber) || BigInt(trackingNumber) > MAX_INT8) {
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

  const claim = await supabase
    .from("security_deposit_claims")
    .select("*")
    .eq("Tracking Number", trackingNumber)
    .maybeSingle();

  if (claim.error) {
    console.error(claim.error.message);
    return Response.json({ error: "The claim lookup failed." }, { status: 500 });
  }

  if (!claim.data) {
    return Response.json(
      { error: "No claim was found for that tracking number." },
      { status: 404 },
    );
  }

  const document = await supabase
    .from("ingested_documents")
    .select("*", { count: "exact", head: true })
    .eq("tracking_number", trackingNumber);

  if (document.error) {
    console.error(document.error.message);
    return Response.json({ error: "The benefit steps could not be loaded." }, { status: 500 });
  }

  let chargeTotalCents: number | null = null;
  const charges: BenefitCharge[] = [];

  if (document.count) {
    chargeTotalCents = 0;
    let from = 0;

    while (true) {
      const pageResult = await supabase
        .from("ingested_document_charges")
        .select("description, amount")
        .eq("tracking_number", trackingNumber)
        .eq("included", true)
        .order("id", { ascending: true })
        .range(from, from + 999);

      if (pageResult.error) {
        console.error(pageResult.error.message);
        return Response.json({ error: "The benefit steps could not be loaded." }, { status: 500 });
      }

      const page = pageResult.data ?? [];

      for (const charge of page) {
        const cents = parseCurrencyCents(charge.amount);

        if (cents === null || typeof charge.description !== "string") {
          return Response.json({ error: "The benefit steps could not be loaded." }, { status: 500 });
        }

        chargeTotalCents += cents;
        charges.push({
          description: charge.description,
          amount: formatCents(cents),
        });
      }

      if (page.length < 1000) {
        break;
      }

      from += 1000;
    }
  }

  return Response.json({
    steps: benefitSteps({
      chargeTotalCents,
      maxBenefitCents: parseCurrencyCents(claim.data["Max Benefit"]),
      approvedBenefitCents: parseCurrencyCents(claim.data["Approved Benefit Amount"]),
    }),
    charges,
  });
}
