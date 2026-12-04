import { createCanvas, loadImage } from "@napi-rs/canvas";
import { createWorker, type Worker } from "tesseract.js";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getDocumentProxy, renderPageAsImage } from "unpdf";
import { extractItemizationCharges } from "@/utils/pdf/extract-itemization-charges";
import { extractStatementDeductions } from "@/utils/pdf/extract-statement-deductions";
import type { PdfCharge } from "@/utils/pdf/extract-pdf-charges";

const PAGE_SCALE = 2;
const AMOUNT_COLUMN_START = 0.72;
const OCR_LANES = 2;

function createOcrLane(amountsOnly: boolean) {
  let queue: Promise<unknown> = Promise.resolve();
  let workerPromise: Promise<Worker> | null = null;

  function worker() {
    workerPromise ??= createWorker("eng", 1, {
      langPath: join(process.cwd(), "node_modules", "@tesseract.js-data", "eng", "4.0.0"),
      gzip: true,
      cachePath: join(tmpdir(), "security-deposit-claims-ocr"),
      errorHandler: () => undefined,
    }).then(async (created) => {
      if (amountsOnly) {
        await created.setParameters({
          tessedit_char_whitelist: "0123456789$(),. ",
        });
      }

      return created;
    });

    return workerPromise;
  }

  return (png: Uint8Array) => {
    const job = queue.then(async () => {
      const ready = await worker();
      const result = await ready.recognize(Buffer.from(png));
      return result.data.text;
    });
    queue = job.then(
      () => undefined,
      () => undefined,
    );
    return job;
  };
}

const amountLanes = Array.from({ length: OCR_LANES }, () => createOcrLane(true));
const pageLanes = Array.from({ length: OCR_LANES }, () => createOcrLane(false));

async function renderPage(pdf: Awaited<ReturnType<typeof getDocumentProxy>>, pageNumber: number) {
  const png = await renderPageAsImage(pdf, pageNumber, {
    scale: PAGE_SCALE,
    canvasImport: () => import("@napi-rs/canvas"),
  });
  const image = await loadImage(png);
  const cropX = Math.floor(image.width * AMOUNT_COLUMN_START);
  const column = createCanvas(image.width - cropX, image.height);
  const columnContext = column.getContext("2d");
  columnContext.fillStyle = "#ffffff";
  columnContext.fillRect(0, 0, column.width, column.height);
  columnContext.drawImage(
    image,
    cropX,
    0,
    image.width - cropX,
    image.height,
    0,
    0,
    column.width,
    column.height,
  );

  return {
    page: png,
    column: await column.encode("png"),
  };
}

const COLUMN_AMOUNT = /^\$?\s*(\d{1,3}(?:,\d{3})*\.\d{2})\s*$/;

function columnAmounts(text: string): PdfCharge[] {
  const amounts = text
    .split("\n")
    .map((line) => COLUMN_AMOUNT.exec(line.trim())?.[1] ?? null)
    .filter((amount): amount is string => amount !== null && amount !== "0.00");

  if (amounts.length < 2) {
    return [];
  }

  const cents = amounts.map((amount) => {
    const [whole, fraction = "0"] = amount.replaceAll(",", "").split(".");
    return Number(whole) * 100 + Number(fraction);
  });
  const total = cents.reduce((sum, amount) => sum + amount, 0);
  const charges = amounts.flatMap((amount, index) => {
    if (cents.length > 2 && cents[index] === total - cents[index]) {
      return [];
    }

    return [
      {
        description: "Charge",
        amount: amount.replaceAll(",", ""),
        included: true as const,
        category: "Charges",
      },
    ];
  });

  return charges.length >= 2 ? charges : [];
}

export async function readScannedPdfCharges(bytes: Uint8Array): Promise<PdfCharge[]> {
  const pdf = await getDocumentProxy(new Uint8Array(bytes));

  try {
    const pages: Array<{ page: Uint8Array; column: Uint8Array }> = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      pages.push(await renderPage(pdf, pageNumber));
    }

    const columns = await Promise.all(
      pages.map((page, index) => amountLanes[index % amountLanes.length](page.column)),
    );
    const itemized = columns.flatMap((text) => extractItemizationCharges(text));

    if (itemized.length > 0) {
      return itemized;
    }

    const pageTexts = await Promise.all(
      pages.map((page, index) => pageLanes[index % pageLanes.length](page.page)),
    );
    const statement = pageTexts
      .map((text) => extractStatementDeductions(text))
      .find((charges) => charges.length > 0);

    if (statement) {
      return statement;
    }

    return columnAmounts(columns.join("\n"));
  } finally {
    await pdf.loadingTask.destroy();
  }
}
