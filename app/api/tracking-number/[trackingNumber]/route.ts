import { createDriveClient, driveDocumentsFolderId } from "@/utils/google/drive";
import { downloadDriveFile } from "@/utils/google/download-drive-file";
import { findTrackingNumberFolder } from "@/utils/google/find-tracking-number-folder";
import { listFolderPdfs } from "@/utils/google/list-folder-pdfs";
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
    .from("security-deposit-claims")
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
    const rows: {
      tracking_number: string;
      drive_file_id: string;
      file_name: string;
      storage_path: string;
    }[] = [];

    try {
      for (const file of pdfs) {
        const bytes = await downloadDriveFile(drive, file.id);

        if (bytes.byteLength > MAX_PDF_BYTES) {
          throw new Error("A document is too large to ingest.");
        }

        if (bytes.byteLength === 0) {
          throw new Error("Drive returned a document that could not be read.");
        }

        const storagePath = `${trackingNumber}/${file.id}.pdf`;
        const { error } = await supabase.storage.from(DOCUMENT_BUCKET).upload(storagePath, bytes, {
          contentType: "application/pdf",
          upsert: false,
        });

        if (error) {
          throw new Error(error.message);
        }

        uploaded.push(storagePath);
        rows.push({
          tracking_number: trackingNumber,
          drive_file_id: file.id,
          file_name: file.name,
          storage_path: storagePath,
        });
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

      const { error: fileError } = await supabase.from("ingested_document_files").insert(rows);

      if (fileError) {
        await supabase.from("ingested_documents").delete().eq("tracking_number", trackingNumber);
        throw new Error(fileError.message);
      }
    } catch (error) {
      await removeUploadedDocuments(supabase, uploaded);
      const message = error instanceof Error ? error.message : "";

      if (message === "A document is too large to ingest.") {
        return Response.json({ error: message }, { status: 413 });
      }

      console.error(message || "The ingest failed.");
      return Response.json({ error: "The ingest failed." }, { status: 500 });
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : "The ingest failed.");
    return Response.json({ error: "The ingest failed." }, { status: 500 });
  }

  return Response.json({ ok: true }, { status: 201 });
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
