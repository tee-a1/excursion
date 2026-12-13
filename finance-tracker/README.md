# My Finances

A self-hosted, zero-backend personal finance tracker: envelope budgeting (YNAB-style "pots"), transactions, net worth across assets/liabilities, credit card tracking, recurring direct debits, and an end-of-month balance forecast. Pure HTML/CSS/JS, no build step, no server — everything is stored in the browser via `localStorage`.

## Running it

Because the app uses ES modules, open it through a local server rather than `file://`:

```bash
cd finance-tracker
python3 -m http.server 8080
# then open http://localhost:8080
```

Or serve the whole repo root and browse to `/finance-tracker/`.

## How the budgeting model works

This follows zero-based, envelope-style budgeting:

- **To Be Budgeted (TBB)** is unassigned cash: `sum(on-budget account balances) − sum(pot available balances)`. Logging income (an inflow with no pot) raises it; assigning money to a pot moves it out of TBB into that pot.
- **Pots** (categories) roll forward month to month: `available(month) = assigned(month) + activity(month) + available(previous month)`. If you overspend a pot and don't cover it, it carries a negative balance into the next month, which reduces that month's TBB automatically — no separate rollover logic needed, it falls out of the same formula.
- **Credit cards** are just on-budget liability accounts. Spending on one debits the relevant pot exactly like a debit card would; paying the bill is a plain transfer from a cash account to the card account and needs no category.
- **Net worth** is the sum of every account balance — on-budget cash/credit accounts plus off-budget accounts (investments, pension, property, loans, mortgage). Liabilities are stored as negative balances.
- **Forecast** (Dashboard) = current cash balance + upcoming recurring items due this month − a trend-based projection (month-to-date daily average spend × days remaining).

The core math lives in `js/budget-engine.js` as pure functions with a hand-rolled test harness in `js/budget-engine.test.mjs` (`node js/budget-engine.test.mjs`).

## Data

Everything lives in one `localStorage` key. Use **Settings → Download backup** regularly, since clearing browser data or switching browsers loses it otherwise. **Settings → Load sample data** seeds example accounts/pots/transactions to explore the app.

Account types use UK terminology (Current Account, Savings Account, Student Loan, etc.) throughout.
