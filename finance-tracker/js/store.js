import { uid } from "./utils.js";

const STORAGE_KEY = "excursion-finance-v1";

function emptyState() {
  return {
    version: 1,
    settings: { currency: "GBP" },
    accounts: [],
    categoryGroups: [],
    categories: [],
    // categoryMonths[categoryId][monthKey] = { assigned: number }
    categoryMonths: {},
    transactions: [],
    scheduled: [],
  };
}

class Store {
  constructor() {
    this.state = this._load();
    this.listeners = new Set();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();
      const parsed = JSON.parse(raw);
      return { ...emptyState(), ...parsed };
    } catch (err) {
      console.error("Failed to load finance data, starting fresh.", err);
      return emptyState();
    }
  }

  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    this.listeners.forEach((fn) => fn(this.state));
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  replaceState(newState) {
    this.state = { ...emptyState(), ...newState };
    this.save();
  }

  resetAll() {
    this.state = emptyState();
    this.save();
  }

  // ---- Accounts ----
  addAccount(account) {
    const record = { id: uid("acc"), archived: false, note: "", excludeFromPrimaryNetWorth: false, ...account };
    this.state.accounts.push(record);
    this.save();
    return record;
  }

  updateAccount(id, patch) {
    const acc = this.state.accounts.find((a) => a.id === id);
    if (!acc) return;
    Object.assign(acc, patch);
    this.save();
  }

  archiveAccount(id) {
    this.updateAccount(id, { archived: true });
  }

  // ---- Category groups & categories (pots) ----
  addCategoryGroup(name) {
    const record = { id: uid("grp"), name, order: this.state.categoryGroups.length };
    this.state.categoryGroups.push(record);
    this.save();
    return record;
  }

  addCategory(groupId, name) {
    const record = {
      id: uid("cat"),
      groupId,
      name,
      order: this.state.categories.filter((c) => c.groupId === groupId).length,
    };
    this.state.categories.push(record);
    this.save();
    return record;
  }

  renameCategory(id, name) {
    const cat = this.state.categories.find((c) => c.id === id);
    if (cat) {
      cat.name = name;
      this.save();
    }
  }

  deleteCategory(id) {
    this.state.categories = this.state.categories.filter((c) => c.id !== id);
    delete this.state.categoryMonths[id];
    this.save();
  }

  setAssigned(categoryId, month, amount) {
    if (!this.state.categoryMonths[categoryId]) this.state.categoryMonths[categoryId] = {};
    if (!this.state.categoryMonths[categoryId][month]) this.state.categoryMonths[categoryId][month] = { assigned: 0 };
    this.state.categoryMonths[categoryId][month].assigned = amount;
    this.save();
  }

  // ---- Transactions ----
  addTransaction(tx) {
    const record = {
      id: uid("txn"),
      cleared: true,
      memo: "",
      categoryId: null,
      transferAccountId: null,
      ...tx,
    };
    this.state.transactions.push(record);
    this.save();
    return record;
  }

  updateTransaction(id, patch) {
    const tx = this.state.transactions.find((t) => t.id === id);
    if (!tx) return;
    Object.assign(tx, patch);
    this.save();
  }

  deleteTransaction(id) {
    this.state.transactions = this.state.transactions.filter((t) => t.id !== id);
    this.save();
  }

  // ---- Scheduled / recurring ----
  addScheduled(item) {
    const record = { id: uid("sch"), categoryId: null, transferAccountId: null, ...item };
    this.state.scheduled.push(record);
    this.save();
    return record;
  }

  updateScheduled(id, patch) {
    const item = this.state.scheduled.find((s) => s.id === id);
    if (!item) return;
    Object.assign(item, patch);
    this.save();
  }

  deleteScheduled(id) {
    this.state.scheduled = this.state.scheduled.filter((s) => s.id !== id);
    this.save();
  }

  setCurrency(currency) {
    this.state.settings.currency = currency;
    this.save();
  }
}

export const store = new Store();
