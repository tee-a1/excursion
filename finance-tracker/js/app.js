import { el } from "./utils.js";
import { renderDashboard } from "./views/dashboard.js";
import { renderBudget } from "./views/budget.js";
import { renderTransactions } from "./views/transactions.js";
import { renderAccounts } from "./views/accounts.js";
import { renderScheduled } from "./views/scheduled.js";
import { renderSettings } from "./views/settings.js";

const ROUTES = {
  dashboard: { label: "Dashboard", render: renderDashboard },
  budget: { label: "Budget", render: renderBudget },
  transactions: { label: "Transactions", render: renderTransactions },
  accounts: { label: "Accounts & Net Worth", render: renderAccounts },
  scheduled: { label: "Direct Debits", render: renderScheduled },
  settings: { label: "Settings", render: renderSettings },
};

function currentRouteKey() {
  const hash = location.hash.replace(/^#\/?/, "");
  return ROUTES[hash] ? hash : "dashboard";
}

function renderShell() {
  const app = document.getElementById("app");
  app.innerHTML = "";

  const sidebar = el("nav", { class: "sidebar" }, [
    el("h1", {}, ["My Finances", el("small", {}, "personal budgeting & net worth")]),
  ]);
  const activeKey = currentRouteKey();
  for (const [key, route] of Object.entries(ROUTES)) {
    sidebar.append(el("a", { class: `nav-link ${key === activeKey ? "active" : ""}`, href: `#/${key}` }, route.label));
  }

  const main = el("main", { class: "main" }, [el("div", { id: "view" })]);
  const shell = el("div", { class: "app-shell" }, [sidebar, main]);
  app.append(shell);

  renderView(activeKey);
}

function renderView(key) {
  const container = document.getElementById("view");
  container.innerHTML = "";
  ROUTES[key].render(container);
}

window.addEventListener("hashchange", () => {
  const key = currentRouteKey();
  document.querySelectorAll(".nav-link").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#/${key}`));
  renderView(key);
});

renderShell();
