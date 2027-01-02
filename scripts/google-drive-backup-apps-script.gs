/**
 * Google Apps Script — Receptor de backups automáticos para Google Drive (2 TB Google AI Pro)
 *
 * Pasos de configuración (una sola vez, 2 minutos):
 * 1. Entrá a https://script.google.com con tu cuenta de Google Pro y tocá "Nuevo proyecto".
 * 2. Pegá este archivo completo y cambiá SECRET_TOKEN por una clave larga inventada por vos.
 * 3. Tocá "Implementar" -> "Nueva implementación" -> Tipo: "Aplicación web":
 *      - Ejecutar como: "Yo" (tu cuenta con los 2 TB)
 *      - Quién tiene acceso: "Cualquier persona" (está protegido por SECRET_TOKEN)
 *    Copiá la URL que termina en /exec.
 * 4. En tu repo de GitHub -> Settings -> Secrets and variables -> Actions, agregá 3 secrets:
 *      - DIRECT_URL            (la misma DIRECT_URL de tu .env)
 *      - GDRIVE_WEBHOOK_URL    (la URL /exec copiada en el paso 3)
 *      - GDRIVE_WEBHOOK_SECRET (la misma clave que pusiste en SECRET_TOKEN)
 */

const FOLDER_NAME = "Backups Comunitarias";
const SECRET_TOKEN = "CAMBIAR_POR_UNA_CLAVE_SECRETA_LARGA";
const RETENTION_DAYS = 90;

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (!data || data.secret !== SECRET_TOKEN) {
      return jsonResponse({ ok: false, error: "Unauthorized" });
    }

    const filename = String(data.filename || "backup.sql.gz").replace(/[^a-zA-Z0-9._-]/g, "_");
    const bytes = Utilities.base64Decode(data.contentBase64);
    const blob = Utilities.newBlob(bytes, "application/gzip", filename);

    const folder = getOrCreateFolder(FOLDER_NAME);
    const file = folder.createFile(blob);

    // Clean up backups older than RETENTION_DAYS
    const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
    const files = folder.getFiles();
    let deleted = 0;
    while (files.hasNext()) {
      const f = files.next();
      if (f.getId() !== file.getId() && f.getDateCreated().getTime() < cutoff) {
        f.setTrashed(true);
        deleted++;
      }
    }

    return jsonResponse({
      ok: true,
      fileId: file.getId(),
      name: file.getName(),
      sizeBytes: bytes.length,
      deletedOld: deleted,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function getOrCreateFolder(name) {
  const iter = DriveApp.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return DriveApp.createFolder(name);
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
