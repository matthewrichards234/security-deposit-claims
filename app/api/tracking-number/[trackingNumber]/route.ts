import { dropDuplicateCharges } from "@/utils/drop-duplicate-charges";
import { createDriveClient, driveDocumentsFolderId } from "@/utils/google/drive";
import { downloadDriveFile } from "@/utils/google/download-drive-file";
import { findTrackingNumberFolder } from "@/utils/google/find-tracking-number-folder";
import { listFolderPdfs } from "@/utils/google/list-folder-pdfs";
import { mapWithConcurrency } from "@/utils/map-with-concurrency";
import { readPdfCharges } from "@/utils/pdf/read-pdf-charges";
import { createClaimsClient } from "@/utils/supabase/claims";
import { trackingNumberError } from "@/utils/tracking-number";

const MAX_INT8 = BigInt("9223372036854775807");
const MAX_PDF_BYTES = 25 * 1024 * 1024;
const DOCUMENT_BUCKET = "ingested-documents";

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
    .from("security_deposit_claims")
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
  const drive = createDriveClient();
  const parentId = driveDocumentsFolderId();

  if (!supabase || !drive || !parentId) {
    return Response.json(
      { error: "Document ingest is not configured." },
      { status: 500 },
    );
  }

  const claim = await supabase
    .from("security_deposit_claims")
    .select("*", { count: "exact", head: true })
    .eq("Tracking Number", trackingNumber);

  if (claim.error) {
    console.error(claim.error.message);
    return Response.json({ error: "The ingest failed." }, { status: 500 });
  }

  if (!claim.count) {
    return Response.json(
      { error: "No claim was found for that tracking number." },
      { status: 404 },
    );
  }

  const existing = await supabase
    .from("ingested_documents")
    .select("*", { count: "exact", head: true })
    .eq("tracking_number", trackingNumber);

  if (existing.error) {
    console.error(existing.error.message);
    return Response.json({ error: "The ingest failed." }, { status: 500 });
  }

  if (existing.count) {
    return Response.json({ error: "Record already exists." }, { status: 409 });
  }

  try {
    const folderId = await findTrackingNumberFolder(drive, parentId, trackingNumber);

    if (!folderId) {
      return Response.json(
        { error: "No documents were found for that tracking number." },
        { status: 404 },
      );
    }

    const pdfs = await listFolderPdfs(drive, folderId);

    if (pdfs.length === 0) {
      return Response.json(
        { error: "No documents were found for that tracking number." },
        { status: 404 },
      );
    }

    if (pdfs.some((file) => file.size !== null && file.size > MAX_PDF_BYTES)) {
      return Response.json(
        { error: "A document is too large to ingest." },
        { status: 413 },
      );
    }

    const uploaded: string[] = [];
    let documentInserted = false;

    try {
      const rows = await mapWithConcurrency(pdfs, 4, async (file) => {
        const bytes = await downloadDriveFile(drive, file.id);

        if (bytes.byteLength > MAX_PDF_BYTES) {
          throw new Error("A document is too large to ingest.");
        }

        if (bytes.byteLength === 0) {
          throw new Error("Drive returned a document that could not be read.");
        }

        const storagePath = `${trackingNumber}/${file.id}.pdf`;
        const [charges] = await Promise.all([
          readPdfCharges(bytes, file.name),
          (async () => {
            const { error } = await supabase.storage.from(DOCUMENT_BUCKET).upload(storagePath, bytes, {
              contentType: "application/pdf",
              upsert: false,
            });

            if (error) {
              throw new Error(error.message);
            }

            uploaded.push(storagePath);
          })(),
        ]);

        return {
          tracking_number: trackingNumber,
          drive_file_id: file.id,
          file_name: file.name,
          storage_path: storagePath,
          charges,
        };
      });

      dropDuplicateCharges(rows);

      if (rows.some((row) => !/notice/i.test(row.file_name) && row.charges.length > 0)) {
        const noticeCents = rows.reduce((sum, row) => {
          if (!/notice/i.test(row.file_name)) {
            return sum;
          }

          return sum + row.charges.reduce((chargeSum, charge) => chargeSum + Math.round(Number(charge.amount) * 100), 0);
        }, 0);
        const otherCents = rows.reduce((sum, row) => {
          if (/notice/i.test(row.file_name)) {
            return sum;
          }

          return sum + row.charges.reduce((chargeSum, charge) => chargeSum + Math.round(Number(charge.amount) * 100), 0);
        }, 0);
        const keepNotice = noticeCents >= otherCents * 2;

        for (const row of rows) {
          if (keepNotice && !/notice/i.test(row.file_name)) {
            row.charges = [];
          }

          if (!keepNotice && /notice/i.test(row.file_name)) {
            row.charges = [];
          }
        }
      }

      if (rows.every((row) => row.charges.length === 0)) {
        throw new Error("No charges were found in the documents.");
      }

      const { error: documentError } = await supabase
        .from("ingested_documents")
        .insert({ tracking_number: trackingNumber });

      if (documentError?.code === "23505") {
        await removeUploadedDocuments(supabase, uploaded);
        return Response.json({ error: "Record already exists." }, { status: 409 });
      }

      if (documentError) {
        throw new Error(documentError.message);
      }

      documentInserted = true;

      const fileRows = rows.map(({ charges: _charges, ...file }) => file);
      const { data: insertedFiles, error: fileError } = await supabase
        .from("ingested_document_files")
        .insert(fileRows)
        .select("id, drive_file_id");

      if (fileError) {
        throw new Error(fileError.message);
      }

      const fileIds = new Map((insertedFiles ?? []).map((file) => [file.drive_file_id, file.id]));
      const chargeRows = rows.flatMap((row) => {
        const fileId = fileIds.get(row.drive_file_id);

        if (!fileId) {
          throw new Error("A stored PDF could not be matched to its charges.");
        }

        return row.charges.map((charge) => ({
          tracking_number: trackingNumber,
          ingested_document_file_id: fileId,
          description: charge.description,
          amount: charge.amount,
          included: charge.included,
          category: charge.category,
        }));
      });
      const { error: chargeError } = await supabase.from("ingested_document_charges").insert(chargeRows);

      if (chargeError) {
        throw new Error(chargeError.message);
      }

      return Response.json(
        {
          ok: true,
          charges: rows.reduce((count, row) => count + row.charges.length, 0),
        },
        { status: 201 },
      );
    } catch (error) {
      if (documentInserted) {
        await supabase.from("ingested_documents").delete().eq("tracking_number", trackingNumber);
      }

      await removeUploadedDocuments(supabase, uploaded);
      const message = error instanceof Error ? error.message : "";

      if (message === "A document is too large to ingest.") {
        return Response.json({ error: message }, { status: 413 });
      }

      if (message === "No charges were found in the documents.") {
        return Response.json({ error: message }, { status: 422 });
      }

      console.error(message || "The ingest failed.");
      return Response.json({ error: "The ingest failed." }, { status: 500 });
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : "The ingest failed.");
    return Response.json({ error: "The ingest failed." }, { status: 500 });
  }
}

async function removeUploadedDocuments(
  supabase: NonNullable<ReturnType<typeof createClaimsClient>>,
  paths: string[],
) {
  if (paths.length === 0) {
    return;
  }

  const { error } = await supabase.storage.from(DOCUMENT_BUCKET).remove(paths);

  if (error) {
    console.error(error.message);
  }
}
