import { extractPdfCharges, type PdfCharge } from "@/utils/pdf/extract-pdf-charges";
import { extractSummaryCharges } from "@/utils/pdf/extract-summary-charges";
import { readPdfText } from "@/utils/pdf/read-pdf-text";

const SCAN_LIMIT = 2_000_000;

export async function readPdfCharges(bytes: Uint8Array, fileName = ""): Promise<PdfCharge[]> {
  const name = fileName.toLowerCase();

  if (/lease|agreement|addendum/.test(name)) {
    return [];
  }

  const text = await readPdfText(bytes);

  if (/\bledger\b/.test(name)) {
    return [];
  }

  const dated = extractPdfCharges(text);

  if (dated.length > 0) {
    return dated;
  }

  const summary = extractSummaryCharges(text);

  if (summary.length > 0) {
    return summary;
  }

  const namedScan = /move|invoice|item|statement|calc/.test(name);

  if (text.length === 0 && (bytes.byteLength < SCAN_LIMIT || namedScan)) {
    const { readScannedPdfCharges } = await import("@/utils/pdf/read-scanned-pdf-charges");
    return readScannedPdfCharges(bytes);
  }

  return [];
}
