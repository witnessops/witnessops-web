export function createCheckRateLimit({ now = Date.now, maxEntries = 10000 } = {}) {
  const windows = new Map();
  return (token, question) => {
    const time = now();
    const key = `${token}:${question}`;
    for (const [k, v] of windows) if (time - v.start >= 60000) windows.delete(k);
    let window = windows.get(key);
    if (!window) {
      while (windows.size >= maxEntries) windows.delete(windows.keys().next().value);
      window = { start: time, count: 0 }; windows.set(key, window);
    }
    if (window.count >= 30) return { allowed: false, retryAfter: Math.max(1, Math.ceil((60000 - (time - window.start)) / 1000)) };
    window.count++;
    return { allowed: true };
  };
}
