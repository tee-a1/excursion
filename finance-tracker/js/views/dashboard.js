import { el, formatMoney, currentMonthKey, addMonths, monthLabel, todayISO } from "../utils.js";
import {
  computeNetWorth,
  computeNetWorthTrend,
  computeToBeBudgeted,
  computeCategoryAvailability,
  computeForecast,
} from "../budget-engine.js";
import { lineChart, progressBar } from "../charts.js";
import { store } from "../store.js";
import { buildSampleState } from "../seed.js";

export function renderDashboard(container) {
  const state = store.state;
  const currency = state.settings.currency;

  if (state.accounts.length === 0) {
    container.append(
      el("div", { class: "card empty-state" }, [
        el("h3", {}, "Welcome to your finance tracker"),
        el("p", {}, "Add your first account to get started, or load sample data to see how everything fits together."),
        el("div", { class: "form-inline", style: "justify-content:center" }, [
          el("a", { class: "btn", href: "#/accounts" }, "Add an account"),
          el("button", {
            class: "btn secondary",
            onclick: () => {
              store.replaceState(buildSampleState(currentMonthKey()));
              location.hash = "#/dashboard";
              location.reload();
            },
          }, "Load sample data"),
        ]),
      ])
    );
    return;
  }

  const month = currentMonthKey();
  const netWorth = computeNetWorth(state, undefined, { primaryOnly: true });
  const netWorthConservative = computeNetWorth(state);
  const hasExcluded = netWorthConservative !== netWorth;
  const trendStart = addMonths(month, -11);
  const trend = computeNetWorthTrend(state, trendStart, month, { primaryOnly: true });
  const priorNetWorth = trend.length > 1 ? trend[trend.length - 2].netWorth : netWorth;
  const netWorthDelta = netWorth - priorNetWorth;

  const tbb = computeToBeBudgeted(state, month);
  const forecast = computeForecast(state, month, todayISO());

  const deltaClass = netWorthDelta >= 0 ? "amount-positive" : "amount-negative";
  const hero = el("div", { class: "hero" }, [
    el("div", {}, [
      el("div", { class: "hero-label" }, "Net Worth"),
      el("div", { class: "hero-figure" }, formatMoney(netWorth, currency)),
      el("div", { class: "hero-delta" }, [
        el("span", { class: deltaClass }, `${netWorthDelta >= 0 ? "+" : ""}${formatMoney(netWorthDelta, currency)}`),
        " vs last month",
      ]),
      hasExcluded ? el("div", { class: "hero-delta" }, `${formatMoney(netWorthConservative, currency)} conservative, including excluded liabilities`) : null,
    ]),
    el("div", { class: "hero-spark" }, lineChart(
      trend.map((p) => ({ label: monthLabel(p.month), value: p.netWorth })),
      { currency, width: 320, height: 64, sparkline: true }
    )),
  ]);
  container.append(hero);

  const top = el("div", { class: "grid grid-2", style: "margin-top:14px" }, [
    statTile("To Be Budgeted", tbb, currency, tbb < 0 ? "You've assigned more than you have" : "Ready to assign to your pots"),
    statTile("Forecasted End-of-Month Balance", forecast.forecastBalance, currency, `${forecast.daysRemaining} days remaining`),
  ]);
  container.append(top);

  const chartCard = el("div", { class: "card", style: "margin-top:14px" }, [
    el("h3", { class: "mt-0" }, "Net worth over time"),
    lineChart(trend.map((p) => ({ label: monthLabel(p.month).slice(0, 3), value: p.netWorth })), { currency }),
  ]);
  container.append(chartCard);

  container.append(budgetOverviewCard(state, month, currency));
  container.append(forecastCard(forecast, currency));
  container.append(recentTransactionsCard(state, currency));
}

function statTile(label, value, currency, sub) {
  const cls = value > 0 ? "positive" : value < 0 ? "negative" : "";
  return el("div", { class: "card stat-tile" }, [
    el("div", { class: "label" }, label),
    el("div", { class: `value ${cls}` }, formatMoney(value, currency)),
    el("div", { class: "sub" }, sub),
  ]);
}

function budgetOverviewCard(state, month, currency) {
  const availability = computeCategoryAvailability(state, month);
  const card = el("div", { class: "card" }, [
    el("div", { class: "page-header", style: "margin-bottom:8px" }, [
      el("h3", { class: "mt-0" }, `This month's spending vs budget`),
      el("a", { href: "#/budget", class: "btn secondary small" }, "Open budget"),
    ]),
  ]);
  const sortedGroups = [...state.categoryGroups].sort((a, b) => a.order - b.order);
  for (const group of sortedGroups) {
    const cats = state.categories.filter((c) => c.groupId === group.id);
    if (cats.length === 0) continue;
    card.append(el("div", { class: "category-group-title" }, group.name));
    for (const cat of cats) {
      const a = availability[cat.id]?.[month] || { assigned: 0, activity: 0, available: 0 };
      const spent = -a.activity;
      const row = el("div", { style: "margin-bottom:10px" }, [
        el("div", { style: "display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px" }, [
          el("span", {}, cat.name),
          el("span", { class: "text-dim" }, `${formatMoney(spent, currency)} of ${formatMoney(a.assigned, currency)}`),
        ]),
        progressBar(spent, a.assigned, { currency }),
      ]);
      card.append(row);
    }
  }
  return card;
}

function forecastCard(forecast, currency) {
  const card = el("div", { class: "card" }, [
    el("div", { class: "page-header", style: "margin-bottom:8px" }, [
      el("h3", { class: "mt-0" }, "End-of-month forecast"),
      el("a", { href: "#/scheduled", class: "btn secondary small" }, "Manage direct debits"),
    ]),
  ]);
  const rows = [
    ["Current cash balance", forecast.currentBalance],
    ["Upcoming direct debits / income", forecast.scheduledNet],
    ["Projected additional spend (trend-based)", -forecast.projectedTrendSpend],
  ];
  const table = el("table", {}, [
    el("tbody", {}, rows.map(([label, amt]) => el("tr", {}, [
      el("td", {}, label),
      el("td", { class: `amount ${amt < 0 ? "negative" : ""}` }, formatMoney(amt, currency)),
    ]))),
  ]);
  card.append(table);
  card.append(el("div", { style: "margin-top:10px;font-weight:700;display:flex;justify-content:space-between" }, [
    el("span", {}, "Forecasted balance"),
    el("span", {}, formatMoney(forecast.forecastBalance, currency)),
  ]));
  if (forecast.upcomingItems.length) {
    card.append(el("div", { class: "small text-dim", style: "margin-top:10px" }, `Includes: ${forecast.upcomingItems.map((i) => i.name).join(", ")}`));
  }
  return card;
}

function recentTransactionsCard(state, currency) {
  const recent = [...state.transactions].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 6);
  const card = el("div", { class: "card" }, [
    el("div", { class: "page-header", style: "margin-bottom:8px" }, [
      el("h3", { class: "mt-0" }, "Recent transactions"),
      el("a", { href: "#/transactions", class: "btn secondary small" }, "View all"),
    ]),
  ]);
  if (recent.length === 0) {
    card.append(el("p", { class: "text-dim" }, "No transactions yet."));
    return card;
  }
  const table = el("table", {}, [
    el("thead", {}, el("tr", {}, [el("th", {}, "Date"), el("th", {}, "Payee"), el("th", {}, "Account"), el("th", { class: "amount" }, "Amount")])),
    el("tbody", {}, recent.map((tx) => {
      const account = state.accounts.find((a) => a.id === tx.accountId);
      const signed = tx.type === "outflow" || (tx.type === "transfer") ? -tx.amount : tx.amount;
      return el("tr", {}, [
        el("td", {}, tx.date),
        el("td", {}, tx.payee || (tx.type === "transfer" ? "Transfer" : "—")),
        el("td", {}, account?.name || "—"),
        el("td", { class: `amount ${signed < 0 ? "negative" : "positive"}` }, formatMoney(signed, currency)),
      ]);
    })),
  ]);
  card.append(table);
  return card;
}
