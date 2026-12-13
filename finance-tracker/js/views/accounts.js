import { el, formatMoney, addMonths, currentMonthKey, monthLabel } from "../utils.js";
import { computeAllAccountBalances, computeNetWorthBreakdown, computeNetWorthTrend } from "../budget-engine.js";
import { lineChart } from "../charts.js";
import { store } from "../store.js";
import { openModal, formRow, select } from "../components.js";

const ACCOUNT_TYPES = [
  { value: "current", label: "Current Account", kind: "asset", onBudget: true },
  { value: "savings", label: "Savings Account", kind: "asset", onBudget: false },
  { value: "cash", label: "Cash", kind: "asset", onBudget: true },
  { value: "credit_card", label: "Credit Card", kind: "liability", onBudget: true },
  { value: "business", label: "Business Account", kind: "asset", onBudget: false },
  { value: "investment", label: "Investment (e.g. Stocks & Shares ISA)", kind: "asset", onBudget: false },
  { value: "pension", label: "Pension", kind: "asset", onBudget: false },
  { value: "property", label: "Property", kind: "asset", onBudget: false },
  { value: "loan", label: "Loan (e.g. Student Loan)", kind: "liability", onBudget: false },
  { value: "mortgage", label: "Mortgage", kind: "liability", onBudget: false },
  { value: "other_liability", label: "Other liability", kind: "liability", onBudget: false },
];

export function renderAccounts(container) {
  const state = store.state;
  const currency = state.settings.currency;

  container.append(el("div", { class: "page-header" }, [
    el("h2", {}, "Accounts & Net Worth"),
    el("button", { class: "btn", onclick: () => openAccountModal(container) }, "+ Add account"),
  ]));

  const breakdown = computeNetWorthBreakdown(state, undefined, { primaryOnly: true });
  const conservative = computeNetWorthBreakdown(state);
  const hasExcluded = conservative.netWorth !== breakdown.netWorth;
  container.append(el("div", { class: "grid grid-2" }, [
    el("div", { class: "card stat-tile" }, [
      el("div", { class: "label" }, "Net Worth"),
      el("div", { class: `value ${breakdown.netWorth >= 0 ? "positive" : "negative"}` }, formatMoney(breakdown.netWorth, currency)),
      el("div", { class: "sub" }, `${formatMoney(breakdown.assetTotal, currency)} assets − ${formatMoney(-breakdown.liabilityTotal, currency)} liabilities`),
      hasExcluded ? el("div", { class: "sub" }, `${formatMoney(conservative.netWorth, currency)} conservative, including excluded liabilities`) : null,
    ]),
    el("div", { class: "card" }, [
      el("h3", { class: "mt-0" }, "Net worth (12 months)"),
      lineChart(
        computeNetWorthTrend(state, addMonths(currentMonthKey(), -11), currentMonthKey(), { primaryOnly: true }).map((p) => ({ label: monthLabel(p.month).slice(0, 3), value: p.netWorth })),
        { currency, height: 140 }
      ),
    ]),
  ]));

  const balances = computeAllAccountBalances(state);

  container.append(accountsTable(state, "Assets", state.accounts.filter((a) => a.kind === "asset" && !a.archived), balances, currency, container));
  container.append(accountsTable(state, "Liabilities", state.accounts.filter((a) => a.kind === "liability" && !a.archived), balances, currency, container));

  const archived = state.accounts.filter((a) => a.archived);
  if (archived.length) {
    container.append(el("div", { class: "card" }, [
      el("h3", { class: "mt-0" }, "Archived"),
      el("p", { class: "text-dim small" }, archived.map((a) => a.name).join(", ")),
    ]));
  }
}

function accountsTable(state, title, accounts, balances, currency, container) {
  const card = el("div", { class: "card" }, [el("h3", { class: "mt-0" }, title)]);
  if (accounts.length === 0) {
    card.append(el("p", { class: "text-dim small" }, `No ${title.toLowerCase()} yet.`));
    return card;
  }
  const table = el("table", {}, [
    el("thead", {}, el("tr", {}, [el("th", {}, "Account"), el("th", {}, "Type"), el("th", { class: "amount" }, "Balance"), el("th", {}, "")])),
  ]);
  const tbody = el("tbody", {});
  for (const acc of accounts) {
    const balance = balances[acc.id] || 0;
    const typeInfo = ACCOUNT_TYPES.find((t) => t.value === acc.type);
    tbody.append(el("tr", {}, [
      el("td", {}, [
        acc.name,
        acc.onBudget ? el("span", { class: "badge-onbudget" }, "on budget") : null,
        acc.excludeFromPrimaryNetWorth ? el("span", { class: "badge-onbudget", title: "Excluded from the primary net worth figure" }, "excl. net worth") : null,
      ]),
      el("td", {}, typeInfo?.label || acc.type),
      el("td", { class: `amount ${balance < 0 ? "negative" : "positive"}` }, formatMoney(balance, currency)),
      el("td", {}, el("div", { class: "row-actions" }, [
        el("button", { class: "btn secondary small", onclick: () => openAccountModal(container, acc) }, "Edit"),
        el("button", {
          class: "btn secondary small",
          onclick: () => { if (confirm(`Archive "${acc.name}"? Its history is kept.`)) { store.archiveAccount(acc.id); rerender(container); } },
        }, "Archive"),
      ])),
    ]));
  }
  table.append(tbody);
  card.append(table);
  return card;
}

function openAccountModal(container, existing = null) {
  const isEdit = !!existing;
  const nameInput = el("input", { type: "text", placeholder: "e.g. Everyday Current Account", value: existing?.name || "" });
  const typeSelect = select(ACCOUNT_TYPES.map((t) => ({ value: t.value, label: t.label })), existing?.type || "current");
  const balanceInput = el("input", {
    type: "number", step: "0.01",
    value: existing ? existing.startingBalance : "",
    placeholder: "0.00",
  });
  const balanceHint = el("div", { class: "small text-dim" }, "For liabilities, enter the amount owed as a negative number (e.g. -1200).");
  const onBudgetCheckbox = el("input", { type: "checkbox" });
  if (existing ? existing.onBudget : true) onBudgetCheckbox.setAttribute("checked", "checked");
  const excludeCheckbox = el("input", { type: "checkbox" });
  if (existing ? existing.excludeFromPrimaryNetWorth : false) excludeCheckbox.setAttribute("checked", "checked");

  function syncDefaults() {
    if (isEdit) return;
    const typeInfo = ACCOUNT_TYPES.find((t) => t.value === typeSelect.value);
    onBudgetCheckbox.checked = typeInfo.onBudget;
    excludeCheckbox.checked = typeInfo.value === "loan";
  }
  typeSelect.addEventListener("change", syncDefaults);

  const body = el("div", {}, [
    formRow("Account name", nameInput),
    formRow("Type", typeSelect),
    formRow("Starting balance", el("div", {}, [balanceInput, balanceHint])),
    el("div", { class: "form-row" }, [
      el("label", {}, [onBudgetCheckbox, " Track in monthly budget (on-budget)"]),
    ]),
    el("div", { class: "form-row" }, [
      el("label", {}, [excludeCheckbox, " Leave out of the primary Net Worth figure (e.g. Student Loan)"]),
      el("div", { class: "small text-dim" }, "Still counted in the conservative figure shown alongside it."),
    ]),
  ]);

  const close = openModal({
    title: isEdit ? "Edit account" : "Add account",
    body,
    actions: [
      el("button", { class: "btn secondary", onclick: () => close() }, "Cancel"),
      el("button", {
        class: "btn",
        onclick: () => {
          if (!nameInput.value.trim()) return;
          const typeInfo = ACCOUNT_TYPES.find((t) => t.value === typeSelect.value);
          const payload = {
            name: nameInput.value.trim(),
            type: typeSelect.value,
            kind: typeInfo.kind,
            onBudget: onBudgetCheckbox.checked,
            excludeFromPrimaryNetWorth: excludeCheckbox.checked,
            startingBalance: parseFloat(balanceInput.value) || 0,
            startingDate: existing?.startingDate || new Date().toISOString().slice(0, 10),
          };
          if (isEdit) store.updateAccount(existing.id, payload);
          else store.addAccount(payload);
          close();
          rerender(container);
        },
      }, isEdit ? "Save changes" : "Add account"),
    ],
  });
}

function rerender(container) {
  container.innerHTML = "";
  renderAccounts(container);
}
