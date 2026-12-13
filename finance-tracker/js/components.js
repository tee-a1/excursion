import { el } from "./utils.js";

export function openModal({ title, body, actions }) {
  const backdrop = el("div", { class: "modal-backdrop" });
  const modal = el("div", { class: "modal" });
  modal.append(el("h3", {}, title));
  modal.append(body);
  const actionsRow = el("div", { class: "modal-actions" }, actions);
  modal.append(actionsRow);
  backdrop.append(modal);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });
  document.body.append(backdrop);
  function close() {
    backdrop.remove();
  }
  return close;
}

export function formRow(labelText, inputNode) {
  return el("div", { class: "form-row" }, [el("label", {}, labelText), inputNode]);
}

export function select(options, selected, attrs = {}) {
  const node = el("select", attrs);
  for (const opt of options) {
    const optionEl = el("option", { value: opt.value }, opt.label);
    if (opt.value === selected) optionEl.setAttribute("selected", "selected");
    node.append(optionEl);
  }
  return node;
}

export function accountOptions(state, filterFn = () => true) {
  return state.accounts
    .filter((a) => !a.archived)
    .filter(filterFn)
    .map((a) => ({ value: a.id, label: a.name }));
}

export function categoryOptionsGrouped(state) {
  const options = [{ value: "", label: "— No category —" }];
  for (const group of [...state.categoryGroups].sort((a, b) => a.order - b.order)) {
    const cats = state.categories.filter((c) => c.groupId === group.id);
    for (const cat of cats) options.push({ value: cat.id, label: `${group.name}: ${cat.name}` });
  }
  return options;
}

export function confirmAction(message) {
  return window.confirm(message);
}
