import { extractPdfCharges, type PdfCharge } from "@/utils/pdf/extract-pdf-charges";
import { readPdfText } from "@/utils/pdf/read-pdf-text";
import { readScannedPdfCharges } from "@/utils/pdf/read-scanned-pdf-charges";

export async function readPdfCharges(bytes: Uint8Array): Promise<PdfCharge[]> {
  const text = await readPdfText(bytes);
  const charges = extractPdfCharges(text);

  if (charges.length > 0 || text.length > 0) {
    return charges;
  }

  return readScannedPdfCharges(bytes);
}
