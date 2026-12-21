// Exportar / importar backup em JSON.
import { migrate, SCHEMA } from './store.js';

export const BACKUP_FORMAT = 'app-ingles-backup';

export function makeBackup(state, now = new Date()) {
  return {
    format: BACKUP_FORMAT,
    version: SCHEMA,
    exportedAt: now.toISOString(),
    state,
  };
}

export function backupToText(state, now = new Date()) {
  return JSON.stringify(makeBackup({ ...state, lastBackupAt: now.toISOString() }, now), null, 1);
}

export function backupFileName(now = new Date()) {
  const d = now.toISOString().slice(0, 10);
  return `backup-app-ingles-${d}.json`;
}

// Lê o texto de um arquivo de backup. Lança Error com mensagem em português se algo estiver errado.
export function parseBackup(text) {
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('Esse arquivo não é um JSON válido.');
  }
  if (!obj || obj.format !== BACKUP_FORMAT) throw new Error('Esse arquivo não é um backup deste app.');
  if (typeof obj.version !== 'number' || obj.version > SCHEMA) throw new Error('Esse backup é de uma versão mais nova do app. Atualize o app e tente de novo.');
  if (!obj.state || typeof obj.state !== 'object') throw new Error('O backup está vazio ou incompleto.');
  return migrate(obj.state);
}
