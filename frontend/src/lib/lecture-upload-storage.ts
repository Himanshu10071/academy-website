export type SavedLectureUpload = { lectureId: string; name: string; duration: number; file: File };

async function runStorageTransaction<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>) {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("prince-academy-lecture-uploads", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("pending");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction("pending", mode);
      const request = operation(transaction.objectStore("pending"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export function getSavedLectureUpload(key: string) {
  return runStorageTransaction<SavedLectureUpload | undefined>("readonly", (store) => store.get(key));
}

export function saveLectureUpload(key: string, upload: SavedLectureUpload) {
  return runStorageTransaction("readwrite", (store) => store.put(upload, key));
}

export function clearSavedLectureUpload(key: string) {
  return runStorageTransaction("readwrite", (store) => store.delete(key));
}
