import { el, formatMoney, addMonths, monthLabel } from "../utils.js";
import { computeCategoryAvailability, computeToBeBudgeted } from "../budget-engine.js";
import { progressBar } from "../charts.js";
import { store } from "../store.js";
import { openModal, formRow } from "../components.js";

let viewMonth = null;

export function renderBudget(container, params = {}) {
  const state = store.state;
  const currency = state.settings.currency;
  if (!viewMonth) viewMonth = params.month || currentDefaultMonth();

  const header = el("div", { class: "page-header" }, [
    el("h2", {}, "Budget"),
    el("div", { class: "month-nav" }, [
      el("button", { onclick: () => { viewMonth = addMonths(viewMonth, -1); rerender(container); } }, "‹"),
      el("span", { class: "month-label" }, monthLabel(viewMonth)),
      el("button", { onclick: () => { viewMonth = addMonths(viewMonth, 1); rerender(container); } }, "›"),
    ]),
  ]);
  container.append(header);

  if (state.categories.length === 0) {
    container.append(el("div", { class: "card empty-state" }, [
      el("p", {}, "No pots yet. Create category groups and pots to start budgeting."),
      el("a", { class: "btn", href: "#/accounts" }, "Set up accounts first"),
    ]));
  }

  const tbb = computeToBeBudgeted(state, viewMonth);
  const tbbClass = tbb > 0 ? "positive" : tbb < 0 ? "negative" : "zero";
  container.append(el("div", { class: `tbb-banner ${tbbClass}` }, [
    el("div", {}, [
      el("div", { class: "label" }, "To Be Budgeted"),
      el("div", { class: "amount" }, formatMoney(tbb, currency)),
    ]),
    el("button", { class: "btn secondary", onclick: () => openAddGroupModal(container) }, "+ Category group"),
  ]));

  const availability = computeCategoryAvailability(state, viewMonth);
  const sortedGroups = [...state.categoryGroups].sort((a, b) => a.order - b.order);

  for (const group of sortedGroups) {
    const cats = state.categories.filter((c) => c.groupId === group.id).sort((a, b) => a.order - b.order);
    const card = el("div", { class: "card" });
    card.append(el("div", { style: "display:flex;justify-content:space-between;align-items:center" }, [
      el("h3", { class: "mt-0" }, group.name),
      el("button", { class: "btn secondary small", onclick: () => openAddCategoryModal(container, group.id) }, "+ Pot"),
    ]));

    if (cats.length === 0) {
      card.append(el("p", { class: "text-dim small" }, "No pots in this group yet."));
    } else {
      const table = el("table", {}, [
        el("thead", {}, el("tr", {}, [
          el("th", {}, "Pot"),
          el("th", { class: "amount" }, "Assigned"),
          el("th", { class: "amount" }, "Activity"),
          el("th", { class: "amount" }, "Available"),
          el("th", {}, ""),
        ])),
      ]);
      const tbody = el("tbody", {});
      for (const cat of cats) {
        const a = availability[cat.id]?.[viewMonth] || { assigned: 0, activity: 0, available: 0 };
        const availableClass = a.available < 0 ? "negative" : a.available > 0 ? "positive" : "";
        const row = el("tr", {}, [
          el("td", {}, [
            el("div", {}, cat.name),
            el("div", { style: "margin-top:4px;width:160px" }, progressBar(-a.activity, a.assigned, { currency })),
          ]),
          el("td", { class: "amount" }, assignInput(cat.id, a.assigned, currency, container)),
          el("td", { class: "amount" }, formatMoney(a.activity, currency)),
          el("td", { class: `amount ${availableClass}` }, formatMoney(a.available, currency)),
          el("td", {}, el("button", {
            class: "btn secondary small",
            onclick: () => {
              if (confirm(`Delete "${cat.name}"? Existing transactions keep their history but lose this category.`)) {
                store.deleteCategory(cat.id);
                rerender(container);
              }
            },
          }, "Delete")),
        ]);
        tbody.append(row);
      }
      table.append(tbody);
      card.append(table);
    }
    container.append(card);
  }
}

function assignInput(categoryId, assigned, currency, container) {
  const input = el("input", {
    type: "number",
    step: "0.01",
    value: assigned === 0 ? "" : assigned,
    placeholder: "0.00",
    style: "width:90px;text-align:right",
  });
  input.addEventListener("change", () => {
    const value = parseFloat(input.value) || 0;
    store.setAssigned(categoryId, viewMonth, value);
    rerender(container);
  });
  return input;
}

function openAddGroupModal(container) {
  const nameInput = el("input", { type: "text", placeholder: "e.g. Professional" });
  const close = openModal({
    title: "New category group",
    body: formRow("Group name", nameInput),
    actions: [
      el("button", { class: "btn secondary", onclick: () => close() }, "Cancel"),
      el("button", {
        class: "btn",
        onclick: () => {
          if (!nameInput.value.trim()) return;
          store.addCategoryGroup(nameInput.value.trim());
          close();
          rerender(container);
        },
      }, "Add group"),
    ],
  });
}

function openAddCategoryModal(container, groupId) {
  const nameInput = el("input", { type: "text", placeholder: "e.g. Commute" });
  const close = openModal({
    title: "New pot",
    body: formRow("Pot name", nameInput),
    actions: [
      el("button", { class: "btn secondary", onclick: () => close() }, "Cancel"),
      el("button", {
        class: "btn",
        onclick: () => {
          if (!nameInput.value.trim()) return;
          store.addCategory(groupId, nameInput.value.trim());
          close();
          rerender(container);
        },
      }, "Add pot"),
    ],
  });
}

function currentDefaultMonth() {
  return new Date().toISOString().slice(0, 7);
}

function rerender(container) {
  container.innerHTML = "";
  renderBudget(container);
}
