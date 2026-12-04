import { google } from "googleapis";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.readonly";

function serviceAccountCredentials() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_KEY?.trim();

  if (raw) {
    try {
      const parsed = JSON.parse(raw) as {
        client_email?: string;
        private_key?: string;
      };

      if (parsed.client_email && parsed.private_key) {
        return {
          client_email: parsed.client_email,
          private_key: parsed.private_key,
        };
      }
    } catch {
      return null;
    }

    return null;
  }

  const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!clientEmail || !privateKey) {
    return null;
  }

  return {
    client_email: clientEmail,
    private_key: privateKey,
  };
}

export function createDriveClient() {
  const credentials = serviceAccountCredentials();

  if (!credentials) {
    return null;
  }

  const auth = new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: [DRIVE_SCOPE],
  });

  return google.drive({ version: "v3", auth });
}

export function driveDocumentsFolderId() {
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim();
  return folderId ? folderId : null;
}

export function driveQueryValue(value: string) {
  return `'${value.replaceAll("'", "\\'")}'`;
}
