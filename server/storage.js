import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
const dbPath = path.join(dataDir, 'chats.json');

let writeQueue = Promise.resolve();

async function ensureFile() {
  await mkdir(dataDir, { recursive: true });
  try {
    await readFile(dbPath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      await writeFile(dbPath, JSON.stringify({ chats: {} }, null, 2));
      return;
    }
    throw error;
  }
}

export async function readDb() {
  await ensureFile();
  const raw = await readFile(dbPath, 'utf8');
  return JSON.parse(raw || '{"chats":{}}');
}

export async function writeDb(db) {
  await ensureFile();
  writeQueue = writeQueue.then(() => writeFile(dbPath, JSON.stringify(db, null, 2)));
  return writeQueue;
}

export async function getMessages(roleId) {
  const db = await readDb();
  return db.chats[roleId]?.messages ?? [];
}

export async function saveMessages(roleId, messages) {
  const db = await readDb();
  db.chats[roleId] = {
    updatedAt: new Date().toISOString(),
    messages
  };
  await writeDb(db);
  return db.chats[roleId];
}

export async function clearMessages(roleId) {
  const db = await readDb();
  delete db.chats[roleId];
  await writeDb(db);
}
