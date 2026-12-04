import type { drive_v3 } from "googleapis";
import { driveQueryValue } from "@/utils/google/drive";

export async function findTrackingNumberFolder(
  drive: drive_v3.Drive,
  parentId: string,
  trackingNumber: string,
) {
  const listed = await drive.files.list({
    q: [
      `${driveQueryValue(parentId)} in parents`,
      "mimeType = 'application/vnd.google-apps.folder'",
      `name = ${driveQueryValue(trackingNumber)}`,
      "trashed = false",
    ].join(" and "),
    fields: "files(id)",
    pageSize: 2,
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });
  const folders = (listed.data.files ?? []).flatMap((file) =>
    file.id ? [file.id] : [],
  );

  if (folders.length === 0) {
    return null;
  }

  if (folders.length > 1) {
    throw new Error("More than one Drive folder matches that tracking number.");
  }

  return folders[0];
}
