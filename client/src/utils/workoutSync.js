const PREFIX = 'trisis_latihan_tertahan:';
const REJECTED = [400, 404, 413];

/**
 * Menyimpan catatan di HP dulu, baru mengirimnya ke server. Kalau sinyal putus atau aplikasi ditutup,
 * catatannya tetap ada dan dikirim saat flush() berikutnya.
 */
export function createWorkoutSync({ userId, storage, send, onSaved = () => {}, onStatus = () => {} }) {
  const prefix = `${PREFIX}${userId}:`;
  let running = null;

  const waitingKeys = () =>
    Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter((key) => key?.startsWith(prefix));

  async function sendAll() {
    onStatus('saving');
    let rejected = false;
    for (let key = waitingKeys()[0]; key; key = waitingKeys()[0]) {
      const text = storage.getItem(key);
      const draft = JSON.parse(text);
      try {
        const saved = await send(draft);
        if (storage.getItem(key) === text) storage.removeItem(key);
        onSaved(draft, saved);
      } catch (error) {
        if (!REJECTED.includes(error?.status)) {
          onStatus('waiting');
          return;
        }
        rejected = true;
        if (storage.getItem(key) === text) storage.removeItem(key);
      }
    }
    onStatus(rejected ? 'rejected' : 'saved');
  }

  function flush() {
    if (!running && waitingKeys().length === 0) return Promise.resolve();
    running ??= sendAll().finally(() => {
      running = null;
    });
    return running;
  }

  return {
    flush,
    pending: () => waitingKeys().map((key) => JSON.parse(storage.getItem(key))),
    save(draft) {
      storage.setItem(`${prefix}${draft.date}:${draft.sessionName}`, JSON.stringify(draft));
      return flush();
    }
  };
}
