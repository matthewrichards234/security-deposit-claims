# Security deposit claims

Look up a security deposit claim by tracking number, ingest the PDFs for that number from Google Drive, and show how those charges produce the approved benefit.

## Requirements

- Node.js 22 or newer
- pnpm 12

## Setup

```bash
pnpm install
```

Create `.env.local` in the project root:

```
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SECRET_KEY=
GOOGLE_SERVICE_ACCOUNT_KEY=
GOOGLE_DRIVE_FOLDER_ID=
```

`GOOGLE_SERVICE_ACCOUNT_KEY` is the service account JSON on one line. `GOOGLE_DRIVE_FOLDER_ID` is the Drive folder whose child folders are named by tracking number. Share that folder with the service account as a viewer.

## Run

```bash
pnpm dev
```

Open http://localhost:3000.

Enter a tracking number and choose **Find record**. Choose **Ingest data** to download that number’s PDFs and save the charges. Ingesting a number that is already saved returns “Record already exists.”
