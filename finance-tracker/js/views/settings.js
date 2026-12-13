import { el, currentMonthKey } from "../utils.js";
import { store } from "../store.js";
import { select, confirmAction } from "../components.js";
import { buildSampleState } from "../seed.js";

export function renderSettings(container) {
  const state = store.state;

  container.append(el("div", { class: "page-header" }, [el("h2", {}, "Settings")]));

  const currencySelect = select(
    [{ value: "GBP", label: "£ GBP" }, { value: "USD", label: "$ USD" }, { value: "EUR", label: "€ EUR" }],
    state.settings.currency
  );
  currencySelect.addEventListener("change", () => store.setCurrency(currencySelect.value));

  container.append(el("div", { class: "card" }, [
    el("h3", { class: "mt-0" }, "Currency"),
    currencySelect,
  ]));

  container.append(el("div", { class: "card" }, [
    el("h3", { class: "mt-0" }, "Backup"),
    el("p", { class: "text-dim small" }, "Everything is stored locally in this browser. Download a backup regularly, or before clearing browser data."),
    el("div", { class: "form-inline" }, [
      el("button", { class: "btn secondary", onclick: downloadBackup }, "Download backup (.json)"),
      restoreButton(container),
    ]),
  ]));

  container.append(el("div", { class: "card" }, [
    el("h3", { class: "mt-0" }, "Sample data"),
    el("p", { class: "text-dim small" }, "Load example accounts, pots and transactions to explore the app, or clear everything and start fresh."),
    el("div", { class: "form-inline" }, [
      el("button", {
        class: "btn secondary",
        onclick: () => {
          if (confirmAction("This adds sample accounts and transactions. Existing data of the same IDs would be overwritten — best used on an empty tracker. Continue?")) {
            store.replaceState(buildSampleState(currentMonthKey()));
            location.reload();
          }
        },
      }, "Load sample data"),
      el("button", {
        class: "btn danger",
        onclick: () => {
          if (confirmAction("This permanently deletes all accounts, pots and transactions. Continue?")) {
            store.resetAll();
            location.reload();
          }
        },
      }, "Clear all data"),
    ]),
  ]));
}

function downloadBackup() {
  const blob = new Blob([JSON.stringify(store.state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = el("a", { href: url, download: `finance-backup-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function restoreButton(container) {
  const fileInput = el("input", { type: "file", accept: "application/json", style: "display:none" });
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (confirmAction("This replaces all current data with the backup file. Continue?")) {
        store.replaceState(data);
        location.reload();
      }
    } catch (err) {
      alert("Could not read that file as a valid backup.");
    }
  });
  const button = el("button", { class: "btn secondary", onclick: () => fileInput.click() }, "Restore from backup");
  return el("span", {}, [button, fileInput]);
}
