/**
 * Sends one at a time. What is asked while one is on its way waits, and of what waits only the newest
 * is sent: a slider pulled across asks a hundred times, and the file it is kept in is written a few.
 * One that a newer one overtook is answered with null.
 */
export function newestOnly<T, R>(send: (one: T) => Promise<R>) {
  type Waiting = {
    one: T;
    told: (answer: R | null) => void;
    failed: (error: unknown) => void;
  };
  let isOnItsWay = false;
  let waits: Waiting | null = null;

  async function go(one: T): Promise<R | null> {
    isOnItsWay = true;
    try {
      const answer = await send(one);
      return waits ? null : answer;
    } finally {
      isOnItsWay = false;
      sendWaiting();
    }
  }
  function sendWaiting(): void {
    const next = waits;
    waits = null;
    if (next) void go(next.one).then(next.told, next.failed);
  }

  return {
    ask(one: T): Promise<R | null> {
      if (!isOnItsWay) return go(one);
      waits?.told(null);
      return new Promise((told, failed) => {
        waits = { one, told, failed };
      });
    },
    /** What waits goes at once: the window closes. */
    hurry: sendWaiting,
  };
}
