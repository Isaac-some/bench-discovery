// Only this browser opens the demonstration database. Blobs remain in IndexedDB with their datasets.
import { ocrAsset } from './demo-ocr.js';
import { archiveRecords, isArchiveId } from './demo-archive.js';

const collections = ['datasets', 'assets', 'models', 'runs', 'drafts', 'selections', 'reports','controlPlans'];
let connection;

function open() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const name = 'bench-public-workspace:' + new URL('../', import.meta.url).pathname;
      const request = indexedDB.open(name, 2);
      request.onupgradeneeded = () => {
        for (const collection of collections) {
          if (!request.result.objectStoreNames.contains(collection))
            request.result.createObjectStore(collection, { keyPath:'id' });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          connection = null;
        };
        resolve(db);
      };
      request.onerror = () => reject(new Error('此浏览器无法打开本地存储。请允许此站保存数据后再试。'));
    }).catch((error) => {
      connection = null;
      throw error;
    });
  }
  return connection;
}

async function transact(names, mode, operation) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(names, mode);
    const request = operation(transaction);
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onabort = () =>
      reject(transaction.error || new Error('本地数据未保存，请检查浏览器可用空间。'));
  });
}

export const demoStore = {
  async list(name) {
    const [personal, archive] = await Promise.all([
      transact(name, 'readonly', tx => tx.objectStore(name).getAll()), archiveRecords(name),
    ]);
    return [...personal, ...archive];
  },
  async get(name, id) {
    if (name === 'assets' && id.startsWith('ocr-shot-')) return ocrAsset(id);
    if (isArchiveId(name, id)) return (await archiveRecords(name)).find(row => row.id === id);
    return transact(name, 'readonly', tx => tx.objectStore(name).get(id));
  },
  put: (name, row) => transact(name, 'readwrite', (tx) => tx.objectStore(name).put(row)),
  remove: (name, id) => transact(name, 'readwrite', (tx) => tx.objectStore(name).delete(id)),
  putAll(entries) {
    if (!entries.length) return Promise.resolve();
    return transact([...new Set(entries.map(([name]) => name))], 'readwrite', (tx) => {
      for (const [name, record] of entries) tx.objectStore(name).put(record);
    });
  },
};
