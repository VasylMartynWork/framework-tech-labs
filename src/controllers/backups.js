import { createReadStream } from 'fs';
import { access } from 'fs/promises';
import { constants as fsConstants } from 'fs';
import { getBackupFilePath } from '#utils/file';

/**
 * GET /api/v1/backups/:timestamp - stream gzip backup file
 * Protected by x-api-key via route hook
 */
export async function downloadBackupByTimestamp(request, reply) {
  const { timestamp } = request.params;
  const backupPath = getBackupFilePath(timestamp);

  try {
    await access(backupPath, fsConstants.R_OK);
  } catch {
    return reply.code(404).send({
      error: 'Backup not found',
    });
  }

  reply.header('Content-Type', 'application/gzip');
  reply.header('Content-Disposition', `attachment; filename="${timestamp}.gz"`);

  return reply.send(createReadStream(backupPath));
}
