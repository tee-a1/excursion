// Pure calculation functions — no DOM, no storage. Kept isolated so the
// budgeting math (the part most worth getting right) can be unit tested
// with plain node and reused by any view.

import { monthKey, addMonths, endOfMonth, todayISO, daysInMonth } from "./utils.js";

// Signed effect of a transaction on a given account's balance.
function accountEffect(tx, accountId) {
  if (tx.accountId === accountId) {
    if (tx.type === "inflow") return tx.amount;
    if (tx.type === "outflow") return -tx.amount;
    if (tx.type === "transfer") return -tx.amount; // leaving this account
  }
  if (tx.type === "transfer" && tx.transferAccountId === accountId) {
    return tx.amount; // arriving into this account
  }
  return 0;
}

export function computeAccountBalance(state, accountId, asOfDate = "9999-12-31") {
  const account = state.accounts.find((a) => a.id === accountId);
  if (!account) return 0;
  let balance = account.startingBalance || 0;
  for (const tx of state.transactions) {
    if (tx.date > asOfDate) continue;
    balance += accountEffect(tx, accountId);
  }
  return balance;
}

export function computeAllAccountBalances(state, asOfDate = "9999-12-31") {
  const map = {};
  for (const acc of state.accounts) map[acc.id] = computeAccountBalance(state, acc.id, asOfDate);
  return map;
}

// Net worth = sum of every account balance (assets positive, liabilities
// stored/negative). Includes off-budget accounts (investments, property,
// pension, loans, mortgage) as well as on-budget cash/credit accounts.
//
// Some liabilities (typically a student loan) are commonly excluded from a
// person's everyday "net worth" headline and only shown in a separate,
// more conservative figure. Pass { primaryOnly: true } to compute that
// headline figure instead of the full/conservative one.
function netWorthAccounts(state, { primaryOnly = false } = {}) {
  return state.accounts
    .filter((a) => !a.archived)
    .filter((a) => !primaryOnly || !a.excludeFromPrimaryNetWorth);
}

export function computeNetWorth(state, asOfDate = "9999-12-31", opts = {}) {
  return netWorthAccounts(state, opts)
    .reduce((sum, a) => sum + computeAccountBalance(state, a.id, asOfDate), 0);
}

export function computeNetWorthBreakdown(state, asOfDate = "9999-12-31", opts = {}) {
  const accounts = netWorthAccounts(state, opts);
  const assets = accounts.filter((a) => a.kind === "asset");
  const liabilities = accounts.filter((a) => a.kind === "liability");
  const assetTotal = assets.reduce((s, a) => s + computeAccountBalance(state, a.id, asOfDate), 0);
  const liabilityTotal = liabilities.reduce((s, a) => s + computeAccountBalance(state, a.id, asOfDate), 0);
  return {
    assets,
    liabilities,
    assetTotal,
    liabilityTotal, // negative number (or zero)
    netWorth: assetTotal + liabilityTotal,
  };
}

// Monthly net worth trend across a range of months (inclusive).
export function computeNetWorthTrend(state, fromMonth, toMonth, opts = {}) {
  const points = [];
  let m = fromMonth;
  while (m <= toMonth) {
    points.push({ month: m, netWorth: computeNetWorth(state, endOfMonth(m), opts) });
    m = addMonths(m, 1);
  }
  return points;
}

function categoryActivityEffect(tx, categoryId) {
  if (tx.categoryId !== categoryId) return 0;
  if (tx.type === "inflow") return tx.amount;
  if (tx.type === "outflow") return -tx.amount;
  if (tx.type === "transfer") return -tx.amount; // categorized transfer out to off-budget account
  return 0;
}

function earliestMonth(state) {
  const months = [];
  for (const tx of state.transactions) months.push(monthKey(tx.date));
  for (const acc of state.accounts) if (acc.startingDate) months.push(monthKey(acc.startingDate));
  for (const catId of Object.keys(state.categoryMonths)) {
    for (const m of Object.keys(state.categoryMonths[catId])) months.push(m);
  }
  if (months.length === 0) return monthKey(todayISO());
  return months.sort()[0];
}

// Returns { [categoryId]: { [month]: { assigned, activity, available } } }
// computed sequentially from the earliest known month through uptoMonth so
// that overspending (negative available) correctly rolls forward.
export function computeCategoryAvailability(state, uptoMonth) {
  const start = earliestMonth(state);
  const months = [];
  let m = start <= uptoMonth ? start : uptoMonth;
  while (m <= uptoMonth) {
    months.push(m);
    m = addMonths(m, 1);
  }

  const result = {};
  for (const cat of state.categories) {
    result[cat.id] = {};
    let carry = 0;
    for (const month of months) {
      const assigned = state.categoryMonths[cat.id]?.[month]?.assigned || 0;
      const activity = state.transactions
        .filter((tx) => monthKey(tx.date) === month)
        .reduce((sum, tx) => sum + categoryActivityEffect(tx, cat.id), 0);
      const available = assigned + activity + carry;
      result[cat.id][month] = { assigned, activity, available };
      carry = available;
    }
  }
  return result;
}

export function computeCategoryAvailabilityForMonth(state, categoryId, month) {
  const all = computeCategoryAvailability(state, month);
  return all[categoryId]?.[month] || { assigned: 0, activity: 0, available: 0 };
}

// "To Be Budgeted": on-budget account balances minus everything already
// earmarked into categories. This single identity also handles overspend
// rollover automatically — an unfunded overspend eats into cash today, and
// showing the category still negative next month is what reduces next
// month's Ready-to-Assign, exactly like YNAB.
export function computeToBeBudgeted(state, month) {
  const onBudgetBalance = state.accounts
    .filter((a) => a.onBudget && !a.archived)
    .reduce((sum, a) => sum + computeAccountBalance(state, a.id, endOfMonth(month)), 0);

  const availability = computeCategoryAvailability(state, month);
  const assignedTotal = Object.values(availability).reduce((sum, byMonth) => sum + (byMonth[month]?.available || 0), 0);

  return onBudgetBalance - assignedTotal;
}

// --- Forecast: projected end-of-month balance ---
// balance today + net of scheduled items still due this month - projected
// additional discretionary spend based on the month-to-date daily average.
export function computeForecast(state, month = monthKey(todayISO()), today = todayISO()) {
  const cashAccounts = state.accounts.filter((a) => a.onBudget && a.kind === "asset" && !a.archived);
  const currentBalance = cashAccounts.reduce((s, a) => s + computeAccountBalance(state, a.id, today), 0);

  const monthEnd = endOfMonth(month);
  const upcoming = state.scheduled.filter((s) => s.nextDate > today && s.nextDate <= monthEnd);
  let scheduledNet = 0;
  const upcomingItems = [];
  for (const s of upcoming) {
    const touchesCash = cashAccounts.some((a) => a.id === s.accountId) || cashAccounts.some((a) => a.id === s.transferAccountId);
    if (!touchesCash) continue;
    let effect = 0;
    if (s.type === "inflow") effect = s.amount;
    else if (s.type === "outflow") effect = -s.amount;
    else if (s.type === "transfer") {
      if (cashAccounts.some((a) => a.id === s.transferAccountId)) effect = s.amount;
      else effect = -s.amount;
    }
    scheduledNet += effect;
    upcomingItems.push({ ...s, effect });
  }

  const dayOfMonth = Number(today.slice(8, 10));
  const totalDays = daysInMonth(month);
  const daysRemaining = Math.max(totalDays - dayOfMonth, 0);
  const monthStart = `${month}-01`;

  const monthToDateSpend = state.transactions
    .filter((tx) => tx.date >= monthStart && tx.date <= today && tx.type === "outflow")
    .filter((tx) => cashAccounts.some((a) => a.id === tx.accountId))
    .filter((tx) => !state.scheduled.some((s) => s.categoryId && s.categoryId === tx.categoryId && s.amount === tx.amount && tx.date === s.nextDate))
    .reduce((sum, tx) => sum + tx.amount, 0);

  const dailyAverage = dayOfMonth > 0 ? monthToDateSpend / dayOfMonth : 0;
  const projectedTrendSpend = dailyAverage * daysRemaining;

  return {
    currentBalance,
    scheduledNet,
    upcomingItems,
    projectedTrendSpend,
    daysRemaining,
    forecastBalance: currentBalance + scheduledNet - projectedTrendSpend,
  };
}

export function categorySpendTrend(state, categoryId, monthsBack = 6, uptoMonth = monthKey(todayISO())) {
  const points = [];
  let m = addMonths(uptoMonth, -(monthsBack - 1));
  while (m <= uptoMonth) {
    const availability = computeCategoryAvailability(state, m)[categoryId]?.[m];
    points.push({ month: m, activity: availability ? -availability.activity : 0, assigned: availability?.assigned || 0 });
    m = addMonths(m, 1);
  }
  return points;
}
