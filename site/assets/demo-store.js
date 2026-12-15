// Only this browser opens the demonstration database. Blobs remain in IndexedDB with their datasets.
import { archiveRecords, isArchiveId } from './demo-archive.js';

const collections = ['datasets', 'assets', 'runs', 'drafts', 'selections', 'reports','controlPlans','liftProjects'];
let connection;
const retiredDatasets = new Set(['demo-order-v1','demo-gsm8k-smoke-v1','demo-gsm8k-v1','demo-perception-test-v1']);
function visibleBrowserRecord(name, row) {
  if (name === 'datasets') return !retiredDatasets.has(row.id);
  if (name !== 'runs') return true;
  const ids = [...(row.datasetIds || []), ...(row.datasets || []).map(set => set.id)];
  return !ids.length || !ids.every(id => retiredDatasets.has(id));
}

function open() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const name = 'bench-public-workspace:' + new URL('../', import.meta.url).pathname;
      const request = indexedDB.open(name, 3);
      request.onupgradeneeded = event => {
        for (const collection of collections) {
          if (!request.result.objectStoreNames.contains(collection))
            request.result.createObjectStore(collection, { keyPath:'id' });
        }
        if (event.oldVersion > 0 && event.oldVersion < 3) {
          request.transaction.objectStore('assets').delete('demo-perception-test-v1-video');
          for (const name of ['datasets','runs']) {
            const store = request.transaction.objectStore(name);
            store.openCursor().onsuccess = event => {
              const cursor = event.target.result;
              if (!cursor) return;
              if (!visibleBrowserRecord(name, cursor.value)) cursor.delete();
              cursor.continue();
            };
          }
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
  // Existing visitors may have extra stores from older releases. Never open them.
  if (![names].flat().every(name => collections.includes(name))) throw Error('此类记录不可用。');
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
    return [...personal.filter(row => visibleBrowserRecord(name, row)), ...archive];
  },
  async get(name, id) {
    if (isArchiveId(name, id)) return (await archiveRecords(name)).find(row => row.id === id);
    const row = await transact(name, 'readonly', tx => tx.objectStore(name).get(id));
    return row && visibleBrowserRecord(name, row) ? row : undefined;
  },
  async updateLiftProject(id, revise) {
    const db = await open();
    return new Promise((resolve,reject) => {
      const tx = db.transaction('liftProjects','readwrite');
      const store = tx.objectStore('liftProjects');
      let result, failure;
      const get = store.get(id);
      get.onsuccess = () => {
        try {
          if (!get.result) throw Error('找不到这个对照项目。');
          result = revise(get.result);
          store.put(result);
        } catch (err) {
          failure = err;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure || tx.error || Error('本次对照记录未保存。'));
    });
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
