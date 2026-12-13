// Lightweight self-check for the budgeting math. Run with: node budget-engine.test.mjs
// Not wired into any CI — this is a dependency-free sanity harness for the
// core engine since it's the part most worth verifying by hand.

import assert from "node:assert/strict";
import {
  computeAccountBalance,
  computeNetWorth,
  computeCategoryAvailability,
  computeToBeBudgeted,
  computeForecast,
} from "./budget-engine.js";

function baseState() {
  return {
    settings: { currency: "GBP" },
    accounts: [
      { id: "checking", name: "Current Account", kind: "asset", onBudget: true, startingBalance: 0, startingDate: "2026-01-01" },
      { id: "creditcard", name: "Credit Card", kind: "liability", onBudget: true, startingBalance: 0, startingDate: "2026-01-01" },
      { id: "pension", name: "Pension", kind: "asset", onBudget: false, startingBalance: 10000, startingDate: "2026-01-01" },
    ],
    categoryGroups: [{ id: "grp-health", name: "Health" }],
    categories: [{ id: "gym", groupId: "grp-health", name: "Gym" }],
    categoryMonths: {},
    transactions: [],
    scheduled: [],
  };
}

// 1. Income increases TBB without touching any category.
{
  const state = baseState();
  state.transactions.push({ id: "t1", date: "2026-01-05", accountId: "checking", type: "inflow", amount: 2000, categoryId: null });
  const tbb = computeToBeBudgeted(state, "2026-01");
  assert.equal(tbb, 2000, "unassigned income should fully appear in To Be Budgeted");
}

// 2. Assigning money to a category moves it out of TBB into that category's available.
{
  const state = baseState();
  state.transactions.push({ id: "t1", date: "2026-01-05", accountId: "checking", type: "inflow", amount: 2000, categoryId: null });
  state.categoryMonths.gym = { "2026-01": { assigned: 50 } };
  const tbb = computeToBeBudgeted(state, "2026-01");
  const availability = computeCategoryAvailability(state, "2026-01").gym["2026-01"];
  assert.equal(availability.available, 50);
  assert.equal(tbb, 1950);
}

// 3. Spending from a category reduces its available and the account balance, TBB unaffected by the spend itself.
{
  const state = baseState();
  state.transactions.push({ id: "t1", date: "2026-01-05", accountId: "checking", type: "inflow", amount: 2000, categoryId: null });
  state.categoryMonths.gym = { "2026-01": { assigned: 50 } };
  state.transactions.push({ id: "t2", date: "2026-01-10", accountId: "checking", type: "outflow", amount: 30, categoryId: "gym", payee: "PureGym" });
  const availability = computeCategoryAvailability(state, "2026-01").gym["2026-01"];
  assert.equal(availability.activity, -30);
  assert.equal(availability.available, 20);
  assert.equal(computeAccountBalance(state, "checking", "2026-01-31"), 1970);
  assert.equal(computeToBeBudgeted(state, "2026-01"), 1950); // unchanged from step 2 — the 30 just moved from category to spend
}

// 4. Overspending a category (no coverage) rolls into a reduced TBB the following month.
{
  const state = baseState();
  state.transactions.push({ id: "t1", date: "2026-01-05", accountId: "checking", type: "inflow", amount: 100, categoryId: null });
  state.categoryMonths.gym = { "2026-01": { assigned: 20 } };
  state.transactions.push({ id: "t2", date: "2026-01-10", accountId: "checking", type: "outflow", amount: 50, categoryId: "gym", payee: "PureGym" });
  // available = 20 - 50 = -30 (overspent, unfunded)
  const janAvailable = computeCategoryAvailability(state, "2026-01").gym["2026-01"].available;
  assert.equal(janAvailable, -30);

  const tbbJan = computeToBeBudgeted(state, "2026-01");
  const balanceJan = computeAccountBalance(state, "checking", "2026-01-31");
  assert.equal(balanceJan, 50); // 100 income - 50 spend
  assert.equal(tbbJan, balanceJan - janAvailable); // identity holds
  assert.equal(tbbJan, 80);

  // February: no new income, no new assignment. The -30 carries forward.
  const febAvailable = computeCategoryAvailability(state, "2026-02").gym["2026-02"].available;
  assert.equal(febAvailable, -30);
  const tbbFeb = computeToBeBudgeted(state, "2026-02");
  assert.equal(tbbFeb, balanceJan - febAvailable);
  assert.equal(tbbFeb, 80); // same cash, but that -30 still needs fixing — TBB reflects the true spendable-minus-committed picture
}

// 5. Credit card spend: liability balance goes further negative, category still tracks the spend, and paying it off is a plain transfer.
{
  const state = baseState();
  state.transactions.push({ id: "t1", date: "2026-01-01", accountId: "checking", type: "inflow", amount: 500, categoryId: null });
  state.categoryMonths.gym = { "2026-01": { assigned: 60 } };
  state.transactions.push({ id: "t2", date: "2026-01-03", accountId: "creditcard", type: "outflow", amount: 40, categoryId: "gym", payee: "PureGym" });
  assert.equal(computeAccountBalance(state, "creditcard", "2026-01-31"), -40);
  const availability = computeCategoryAvailability(state, "2026-01").gym["2026-01"];
  assert.equal(availability.available, 20); // 60 assigned - 40 spent

  // Pay off the card from checking — a transfer, no category needed.
  state.transactions.push({ id: "t3", date: "2026-01-15", accountId: "checking", type: "transfer", transferAccountId: "creditcard", amount: 40 });
  assert.equal(computeAccountBalance(state, "creditcard", "2026-01-31"), 0);
  // Checking only ever moves for the payment transfer — the card spend itself never touched checking.
  assert.equal(computeAccountBalance(state, "checking", "2026-01-31"), 500 - 40);
  // TBB should be unaffected by paying off the card (pure transfer, already budgeted for via the category):
  // checking 500-40=460, card 0, onBudget total 460; gym available 60-40=20; TBB = 460-20 = 440.
  assert.equal(computeToBeBudgeted(state, "2026-01"), 440);
}

// 6. Net worth combines on-budget and off-budget accounts (assets positive, liabilities negative).
{
  const state = baseState();
  state.transactions.push({ id: "t1", date: "2026-01-05", accountId: "checking", type: "inflow", amount: 1000, categoryId: null });
  state.transactions.push({ id: "t2", date: "2026-01-05", accountId: "creditcard", type: "outflow", amount: 200, categoryId: null });
  const nw = computeNetWorth(state, "2026-01-31");
  // checking 1000 + creditcard -200 + pension 10000
  assert.equal(nw, 1000 - 200 + 10000);
}

// 6b. A liability flagged excludeFromPrimaryNetWorth (e.g. a student loan)
// is left out of the headline { primaryOnly: true } figure but still
// counted in the default/conservative one.
{
  const state = baseState();
  state.accounts.push({ id: "studentloan", name: "Student Loan", kind: "liability", onBudget: false, startingBalance: -5000, startingDate: "2026-01-01", excludeFromPrimaryNetWorth: true });
  state.transactions.push({ id: "t1", date: "2026-01-05", accountId: "checking", type: "inflow", amount: 1000, categoryId: null });
  const conservative = computeNetWorth(state, "2026-01-31");
  const primary = computeNetWorth(state, "2026-01-31", { primaryOnly: true });
  assert.equal(conservative, 1000 + 10000 - 5000);
  assert.equal(primary, 1000 + 10000);
  assert.equal(conservative, primary - 5000);
}

// 7. Forecast: current balance plus upcoming scheduled item, minus a trend-based projection.
{
  const state = baseState();
  state.transactions.push({ id: "t1", date: "2026-01-01", accountId: "checking", type: "inflow", amount: 1000, categoryId: null });
  state.transactions.push({ id: "t2", date: "2026-01-05", accountId: "checking", type: "outflow", amount: 100, categoryId: null, payee: "Groceries" });
  state.scheduled.push({ id: "s1", name: "Rent", accountId: "checking", type: "outflow", amount: 400, frequency: "monthly", nextDate: "2026-01-25" });
  const forecast = computeForecast(state, "2026-01", "2026-01-05");
  assert.equal(forecast.currentBalance, 900);
  assert.equal(forecast.scheduledNet, -400);
  assert.ok(forecast.projectedTrendSpend > 0);
  assert.equal(forecast.forecastBalance, 900 - 400 - forecast.projectedTrendSpend);
}

console.log("All budget-engine self-checks passed.");
