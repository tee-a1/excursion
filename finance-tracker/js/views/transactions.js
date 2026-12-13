import { el, formatMoney, todayISO } from "../utils.js";
import { store } from "../store.js";
import { openModal, formRow, select, accountOptions, categoryOptionsGrouped } from "../components.js";

let filterAccountId = "";

export function renderTransactions(container) {
  const state = store.state;
  const currency = state.settings.currency;

  container.append(el("div", { class: "page-header" }, [
    el("h2", {}, "Transactions"),
    el("div", { class: "form-inline" }, [
      accountFilter(state, container),
      el("button", { class: "btn", onclick: () => openTransactionModal(container) }, "+ Add transaction"),
    ]),
  ]));

  if (state.accounts.length === 0) {
    container.append(el("div", { class: "card empty-state" }, el("p", {}, "Add an account before logging transactions.")));
    return;
  }

  let list = [...state.transactions].sort((a, b) => (a.date < b.date ? 1 : -1));
  if (filterAccountId) list = list.filter((t) => t.accountId === filterAccountId || t.transferAccountId === filterAccountId);

  const card = el("div", { class: "card" });
  if (list.length === 0) {
    card.append(el("p", { class: "text-dim" }, "No transactions match."));
  } else {
    const table = el("table", {}, [
      el("thead", {}, el("tr", {}, [
        el("th", {}, "Date"), el("th", {}, "Payee"), el("th", {}, "Account"), el("th", {}, "Pot"),
        el("th", { class: "amount" }, "Amount"), el("th", {}, ""),
      ])),
    ]);
    const tbody = el("tbody", {});
    for (const tx of list) {
      const account = state.accounts.find((a) => a.id === tx.accountId);
      const category = state.categories.find((c) => c.id === tx.categoryId);
      const transferTo = state.accounts.find((a) => a.id === tx.transferAccountId);
      const signed = tx.type === "inflow" ? tx.amount : -tx.amount;
      let payeeLabel = tx.payee || "—";
      let potLabel = category ? category.name : tx.type === "transfer" ? "Transfer" : tx.categoryId === null && tx.type === "inflow" ? "Ready to Assign" : "—";
      if (tx.type === "transfer") payeeLabel = `→ ${transferTo?.name || "?"}`;
      tbody.append(el("tr", {}, [
        el("td", {}, tx.date),
        el("td", {}, payeeLabel),
        el("td", {}, account?.name || "—"),
        el("td", {}, potLabel),
        el("td", { class: `amount ${signed < 0 ? "negative" : "positive"}` }, formatMoney(signed, currency)),
        el("td", {}, el("div", { class: "row-actions" }, [
          el("button", { class: "btn secondary small", onclick: () => openTransactionModal(container, tx) }, "Edit"),
          el("button", {
            class: "btn secondary small",
            onclick: () => { if (confirm("Delete this transaction?")) { store.deleteTransaction(tx.id); rerender(container); } },
          }, "Delete"),
        ])),
      ]));
    }
    table.append(tbody);
    card.append(table);
  }
  container.append(card);
}

function accountFilter(state, container) {
  const options = [{ value: "", label: "All accounts" }, ...accountOptions(state)];
  const node = select(options, filterAccountId);
  node.addEventListener("change", () => { filterAccountId = node.value; rerender(container); });
  return node;
}

function openTransactionModal(container, existing = null) {
  const state = store.state;
  const isEdit = !!existing;
  const typeSelect = select(
    [{ value: "outflow", label: "Outflow (expense)" }, { value: "inflow", label: "Inflow (income)" }, { value: "transfer", label: "Transfer between accounts" }],
    existing?.type || "outflow"
  );
  const accountSelect = select(accountOptions(state), existing?.accountId || state.accounts[0]?.id);
  const transferSelect = select(accountOptions(state), existing?.transferAccountId || state.accounts[0]?.id);
  const categorySelect = select(categoryOptionsGrouped(state), existing?.categoryId || "");
  const payeeInput = el("input", { type: "text", placeholder: "e.g. Tesco", value: existing?.payee || "" });
  const amountInput = el("input", { type: "number", step: "0.01", min: "0", placeholder: "0.00", value: existing?.amount ?? "" });
  const dateInput = el("input", { type: "date", value: existing?.date || todayISO() });
  const memoInput = el("input", { type: "text", placeholder: "optional note", value: existing?.memo || "" });

  const transferRow = formRow("To account", transferSelect);
  const payeeRow = formRow("Payee", payeeInput);
  const categoryRow = formRow("Pot", categorySelect);
  function syncVisibility() {
    const isTransfer = typeSelect.value === "transfer";
    const isInflow = typeSelect.value === "inflow";
    transferRow.style.display = isTransfer ? "" : "none";
    payeeRow.style.display = isTransfer ? "none" : "";
    categoryRow.style.display = isTransfer ? "" : "";
    categorySelect.disabled = false;
    if (isInflow) categorySelect.value = "";
  }
  typeSelect.addEventListener("change", syncVisibility);

  const body = el("div", {}, [
    formRow("Type", typeSelect),
    formRow("Date", dateInput),
    formRow("Account", accountSelect),
    transferRow,
    payeeRow,
    categoryRow,
    formRow("Amount", amountInput),
    formRow("Memo", memoInput),
  ]);
  syncVisibility();

  const close = openModal({
    title: isEdit ? "Edit transaction" : "Add transaction",
    body,
    actions: [
      ...(isEdit ? [el("button", {
        class: "btn danger",
        onclick: () => { store.deleteTransaction(existing.id); close(); rerender(container); },
      }, "Delete")] : []),
      el("button", { class: "btn secondary", onclick: () => close() }, "Cancel"),
      el("button", {
        class: "btn",
        onclick: () => {
          const amount = parseFloat(amountInput.value);
          if (!amount || amount <= 0) return;
          const payload = {
            date: dateInput.value,
            accountId: accountSelect.value,
            type: typeSelect.value,
            amount,
            payee: typeSelect.value === "transfer" ? "" : payeeInput.value.trim(),
            categoryId: typeSelect.value === "inflow" ? null : (categorySelect.value || null),
            transferAccountId: typeSelect.value === "transfer" ? transferSelect.value : null,
            memo: memoInput.value.trim(),
          };
          if (isEdit) store.updateTransaction(existing.id, payload);
          else store.addTransaction(payload);
          close();
          rerender(container);
        },
      }, isEdit ? "Save changes" : "Add transaction"),
    ],
  });
}

function rerender(container) {
  container.innerHTML = "";
  renderTransactions(container);
}
