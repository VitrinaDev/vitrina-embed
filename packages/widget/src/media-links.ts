// The addresses of a conversation's photos and files last an hour, and a chat
// can stay open longer. This remembers when each message was read, and reads it
// again before an old address is used or when a photo does not load.

import { isLocalId, type HistoryOutcome, type WidgetMessage, type WidgetMessageDto } from './transport';

/** Older than this, an address is asked for again before it is opened. */
export const LINK_STALE_MS = 50 * 60_000;
/** How long a tap waits for the new address before it opens the one it has. */
const OPEN_WAIT_MS = 8_000;
/** A read that takes longer has failed: the ones behind it must not wait for it. */
const READ_WAIT_MS = 15_000;

/** `m0` = the first of `mediaUrls`; `f0` = the first of `files`. */
export type MediaSlot = string;

export function slotUrl(row: WidgetMessage | undefined, slot: MediaSlot): string | undefined {
  const i = Number(slot.slice(1));
  return slot[0] === 'f' ? row?.files?.[i]?.url : row?.mediaUrls?.[i];
}

export interface MediaLinksHost {
  row(id: string): WidgetMessage | undefined;
  read(since: string): Promise<HistoryOutcome>;
  /** Rows read again: keep their new addresses. */
  renewed(rows: WidgetMessageDto[]): void;
  /** Paint this message's photos again (one of them is gone). */
  repaint(id: string): void;
}

export interface MediaLinks {
  received(rows: WidgetMessageDto[]): void;
  /** The address to open once it arrives; null = the one on screen still works. */
  open(id: string, slot: MediaSlot): Promise<string | undefined> | null;
  failed(id: string, slot: MediaSlot): Promise<void>;
  loaded(id: string, slot: MediaSlot): void;
  isGone(id: string, slot: MediaSlot): boolean;
}

export function createMediaLinks(host: MediaLinksHost): MediaLinks {
  const readAt = new Map<string, number>();
  const readCount = new Map<string, number>();
  /** Photos that failed, by message, while it is being read again. */
  const failing = new Map<string, Set<MediaSlot>>();
  /** Photos given a new address that has not loaded yet. */
  const retried = new Set<string>();
  const gone = new Set<string>();
  let queue: Promise<unknown> = Promise.resolve();
  let failures = 0;

  function received(rows: WidgetMessageDto[]): void {
    for (const row of rows) {
      const id = String(row.id);
      readAt.set(id, Date.now());
      readCount.set(id, (readCount.get(id) ?? 0) + 1);
    }
  }

  /**
   * Read the message again. One read at a time: it brings the later messages
   * too, so several old photos on screen cost one request, not one each. A read
   * that fails answers for all that were waiting behind it.
   * False = the read failed.
   */
  function renew(id: string, answered?: () => void): Promise<boolean> {
    const before = readCount.get(id);
    const failuresBefore = failures;
    const run = queue.then(async () => {
      if (failures !== failuresBefore) return false;
      if (readCount.get(id) !== before) {
        answered?.();
        return true;
      }
      const row = host.row(id);
      if (!row) return false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<HistoryOutcome>((done) => {
        timer = setTimeout(() => done({ ok: false, status: null }), READ_WAIT_MS);
      });
      const res = await Promise.race([host.read(row.createdAt), late]);
      clearTimeout(timer);
      if (!res.ok) {
        failures += 1;
        return false;
      }
      const known = res.messages.filter((m) => host.row(String(m.id)));
      received(known);
      // Before the new addresses reach the page: a photo may fail at once.
      answered?.();
      host.renewed(known);
      return true;
    });
    queue = run.catch(() => undefined);
    return run.catch(() => false);
  }

  return {
    received,

    open(id, slot) {
      const row = host.row(id);
      if (!row || isLocalId(row.id)) return null;
      if (Date.now() - (readAt.get(id) ?? 0) < LINK_STALE_MS) return null;
      const wait = new Promise<void>((done) => {
        setTimeout(done, OPEN_WAIT_MS);
      });
      return Promise.race([renew(id), wait]).then(() => slotUrl(host.row(id), slot));
    },

    /**
     * A photo did not load. Its message is read again; if the photo fails with
     * that new address too, it no longer exists. Never a loop: only a photo that
     * did load in between is asked for again.
     */
    async failed(id, slot) {
      const row = host.row(id);
      if (!row || isLocalId(row.id)) return;
      const photo = `${id}|${slot}`;
      if (retried.delete(photo)) {
        gone.add(photo);
        host.repaint(id);
        return;
      }
      // One read answers for every photo of the message that failed meanwhile.
      const waiting = failing.get(id);
      if (waiting) {
        waiting.add(slot);
        return;
      }
      const slots = new Set([slot]);
      failing.set(id, slots);
      const before = readCount.get(id);
      const answered = await renew(id, () => {
        for (const s of slots) retried.add(`${id}|${s}`);
      });
      failing.delete(id);
      // No connection says nothing about the photo: the next paint may ask.
      if (!answered) return;
      const unknown = readCount.get(id) === before;
      for (const s of slots) {
        if (unknown || !slotUrl(host.row(id), s)) gone.add(`${id}|${s}`);
      }
      host.repaint(id);
    },

    loaded(id, slot) {
      retried.delete(`${id}|${slot}`);
    },

    isGone: (id, slot) => gone.has(`${id}|${slot}`),
  };
}
