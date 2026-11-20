const DB_NAME = "kaizen-hod-drafts";
const DB_VERSION = 1;
const STORE_NAME = "drafts";

function openDraftDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, {
          keyPath: "id",
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error("Unable to open draft storage."));
  });
}

export async function saveHODDraft(id, draft) {
  const db = await openDraftDB();

  try {
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");

      transaction.objectStore(STORE_NAME).put({
        id,
        ...draft,
        savedAt: Date.now(),
      });

      transaction.oncomplete = resolve;
      transaction.onerror = () =>
        reject(transaction.error || new Error("Unable to save draft."));
      transaction.onabort = () =>
        reject(transaction.error || new Error("Draft save was interrupted."));
    });
  } finally {
    db.close();
  }
}

export async function loadHODDraft(id) {
  const db = await openDraftDB();

  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(id);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () =>
        reject(request.error || new Error("Unable to load draft."));
    });
  } finally {
    db.close();
  }
}

export async function deleteHODDraft(id) {
  const db = await openDraftDB();

  try {
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");

      transaction.objectStore(STORE_NAME).delete(id);

      transaction.oncomplete = resolve;
      transaction.onerror = () =>
        reject(transaction.error || new Error("Unable to delete draft."));
      transaction.onabort = () =>
        reject(transaction.error || new Error("Draft deletion was interrupted."));
    });
  } finally {
    db.close();
  }
}
// Technician resolution draft helpers
export async function saveTechnicianDraft(id, draft) {
  return saveHODDraft(id, draft);
}

export async function loadTechnicianDraft(id) {
  return loadHODDraft(id);
}

export async function deleteTechnicianDraft(id) {
  return deleteHODDraft(id);
}