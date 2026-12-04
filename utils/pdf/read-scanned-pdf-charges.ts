import { createCanvas, DOMMatrix, Path2D } from "@napi-rs/canvas";
import { createWorker, type Worker } from "tesseract.js";
import { createRequire } from "node:module";
import { existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { extractItemizationCharges } from "@/utils/pdf/extract-itemization-charges";
import type { PdfCharge } from "@/utils/pdf/extract-pdf-charges";

const PAGE_SCALE = 2;
const AMOUNT_COLUMN_START = 0.72;
const OCR_LANES = 2;

function packageRoot(name: string) {
  const direct = join(process.cwd(), "node_modules", name);

  if (existsSync(join(direct, "package.json"))) {
    return direct;
  }

  const store = join(process.cwd(), "node_modules/.pnpm");

  if (existsSync(store)) {
    const prefix = `${name.replace("/", "+")}@`;

    for (const entry of readdirSync(store)) {
      if (!entry.startsWith(prefix)) {
        continue;
      }

      const directory = join(store, entry, "node_modules", name);

      if (existsSync(join(directory, "package.json"))) {
        return directory;
      }
    }
  }

  const bases = [import.meta.url, pathToFileURL(join(process.cwd(), "package.json")).href];
  let lastError: unknown;

  for (const base of bases) {
    try {
      return dirname(createRequire(base).resolve(`${name}/package.json`));
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
}

function pdfjsDirectory() {
  return packageRoot("pdfjs-dist");
}

globalThis.DOMMatrix = DOMMatrix as typeof globalThis.DOMMatrix;

if (typeof globalThis.Path2D === "undefined") {
  globalThis.Path2D = Path2D as typeof globalThis.Path2D;
}

function createOcrLane() {
  let queue: Promise<unknown> = Promise.resolve();
  let workerPromise: Promise<Worker> | null = null;

  function worker() {
    workerPromise ??= createWorker("eng", 1, {
      langPath: join(packageRoot("@tesseract.js-data/eng"), "4.0.0"),
      gzip: true,
      cachePath: join(tmpdir(), "security-deposit-claims-ocr"),
      errorHandler: () => undefined,
    }).then(async (created) => {
      await created.setParameters({
        tessedit_char_whitelist: "0123456789$(),. ",
      });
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

const ocrLanes = Array.from({ length: OCR_LANES }, () => createOcrLane());

async function renderAmountColumn(pdf: Awaited<ReturnType<typeof getDocument>["promise"]>, pageNumber: number) {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale: PAGE_SCALE });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({
    canvas: canvas as unknown as HTMLCanvasElement,
    viewport,
  }).promise;

  const cropX = Math.floor(canvas.width * AMOUNT_COLUMN_START);
  const column = createCanvas(canvas.width - cropX, canvas.height);
  const columnContext = column.getContext("2d");
  columnContext.fillStyle = "#ffffff";
  columnContext.fillRect(0, 0, column.width, column.height);
  columnContext.drawImage(
    canvas,
    cropX,
    0,
    canvas.width - cropX,
    canvas.height,
    0,
    0,
    canvas.width - cropX,
    canvas.height,
  );

  return column.encode("png");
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
  const pdfjsRoot = pdfjsDirectory();
  const task = getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: false,
    standardFontDataUrl: `${join(pdfjsRoot, "standard_fonts")}/`,
    cMapUrl: `${join(pdfjsRoot, "cmaps")}/`,
    cMapPacked: true,
    wasmUrl: `${join(pdfjsRoot, "wasm")}/`,
  });
  const pdf = await task.promise;

  try {
    const columns: Uint8Array[] = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      columns.push(await renderAmountColumn(pdf, pageNumber));
    }

    const texts = await Promise.all(
      columns.map((column, index) => ocrLanes[index % ocrLanes.length](column)),
    );
    const itemized = texts.flatMap((text) => extractItemizationCharges(text));

    if (itemized.length > 0) {
      return itemized;
    }

    return columnAmounts(texts.join("\n"));
  } finally {
    await task.destroy();
  }
}
