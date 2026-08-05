const STORAGE_KEYS = Object.freeze({
  transactions: "cediflow_transactions",
  categories: "cediflow_categories",
  theme: "cediflow_theme",
});

const DEFAULT_CATEGORIES = Object.freeze([
  { id: "income-salary", name: "Salary", type: "income", isDefault: true },
  { id: "income-business", name: "Business", type: "income", isDefault: true },
  { id: "income-gift", name: "Gift", type: "income", isDefault: true },
  { id: "income-investment", name: "Investment", type: "income", isDefault: true },
  { id: "income-other", name: "Other Income", type: "income", isDefault: true },
  { id: "expense-food", name: "Food", type: "expense", isDefault: true },
  { id: "expense-transport", name: "Transport", type: "expense", isDefault: true },
  { id: "expense-data", name: "Airtime and Data", type: "expense", isDefault: true },
  { id: "expense-utilities", name: "Utilities", type: "expense", isDefault: true },
  { id: "expense-education", name: "Education", type: "expense", isDefault: true },
  { id: "expense-health", name: "Health", type: "expense", isDefault: true },
  { id: "expense-entertainment", name: "Entertainment", type: "expense", isDefault: true },
  { id: "expense-shopping", name: "Shopping", type: "expense", isDefault: true },
  { id: "expense-rent", name: "Rent", type: "expense", isDefault: true },
  { id: "expense-other", name: "Other Expenses", type: "expense", isDefault: true },
]);

function cloneDefaults() {
  return DEFAULT_CATEGORIES.map((category) => ({ ...category }));
}

function readArray(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function validTransaction(item) {
  return Boolean(
    item &&
      typeof item.id === "string" &&
      (item.type === "income" || item.type === "expense") &&
      Number.isFinite(Number(item.amount)) &&
      Number(item.amount) > 0 &&
      typeof item.categoryId === "string" &&
      typeof item.description === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.date),
  );
}

function validCategory(item) {
  return Boolean(
    item &&
      typeof item.id === "string" &&
      typeof item.name === "string" &&
      item.name.trim() &&
      (item.type === "income" || item.type === "expense"),
  );
}

export function loadTransactions() {
  const stored = readArray(STORAGE_KEYS.transactions);
  if (!stored) return [];

  return stored.filter(validTransaction).map((transaction) => ({
    ...transaction,
    amount: Number(transaction.amount),
    description: transaction.description.trim(),
  }));
}

export function saveTransactions(transactions) {
  localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions));
}

export function clearStoredTransactions() {
  localStorage.removeItem(STORAGE_KEYS.transactions);
}

export function loadCategories() {
  const stored = readArray(STORAGE_KEYS.categories);
  const defaults = cloneDefaults();
  if (!stored) {
    localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(defaults));
    return defaults;
  }

  const custom = stored
    .filter(validCategory)
    .filter((category) => !category.isDefault)
    .map((category) => ({
      id: category.id,
      name: category.name.trim(),
      type: category.type,
      isDefault: false,
    }));

  const usedNames = new Set(defaults.map((category) => `${category.type}:${category.name.toLowerCase()}`));
  const uniqueCustom = custom.filter((category) => {
    const key = `${category.type}:${category.name.toLowerCase()}`;
    if (usedNames.has(key)) return false;
    usedNames.add(key);
    return true;
  });

  const categories = [...defaults, ...uniqueCustom];
  localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(categories));
  return categories;
}

export function saveCategories(categories) {
  localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(categories));
}

export function loadTheme() {
  const stored = localStorage.getItem(STORAGE_KEYS.theme);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function saveTheme(theme) {
  localStorage.setItem(STORAGE_KEYS.theme, theme);
}

export function makeId(prefix) {
  if (globalThis.crypto?.randomUUID) return `${prefix}-${crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
