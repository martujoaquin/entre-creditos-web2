// Retry-After accepts either a delay in seconds or an HTTP date.
export function retryDeadline(value, now = Date.now()) {
  const text = String(value ?? '').trim();
  if (/^\d+$/.test(text)) {
    const seconds = Number(text);
    if (Number.isSafeInteger(seconds) && seconds <= 2147483) return now + seconds * 1000;
  } else if (/^[A-Za-z]{3},|^[A-Za-z]+,|^[A-Za-z]{3} [A-Za-z]{3} /.test(text)) {
    const date = Date.parse(text);
    if (Number.isFinite(date)) return Math.max(now, date);
  }
  return now + 60_000;
}

export function retryClock(deadline, now) {
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}
