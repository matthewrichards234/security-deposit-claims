import type { drive_v3 } from "googleapis";

export async function downloadDriveFile(drive: drive_v3.Drive, fileId: string) {
  const response = await drive.files.get(
    { fileId, alt: "media", supportsAllDrives: true },
    { responseType: "arraybuffer" },
  );
  const data = response.data;

  if (data instanceof ArrayBuffer) {
    return new Uint8Array(data);
  }

  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }

  throw new Error("Drive returned a document that could not be read.");
}
