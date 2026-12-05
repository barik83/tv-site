/**
 * নিরাপদ localStorage র‍্যাপার — ক্র্যাশ/কোয়োটা এরর হ্যান্ডলি।
 */

export function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (error) {
    console.warn(`[storage] পড়তে ব্যর্থ: ${key}`, error);
    return fallback;
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn(`[storage] লিখতে ব্যর্থ: ${key}`, error);
    return false;
  }
}

export function removeKey(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* উপেক্ষা */
  }
}

/** দেখার ইতিহাস — সর্বোচ্চ সীমা বজায় রেখে প্রথমে পড়া ও আপডেট */
export function pushHistory(list, entry, limit) {
  const rest = list.filter((item) => item.url !== entry.url);
  return [entry, ...rest].slice(0, limit);
}
