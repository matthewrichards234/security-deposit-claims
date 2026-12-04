import fs from "node:fs";
import { createClaimsClient } from "../utils/supabase/claims.ts";

const BUCKET = "ingested-documents";

function loadSupabaseEnv() {
  const text = fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8");

  for (const key of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY"]) {
    const line = text.split("\n").find((entry) => entry.startsWith(`${key}=`));

    if (!line) {
      throw new Error(`${key} is missing.`);
    }

    process.env[key] = line.slice(key.length + 1).trim().replace(/^['"]|['"]$/g, "");
  }
}

async function storedPdfPaths(supabase: NonNullable<ReturnType<typeof createClaimsClient>>) {
  const paths: string[] = [];
  const root = await supabase.storage.from(BUCKET).list("", { limit: 1000 });

  if (root.error) {
    throw new Error(root.error.message);
  }

  for (const folder of root.data ?? []) {
    const nested = await supabase.storage.from(BUCKET).list(folder.name, { limit: 1000 });

    if (nested.error) {
      throw new Error(nested.error.message);
    }

    for (const file of nested.data ?? []) {
      if (file.id) {
        paths.push(`${folder.name}/${file.name}`);
      }
    }
  }

  return paths;
}

loadSupabaseEnv();

const supabase = createClaimsClient();

if (!supabase) {
  throw new Error("Document ingest is not configured.");
}

const paths = await storedPdfPaths(supabase);

if (paths.length > 0) {
  const removed = await supabase.storage.from(BUCKET).remove(paths);

  if (removed.error) {
    throw new Error(removed.error.message);
  }
}

const documents = await supabase
  .from("ingested_documents")
  .delete({ count: "exact" })
  .not("tracking_number", "is", null);

if (documents.error) {
  throw new Error(documents.error.message);
}

console.log(`Removed ${paths.length} stored PDFs.`);
console.log(`Removed ${documents.count ?? 0} ingested documents.`);
