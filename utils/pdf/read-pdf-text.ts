import { extractText } from "unpdf";

export async function readPdfText(bytes: Uint8Array) {
  const copy = new Uint8Array(bytes);
  const { text } = await extractText(copy, { mergePages: true });
  return text.trim();
}
