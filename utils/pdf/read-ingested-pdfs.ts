import { readPdfText } from "@/utils/pdf/read-pdf-text";
import { createClaimsClient } from "@/utils/supabase/claims";

const DOCUMENT_BUCKET = "ingested-documents";

export type IngestedPdfText = {
  driveFileId: string;
  fileName: string;
  storagePath: string;
  text: string;
};

export async function readIngestedPdfs(trackingNumber: string) {
  const supabase = createClaimsClient();

  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("ingested_document_files")
    .select("drive_file_id, file_name, storage_path")
    .eq("tracking_number", trackingNumber)
    .order("file_name");

  if (error) {
    throw new Error(error.message);
  }

  const pdfs: IngestedPdfText[] = [];

  for (const file of data ?? []) {
    const downloaded = await supabase.storage.from(DOCUMENT_BUCKET).download(file.storage_path);

    if (downloaded.error || !downloaded.data) {
      throw new Error(downloaded.error?.message ?? "A stored PDF could not be read.");
    }

    const bytes = new Uint8Array(await downloaded.data.arrayBuffer());
    pdfs.push({
      driveFileId: file.drive_file_id,
      fileName: file.file_name,
      storagePath: file.storage_path,
      text: await readPdfText(bytes),
    });
  }

  return pdfs;
}
