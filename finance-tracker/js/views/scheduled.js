import { el, formatMoney, todayISO } from "../utils.js";
import { store } from "../store.js";
import { openModal, formRow, select, accountOptions, categoryOptionsGrouped } from "../components.js";

export function renderScheduled(container) {
  const state = store.state;
  const currency = state.settings.currency;

  container.append(el("div", { class: "page-header" }, [
    el("h2", {}, "Direct Debits & Recurring"),
    el("button", { class: "btn", onclick: () => openScheduledModal(container) }, "+ Add recurring item"),
  ]));

  container.append(el("div", { class: "card" }, [
    el("h3", { class: "mt-0" }, "How this feeds the forecast"),
    el("p", { class: "text-dim small" }, "Items due before the end of the month are added to your forecasted balance on the Dashboard, alongside a trend-based estimate of remaining discretionary spending."),
  ]));

  const card = el("div", { class: "card" });
  if (state.scheduled.length === 0) {
    card.append(el("p", { class: "text-dim" }, "No recurring items yet. Add your rent, phone bill, subscriptions, or salary."));
  } else {
    const table = el("table", {}, [
      el("thead", {}, el("tr", {}, [
        el("th", {}, "Name"), el("th", {}, "Next date"), el("th", {}, "Frequency"), el("th", {}, "Account"),
        el("th", { class: "amount" }, "Amount"), el("th", {}, ""),
      ])),
    ]);
    const tbody = el("tbody", {});
    for (const s of [...state.scheduled].sort((a, b) => (a.nextDate < b.nextDate ? -1 : 1))) {
      const account = state.accounts.find((a) => a.id === s.accountId);
      const signed = s.type === "inflow" ? s.amount : -s.amount;
      tbody.append(el("tr", {}, [
        el("td", {}, s.name),
        el("td", {}, s.nextDate),
        el("td", {}, s.frequency),
        el("td", {}, account?.name || "—"),
        el("td", { class: `amount ${signed < 0 ? "negative" : "positive"}` }, formatMoney(signed, currency)),
        el("td", {}, el("div", { class: "row-actions" }, [
          el("button", { class: "btn secondary small", onclick: () => openScheduledModal(container, s) }, "Edit"),
          el("button", {
            class: "btn secondary small",
            onclick: () => { if (confirm(`Delete "${s.name}"?`)) { store.deleteScheduled(s.id); rerender(container); } },
          }, "Delete"),
        ])),
      ]));
    }
    table.append(tbody);
    card.append(table);
  }
  container.append(card);
}

function openScheduledModal(container, existing = null) {
  const state = store.state;
  const isEdit = !!existing;
  const nameInput = el("input", { type: "text", placeholder: "e.g. Rent", value: existing?.name || "" });
  const typeSelect = select([{ value: "outflow", label: "Outflow" }, { value: "inflow", label: "Inflow" }], existing?.type || "outflow");
  const accountSelect = select(accountOptions(state), existing?.accountId || state.accounts[0]?.id);
  const categorySelect = select(categoryOptionsGrouped(state), existing?.categoryId || "");
  const amountInput = el("input", { type: "number", step: "0.01", min: "0", value: existing?.amount ?? "" });
  const frequencySelect = select(
    [{ value: "weekly", label: "Weekly" }, { value: "monthly", label: "Monthly" }, { value: "yearly", label: "Yearly" }],
    existing?.frequency || "monthly"
  );
  const dateInput = el("input", { type: "date", value: existing?.nextDate || todayISO() });

  const body = el("div", {}, [
    formRow("Name", nameInput),
    formRow("Type", typeSelect),
    formRow("Account", accountSelect),
    formRow("Pot (optional)", categorySelect),
    formRow("Amount", amountInput),
    formRow("Frequency", frequencySelect),
    formRow("Next date", dateInput),
  ]);

  const close = openModal({
    title: isEdit ? "Edit recurring item" : "Add recurring item",
    body,
    actions: [
      ...(isEdit ? [el("button", { class: "btn danger", onclick: () => { store.deleteScheduled(existing.id); close(); rerender(container); } }, "Delete")] : []),
      el("button", { class: "btn secondary", onclick: () => close() }, "Cancel"),
      el("button", {
        class: "btn",
        onclick: () => {
          const amount = parseFloat(amountInput.value);
          if (!nameInput.value.trim() || !amount || amount <= 0) return;
          const payload = {
            name: nameInput.value.trim(),
            type: typeSelect.value,
            accountId: accountSelect.value,
            categoryId: categorySelect.value || null,
            amount,
            frequency: frequencySelect.value,
            nextDate: dateInput.value,
          };
          if (isEdit) store.updateScheduled(existing.id, payload);
          else store.addScheduled(payload);
          close();
          rerender(container);
        },
      }, isEdit ? "Save changes" : "Add item"),
    ],
  });
}

function rerender(container) {
  container.innerHTML = "";
  renderScheduled(container);
}
