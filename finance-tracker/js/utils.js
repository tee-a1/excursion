// Small shared helpers: ids, dates, currency formatting.

export function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function monthKey(dateStr) {
  return dateStr.slice(0, 7); // 'YYYY-MM'
}

export function currentMonthKey() {
  return monthKey(todayISO());
}

export function addMonths(monthStr, delta) {
  const [y, m] = monthStr.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(monthStr) {
  const [y, m] = monthStr.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1, 1));
  return d.toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
}

export function daysInMonth(monthStr) {
  const [y, m] = monthStr.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function endOfMonth(monthStr) {
  return `${monthStr}-${String(daysInMonth(monthStr)).padStart(2, "0")}`;
}

export function startOfMonth(monthStr) {
  return `${monthStr}-01`;
}

// Compares two 'YYYY-MM-DD' or 'YYYY-MM' strings lexicographically (safe for ISO format).
export function dateLte(a, b) {
  return a <= b;
}

const CURRENCY_SYMBOLS = { GBP: "£", USD: "$", EUR: "€" };

export function formatMoney(amount, currency = "GBP") {
  const symbol = CURRENCY_SYMBOLS[currency] || "£";
  const negative = amount < 0;
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${negative ? "-" : ""}${symbol}${formatted}`;
}

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else if (key === "html") node.innerHTML = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else if (value !== undefined && value !== null) node.setAttribute(key, value);
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}
