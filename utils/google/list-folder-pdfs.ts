import type { drive_v3 } from "googleapis";
import { driveQueryValue } from "@/utils/google/drive";

export type DrivePdf = {
  id: string;
  name: string;
  size: number | null;
};

export async function listFolderPdfs(drive: drive_v3.Drive, folderId: string) {
  const files: DrivePdf[] = [];
  let pageToken: string | undefined;

  do {
    const listed = await drive.files.list({
      q: [
        `${driveQueryValue(folderId)} in parents`,
        "mimeType = 'application/pdf'",
        "trashed = false",
      ].join(" and "),
      fields: "nextPageToken, files(id, name, size)",
      pageSize: 100,
      pageToken,
      orderBy: "name",
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });

    for (const file of listed.data.files ?? []) {
      if (!file.id) {
        continue;
      }

      const size = file.size === undefined || file.size === null ? null : Number(file.size);
      files.push({
        id: file.id,
        name: file.name?.trim() || `${file.id}.pdf`,
        size: size !== null && Number.isFinite(size) ? size : null,
      });
    }

    pageToken = listed.data.nextPageToken ?? undefined;
  } while (pageToken);

  return files;
}
