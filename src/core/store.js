/**
 * ছোট ও নিরপেক্ষ স্টেট স্টোর — সাবস্ক্রিপশন ভিত্তিক।
 * রিরেন্ডার অপ্টিমাইজেশনের জন্য কলব্যাকে পূর্ববর্তী স্টেটসহ ডাকা হয়।
 */

export function createStore(initialState) {
  let state = initialState;
  const listeners = new Set();

  function notify(prev) {
    listeners.forEach((listener) => {
      try {
        listener(state, prev);
      } catch (error) {
        console.error('[store] listener error', error);
      }
    });
  }

  return {
    get state() {
      return state;
    },
    /** পজিশনাল/মার্জ আপডেট */
    set(patch) {
      const prev = state;
      state = typeof patch === 'function' ? patch(state) : { ...state, ...patch };
      notify(prev);
    },
    /** ইমিউটেবল ট্রানজিশন */
    update(fn) {
      const prev = state;
      const next = fn(state);
      if (next === state) return;
      state = next;
      notify(prev);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** শেষ অবস্থা অনুযায়ী ডেরাইভড মান */
    select(selector) {
      return selector(state);
    },
  };
}

/** দ্রুত শ্যালো তুলনা */
export function shallowEqual(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((key) => a[key] === b[key]);
}
