import {
  clearStoredTransactions,
  loadCategories,
  loadTheme,
  loadTransactions,
  makeId,
  saveCategories,
  saveTheme,
  saveTransactions,
} from "./storage.js";
import { chartColors, drawBarChart, drawDonutChart } from "./charts.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const state = {
  transactions: loadTransactions(),
  categories: loadCategories(),
  activeView: "dashboard",
  confirmationAction: null,
  lastFocusedElement: null,
};

const viewMeta = {
  dashboard: { title: "Overview", eyebrow: "Your finances" },
  transactions: { title: "Transactions", eyebrow: "Money records" },
  categories: { title: "Categories", eyebrow: "Organisation" },
  reports: { title: "Reports", eyebrow: "Financial patterns" },
};

const refs = {
  sidebar: $("#sidebar"),
  sidebarScrim: $("#sidebarScrim"),
  mobileMenuButton: $("#mobileMenuButton"),
  viewTitle: $("#viewTitle"),
  viewEyebrow: $("#viewEyebrow"),
  todayLabel: $("#todayLabel"),
  themeToggle: $("#themeToggle"),
  themeIcon: $("#themeIcon"),
  currentBalance: $("#currentBalance"),
  totalIncome: $("#totalIncome"),
  totalExpenses: $("#totalExpenses"),
  transactionCount: $("#transactionCount"),
  monthTransactionCount: $("#monthTransactionCount"),
  balanceTrend: $("#balanceTrend"),
  cashflowChart: $("#cashflowChart"),
  cashflowEmpty: $("#cashflowEmpty"),
  spendingChart: $("#spendingChart"),
  spendingEmpty: $("#spendingEmpty"),
  donutTotal: $("#donutTotal"),
  dashboardCategoryBreakdown: $("#dashboardCategoryBreakdown"),
  recentTransactions: $("#recentTransactions"),
  quickInsights: $("#quickInsights"),
  clearAllButton: $("#clearAllButton"),
  transactionSearch: $("#transactionSearch"),
  typeFilter: $("#typeFilter"),
  categoryFilter: $("#categoryFilter"),
  monthFilter: $("#monthFilter"),
  sortFilter: $("#sortFilter"),
  clearFiltersButton: $("#clearFiltersButton"),
  visibleTransactionCount: $("#visibleTransactionCount"),
  filterSummary: $("#filterSummary"),
  transactionTableBody: $("#transactionTableBody"),
  mobileTransactionList: $("#mobileTransactionList"),
  transactionsEmpty: $("#transactionsEmpty"),
  incomeCategoryList: $("#incomeCategoryList"),
  expenseCategoryList: $("#expenseCategoryList"),
  addCategoryButton: $("#addCategoryButton"),
  reportMonth: $("#reportMonth"),
  reportIncome: $("#reportIncome"),
  reportExpenses: $("#reportExpenses"),
  reportBalance: $("#reportBalance"),
  reportHighest: $("#reportHighest"),
  reportHighestLabel: $("#reportHighestLabel"),
  reportCashflowChart: $("#reportCashflowChart"),
  reportCashflowEmpty: $("#reportCashflowEmpty"),
  reportSpendingChart: $("#reportSpendingChart"),
  reportSpendingEmpty: $("#reportSpendingEmpty"),
  reportTransactionCount: $("#reportTransactionCount"),
  reportHistory: $("#reportHistory"),
  transactionModal: $("#transactionModal"),
  transactionModalTitle: $("#transactionModalTitle"),
  transactionForm: $("#transactionForm"),
  transactionId: $("#transactionId"),
  transactionAmount: $("#transactionAmount"),
  transactionCategory: $("#transactionCategory"),
  transactionDescription: $("#transactionDescription"),
  transactionDate: $("#transactionDate"),
  saveTransactionButton: $("#saveTransactionButton"),
  amountError: $("#amountError"),
  categoryError: $("#categoryError"),
  descriptionError: $("#descriptionError"),
  dateError: $("#dateError"),
  confirmationModal: $("#confirmationModal"),
  confirmationTitle: $("#confirmationTitle"),
  confirmationMessage: $("#confirmationMessage"),
  cancelConfirmation: $("#cancelConfirmation"),
  confirmActionButton: $("#confirmActionButton"),
  categoryModal: $("#categoryModal"),
  categoryModalTitle: $("#categoryModalTitle"),
  categoryForm: $("#categoryForm"),
  categoryId: $("#categoryId"),
  categoryType: $("#categoryType"),
  categoryName: $("#categoryName"),
  toastRegion: $("#toastRegion"),
};

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function localDate(dateString) {
  return new Date(`${dateString}T00:00:00`);
}

function todayString() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function currentMonthString() {
  return todayString().slice(0, 7);
}

function formatMoney(value, decimals = 2) {
  const safeValue = Number.isFinite(Number(value)) ? Number(value) : 0;
  return `GHS ${safeValue.toLocaleString("en-GH", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function formatDate(dateString, options = {}) {
  const date = localDate(dateString);
  return new Intl.DateTimeFormat("en-GH", {
    day: "numeric",
    month: options.short ? "short" : "long",
    year: "numeric",
  }).format(date);
}

function monthLabel(monthString) {
  const [year, month] = monthString.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GH", { month: "long", year: "numeric" }).format(new Date(year, month - 1, 1));
}

function categoryById(categoryId) {
  return state.categories.find((category) => category.id === categoryId);
}

function categoryName(categoryId) {
  return categoryById(categoryId)?.name || "Uncategorised";
}

function transactionInitial(transaction) {
  const source = categoryName(transaction.categoryId) || transaction.description;
  return source.trim().charAt(0).toUpperCase() || "₵";
}

function transactionTotals(transactions = state.transactions) {
  const income = transactions
    .filter((transaction) => transaction.type === "income")
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const expenses = transactions
    .filter((transaction) => transaction.type === "expense")
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  return { income, expenses, balance: income - expenses };
}

function groupExpensesByCategory(transactions) {
  const groups = new Map();
  transactions
    .filter((transaction) => transaction.type === "expense")
    .forEach((transaction) => {
      const name = categoryName(transaction.categoryId);
      groups.set(name, (groups.get(name) || 0) + transaction.amount);
    });

  return [...groups.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

function sixMonthData(endMonth = currentMonthString()) {
  const [year, month] = endMonth.split("-").map(Number);
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(year, month - 1 - (5 - index), 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const matches = state.transactions.filter((transaction) => transaction.date.startsWith(key));
    const totals = transactionTotals(matches);
    return {
      key,
      label: new Intl.DateTimeFormat("en-GH", { month: "short" }).format(date),
      income: totals.income,
      expense: totals.expenses,
    };
  });
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  refs.themeIcon.textContent = theme === "dark" ? "☀" : "◐";
  refs.themeToggle.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
  saveTheme(theme);
  requestAnimationFrame(renderVisibleCharts);
}

function openSidebar() {
  refs.sidebar.classList.add("open");
  refs.sidebarScrim.hidden = false;
  refs.mobileMenuButton.setAttribute("aria-expanded", "true");
}

function closeSidebar() {
  refs.sidebar.classList.remove("open");
  refs.sidebarScrim.hidden = true;
  refs.mobileMenuButton.setAttribute("aria-expanded", "false");
}

function switchView(view) {
  if (!viewMeta[view]) return;
  state.activeView = view;
  $$('[data-view-panel]').forEach((panel) => panel.classList.toggle("active", panel.dataset.viewPanel === view));
  $$('[data-view]').forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  refs.viewTitle.textContent = viewMeta[view].title;
  refs.viewEyebrow.textContent = viewMeta[view].eyebrow;
  closeSidebar();
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (view === "transactions") renderTransactions();
  if (view === "categories") renderCategories();
  if (view === "reports") renderReports();
  requestAnimationFrame(renderVisibleCharts);
}

function renderDashboard() {
  const totals = transactionTotals();
  const currentMonth = currentMonthString();
  const thisMonth = state.transactions.filter((transaction) => transaction.date.startsWith(currentMonth));
  const currentMonthTotals = transactionTotals(thisMonth);

  refs.currentBalance.textContent = formatMoney(totals.balance);
  refs.totalIncome.textContent = formatMoney(totals.income);
  refs.totalExpenses.textContent = formatMoney(totals.expenses);
  refs.transactionCount.textContent = state.transactions.length.toLocaleString("en-GH");
  refs.monthTransactionCount.textContent = `${thisMonth.length} this month`;

  refs.balanceTrend.className = "trend-pill neutral";
  if (!state.transactions.length) {
    refs.balanceTrend.textContent = "No data yet";
  } else if (currentMonthTotals.balance > 0) {
    refs.balanceTrend.textContent = `${formatMoney(currentMonthTotals.balance, 0)} net this month`;
    refs.balanceTrend.classList.add("positive");
  } else if (currentMonthTotals.balance < 0) {
    refs.balanceTrend.textContent = `${formatMoney(Math.abs(currentMonthTotals.balance), 0)} overspent`;
    refs.balanceTrend.classList.add("negative");
  } else {
    refs.balanceTrend.textContent = "Even this month";
  }

  renderRecentTransactions();
  renderQuickInsights();
  renderDashboardSpending();
}

function renderRecentTransactions() {
  refs.recentTransactions.replaceChildren();
  const recent = [...state.transactions]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  if (!recent.length) {
    const empty = createElement("div", "empty-list-note");
    const title = createElement("strong", "", "Nothing recorded yet");
    const copy = createElement("p", "", "Your most recent income and expenses will appear here.");
    empty.append(title, copy);
    refs.recentTransactions.append(empty);
    return;
  }

  recent.forEach((transaction) => refs.recentTransactions.append(buildCompactTransaction(transaction)));
}

function buildCompactTransaction(transaction) {
  const row = createElement("div", "recent-item");
  const avatar = createElement("span", `transaction-avatar ${transaction.type}`, transactionInitial(transaction));
  const details = createElement("div", "transaction-details");
  details.append(
    createElement("strong", "", transaction.description),
    createElement("small", "", `${categoryName(transaction.categoryId)} · ${formatDate(transaction.date, { short: true })}`),
  );
  const sign = transaction.type === "income" ? "+" : "−";
  const amount = createElement("strong", `transaction-amount ${transaction.type === "income" ? "income-text" : "expense-text"}`, `${sign}${formatMoney(transaction.amount)}`);
  row.append(avatar, details, amount);
  return row;
}

function renderQuickInsights() {
  refs.quickInsights.replaceChildren();
  const expenses = state.transactions.filter((transaction) => transaction.type === "expense");
  const grouped = groupExpensesByCategory(state.transactions);
  const highestExpense = [...expenses].sort((a, b) => b.amount - a.amount)[0];
  const monthTransactions = state.transactions.filter((transaction) => transaction.date.startsWith(currentMonthString()));
  const monthTotals = transactionTotals(monthTransactions);

  const items = [
    {
      symbol: "↑",
      label: "Highest expense",
      value: highestExpense ? `${highestExpense.description} · ${formatMoney(highestExpense.amount)}` : "No expense recorded",
    },
    {
      symbol: "▦",
      label: "Top spending category",
      value: grouped[0] ? `${grouped[0].name} · ${formatMoney(grouped[0].value)}` : "No category data",
    },
    {
      symbol: "₵",
      label: "This month’s net",
      value: monthTransactions.length ? formatMoney(monthTotals.balance) : "No activity this month",
    },
  ];

  items.forEach((item) => {
    const row = createElement("div", "insight-item");
    const symbol = createElement("span", "insight-symbol", item.symbol);
    const details = createElement("div");
    details.append(createElement("span", "", item.label), createElement("strong", "", item.value));
    row.append(symbol, details);
    refs.quickInsights.append(row);
  });
}

function renderDashboardSpending() {
  const groups = groupExpensesByCategory(state.transactions);
  const total = groups.reduce((sum, group) => sum + group.value, 0);
  const colors = chartColors();
  refs.dashboardCategoryBreakdown.replaceChildren();
  refs.donutTotal.textContent = formatMoney(total, 0);
  refs.spendingEmpty.hidden = groups.length > 0;
  $(".donut-wrap").hidden = groups.length === 0;
  refs.dashboardCategoryBreakdown.hidden = groups.length === 0;

  groups.slice(0, 5).forEach((group, index) => {
    const row = createElement("div", "breakdown-row");
    const label = createElement("span");
    const color = createElement("i", "breakdown-color");
    color.style.backgroundColor = colors[index % colors.length];
    label.append(color, document.createTextNode(group.name));
    const value = createElement("strong", "", formatMoney(group.value));
    const bar = createElement("span", "breakdown-bar");
    const fill = createElement("i");
    fill.style.width = `${(group.value / total) * 100}%`;
    fill.style.backgroundColor = colors[index % colors.length];
    bar.append(fill);
    row.append(label, value, bar);
    refs.dashboardCategoryBreakdown.append(row);
  });
}

function filteredTransactions() {
  const search = refs.transactionSearch.value.trim().toLowerCase();
  const type = refs.typeFilter.value;
  const category = refs.categoryFilter.value;
  const month = refs.monthFilter.value;
  const sort = refs.sortFilter.value;

  const filtered = state.transactions.filter((transaction) => {
    const matchesSearch = !search || transaction.description.toLowerCase().includes(search) || categoryName(transaction.categoryId).toLowerCase().includes(search);
    const matchesType = type === "all" || transaction.type === type;
    const matchesCategory = category === "all" || transaction.categoryId === category;
    const matchesMonth = !month || transaction.date.startsWith(month);
    return matchesSearch && matchesType && matchesCategory && matchesMonth;
  });

  return filtered.sort((a, b) => {
    if (sort === "oldest") return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
    if (sort === "highest") return b.amount - a.amount;
    if (sort === "lowest") return a.amount - b.amount;
    return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
  });
}

function updateFilterCategories() {
  const previous = refs.categoryFilter.value;
  refs.categoryFilter.replaceChildren(new Option("All categories", "all"));
  [...state.categories]
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach((category) => refs.categoryFilter.append(new Option(category.name, category.id)));
  if ([...refs.categoryFilter.options].some((option) => option.value === previous)) refs.categoryFilter.value = previous;
}

function renderTransactions() {
  updateFilterCategories();
  const transactions = filteredTransactions();
  const hasTransactions = state.transactions.length > 0;
  const hasVisibleTransactions = transactions.length > 0;
  refs.clearAllButton.disabled = !hasTransactions;
  refs.visibleTransactionCount.textContent = transactions.length.toLocaleString("en-GH");

  const filtersActive = Boolean(
    refs.transactionSearch.value ||
      refs.typeFilter.value !== "all" ||
      refs.categoryFilter.value !== "all" ||
      refs.monthFilter.value,
  );
  refs.filterSummary.textContent = filtersActive ? `Filtered from ${state.transactions.length} total` : "Showing all records";
  refs.transactionTableBody.replaceChildren();
  refs.mobileTransactionList.replaceChildren();

  transactions.forEach((transaction) => {
    refs.transactionTableBody.append(buildTableRow(transaction));
    refs.mobileTransactionList.append(buildMobileTransactionCard(transaction));
  });

  $(".table-wrap").hidden = !hasVisibleTransactions;
  refs.mobileTransactionList.hidden = !hasVisibleTransactions;
  refs.transactionsEmpty.hidden = hasVisibleTransactions;

  if (!hasVisibleTransactions) {
    const title = $("h3", refs.transactionsEmpty);
    const copy = $("p", refs.transactionsEmpty);
    const addButton = $("[data-open-transaction]", refs.transactionsEmpty);
    if (hasTransactions && filtersActive) {
      title.textContent = "No matching transactions";
      copy.textContent = "Try changing your search or filters to see more records.";
      addButton.hidden = true;
    } else {
      title.textContent = "No transactions yet";
      copy.textContent = "Record your first income or expense to begin tracking your money.";
      addButton.hidden = false;
    }
  }
}

function buildTableRow(transaction) {
  const row = document.createElement("tr");
  const descriptionCell = document.createElement("td");
  const transactionWrap = createElement("div", "table-transaction");
  const avatar = createElement("span", `transaction-avatar ${transaction.type}`, transactionInitial(transaction));
  const details = document.createElement("div");
  details.append(createElement("strong", "", transaction.description), createElement("small", "", `Added ${formatDate(transaction.date, { short: true })}`));
  transactionWrap.append(avatar, details);
  descriptionCell.append(transactionWrap);

  const categoryCell = createElement("td", "", categoryName(transaction.categoryId));
  const dateCell = createElement("td", "", formatDate(transaction.date, { short: true }));
  const typeCell = document.createElement("td");
  typeCell.append(createElement("span", `type-badge ${transaction.type}`, transaction.type));
  const sign = transaction.type === "income" ? "+" : "−";
  const amountCell = createElement("td", `align-right ${transaction.type === "income" ? "income-text" : "expense-text"}`, `${sign}${formatMoney(transaction.amount)}`);
  amountCell.style.fontWeight = "800";
  const actionCell = createElement("td", "align-right");
  actionCell.append(buildRowActions(transaction));
  row.append(descriptionCell, categoryCell, dateCell, typeCell, amountCell, actionCell);
  return row;
}

function buildRowActions(transaction) {
  const actions = createElement("div", "row-actions");
  const edit = createElement("button", "row-action", "✎");
  edit.type = "button";
  edit.title = "Edit transaction";
  edit.setAttribute("aria-label", `Edit ${transaction.description}`);
  edit.addEventListener("click", () => openTransactionModal(transaction.id));
  const remove = createElement("button", "row-action delete", "⌫");
  remove.type = "button";
  remove.title = "Delete transaction";
  remove.setAttribute("aria-label", `Delete ${transaction.description}`);
  remove.addEventListener("click", () => requestDeleteTransaction(transaction.id));
  actions.append(edit, remove);
  return actions;
}

function buildMobileTransactionCard(transaction) {
  const card = createElement("article", "mobile-transaction-card");
  const top = createElement("div", "mobile-transaction-top");
  const main = createElement("div", "mobile-transaction-main");
  const avatar = createElement("span", `transaction-avatar ${transaction.type}`, transactionInitial(transaction));
  const details = createElement("div", "transaction-details");
  details.append(createElement("strong", "", transaction.description), createElement("small", "", categoryName(transaction.categoryId)));
  main.append(avatar, details);
  const sign = transaction.type === "income" ? "+" : "−";
  top.append(main, createElement("strong", `transaction-amount ${transaction.type === "income" ? "income-text" : "expense-text"}`, `${sign}${formatMoney(transaction.amount)}`));

  const bottom = createElement("div", "mobile-transaction-bottom");
  bottom.append(createElement("span", "", formatDate(transaction.date, { short: true })), buildRowActions(transaction));
  card.append(top, bottom);
  return card;
}

function renderCategories() {
  refs.incomeCategoryList.replaceChildren();
  refs.expenseCategoryList.replaceChildren();
  [...state.categories]
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name))
    .forEach((category) => {
      const list = category.type === "income" ? refs.incomeCategoryList : refs.expenseCategoryList;
      list.append(buildCategoryItem(category));
    });
}

function buildCategoryItem(category) {
  const item = createElement("div", "category-item");
  const symbol = createElement("span", "category-symbol", category.name.charAt(0));
  const info = createElement("div", "category-info");
  const usageCount = state.transactions.filter((transaction) => transaction.categoryId === category.id).length;
  info.append(createElement("strong", "", category.name), createElement("small", "", `${usageCount} ${usageCount === 1 ? "transaction" : "transactions"}`));
  item.append(symbol, info);

  if (category.isDefault) {
    item.append(createElement("span", "default-badge", "Default"));
  } else {
    const actions = createElement("div", "category-actions");
    const edit = createElement("button", "row-action", "✎");
    edit.type = "button";
    edit.setAttribute("aria-label", `Edit ${category.name} category`);
    edit.addEventListener("click", () => openCategoryModal(category.id));
    const remove = createElement("button", "row-action delete", "⌫");
    remove.type = "button";
    remove.setAttribute("aria-label", `Delete ${category.name} category`);
    remove.addEventListener("click", () => requestDeleteCategory(category.id));
    actions.append(edit, remove);
    item.append(actions);
  }
  return item;
}

function renderReports() {
  const selectedMonth = refs.reportMonth.value || currentMonthString();
  const transactions = state.transactions.filter((transaction) => transaction.date.startsWith(selectedMonth));
  const totals = transactionTotals(transactions);
  const expenses = transactions.filter((transaction) => transaction.type === "expense");
  const highest = [...expenses].sort((a, b) => b.amount - a.amount)[0];

  refs.reportIncome.textContent = formatMoney(totals.income);
  refs.reportExpenses.textContent = formatMoney(totals.expenses);
  refs.reportBalance.textContent = formatMoney(totals.balance);
  refs.reportBalance.className = totals.balance > 0 ? "income-text" : totals.balance < 0 ? "expense-text" : "";
  refs.reportHighest.textContent = highest ? formatMoney(highest.amount) : formatMoney(0);
  refs.reportHighestLabel.textContent = highest ? highest.description : "No expense recorded";
  refs.reportTransactionCount.textContent = `${transactions.length} ${transactions.length === 1 ? "record" : "records"}`;
  refs.reportHistory.replaceChildren();

  if (!transactions.length) {
    const empty = createElement("div", "empty-list-note");
    empty.append(
      createElement("strong", "", `No activity in ${monthLabel(selectedMonth)}`),
      createElement("p", "", "Choose another month or add a transaction for this period."),
    );
    refs.reportHistory.append(empty);
  } else {
    [...transactions]
      .sort((a, b) => b.date.localeCompare(a.date))
      .forEach((transaction) => {
        const row = buildCompactTransaction(transaction);
        row.className = "report-history-item";
        refs.reportHistory.append(row);
      });
  }
}

function renderVisibleCharts() {
  if (state.activeView === "dashboard") renderDashboardCharts();
  if (state.activeView === "reports") renderReportCharts();
}

function renderDashboardCharts() {
  const cashflow = sixMonthData();
  const hasCashflow = cashflow.some((month) => month.income > 0 || month.expense > 0);
  refs.cashflowChart.hidden = !hasCashflow;
  refs.cashflowEmpty.hidden = hasCashflow;
  if (hasCashflow) drawBarChart(refs.cashflowChart, cashflow);

  const colors = chartColors();
  const spending = groupExpensesByCategory(state.transactions).map((item, index) => ({ ...item, color: colors[index % colors.length] }));
  if (spending.length) drawDonutChart(refs.spendingChart, spending);
}

function renderReportCharts() {
  const selectedMonth = refs.reportMonth.value || currentMonthString();
  const cashflow = sixMonthData(selectedMonth);
  const hasCashflow = cashflow.some((month) => month.income > 0 || month.expense > 0);
  refs.reportCashflowChart.hidden = !hasCashflow;
  refs.reportCashflowEmpty.hidden = hasCashflow;
  if (hasCashflow) drawBarChart(refs.reportCashflowChart, cashflow);

  const selectedTransactions = state.transactions.filter((transaction) => transaction.date.startsWith(selectedMonth));
  const colors = chartColors();
  const spending = groupExpensesByCategory(selectedTransactions).map((item, index) => ({ ...item, color: colors[index % colors.length] }));
  refs.reportSpendingChart.hidden = !spending.length;
  refs.reportSpendingEmpty.hidden = spending.length > 0;
  if (spending.length) drawDonutChart(refs.reportSpendingChart, spending, { padding: 22, thickness: 0.26 });
}

function renderAll() {
  renderDashboard();
  renderTransactions();
  renderCategories();
  renderReports();
  requestAnimationFrame(renderVisibleCharts);
}

function fillTransactionCategoryOptions(type, selectedId = "") {
  refs.transactionCategory.replaceChildren(new Option("Select a category", ""));
  state.categories
    .filter((category) => category.type === type)
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach((category) => refs.transactionCategory.append(new Option(category.name, category.id)));
  if (selectedId) refs.transactionCategory.value = selectedId;
}

function openModal(modal, focusTarget) {
  state.lastFocusedElement = document.activeElement;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => focusTarget?.focus());
}

function closeModal(modal) {
  modal.hidden = true;
  if ($$(".modal-backdrop:not([hidden])").length === 0) document.body.style.overflow = "";
  state.lastFocusedElement?.focus?.();
}

function clearTransactionErrors() {
  ["amountError", "categoryError", "descriptionError", "dateError"].forEach((id) => {
    $(`#${id}`).textContent = "";
  });
}

function openTransactionModal(transactionId = "") {
  refs.transactionForm.reset();
  clearTransactionErrors();
  refs.transactionId.value = transactionId;
  refs.transactionDate.max = todayString();

  if (transactionId) {
    const transaction = state.transactions.find((item) => item.id === transactionId);
    if (!transaction) return;
    refs.transactionModalTitle.textContent = "Edit transaction";
    refs.saveTransactionButton.textContent = "Save changes";
    $(`input[name="transactionType"][value="${transaction.type}"]`).checked = true;
    fillTransactionCategoryOptions(transaction.type, transaction.categoryId);
    refs.transactionAmount.value = transaction.amount;
    refs.transactionDescription.value = transaction.description;
    refs.transactionDate.value = transaction.date;
  } else {
    refs.transactionModalTitle.textContent = "Add transaction";
    refs.saveTransactionButton.textContent = "Save transaction";
    $("input[name='transactionType'][value='expense']").checked = true;
    fillTransactionCategoryOptions("expense");
    refs.transactionDate.value = todayString();
  }

  openModal(refs.transactionModal, refs.transactionAmount);
}

function validateTransactionForm() {
  clearTransactionErrors();
  const type = $("input[name='transactionType']:checked").value;
  const amount = Number(refs.transactionAmount.value);
  const categoryId = refs.transactionCategory.value;
  const description = refs.transactionDescription.value.trim();
  const date = refs.transactionDate.value;
  let valid = true;

  if (!Number.isFinite(amount) || amount <= 0) {
    refs.amountError.textContent = "Enter an amount greater than zero.";
    valid = false;
  }
  const category = categoryById(categoryId);
  if (!category || category.type !== type) {
    refs.categoryError.textContent = `Choose an ${type} category.`;
    valid = false;
  }
  if (!description) {
    refs.descriptionError.textContent = "Enter a short description.";
    valid = false;
  }
  if (!date) {
    refs.dateError.textContent = "Choose the transaction date.";
    valid = false;
  } else if (date > todayString()) {
    refs.dateError.textContent = "A transaction cannot be dated in the future.";
    valid = false;
  }

  return valid ? { type, amount, categoryId, description, date } : null;
}

function saveTransactionFromForm(event) {
  event.preventDefault();
  const values = validateTransactionForm();
  if (!values) return;

  const existingId = refs.transactionId.value;
  if (existingId) {
    const index = state.transactions.findIndex((transaction) => transaction.id === existingId);
    if (index === -1) return;
    state.transactions[index] = {
      ...state.transactions[index],
      ...values,
      updatedAt: new Date().toISOString(),
    };
    saveTransactions(state.transactions);
    closeModal(refs.transactionModal);
    showToast("Transaction updated successfully.");
  } else {
    state.transactions.push({
      id: makeId("transaction"),
      ...values,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    saveTransactions(state.transactions);
    closeModal(refs.transactionModal);
    showToast("Transaction added successfully.");
  }
  renderAll();
}

function showConfirmation({ title, message, confirmLabel, action, destructive = true }) {
  refs.confirmationTitle.textContent = title;
  refs.confirmationMessage.textContent = message;
  refs.confirmActionButton.textContent = confirmLabel;
  refs.confirmActionButton.className = destructive ? "button danger" : "button primary";
  state.confirmationAction = action;
  openModal(refs.confirmationModal, refs.cancelConfirmation);
}

function requestDeleteTransaction(transactionId) {
  const transaction = state.transactions.find((item) => item.id === transactionId);
  if (!transaction) return;
  showConfirmation({
    title: "Delete this transaction?",
    message: `“${transaction.description}” will be permanently removed. This action cannot be undone.`,
    confirmLabel: "Delete transaction",
    action: () => {
      state.transactions = state.transactions.filter((item) => item.id !== transactionId);
      saveTransactions(state.transactions);
      renderAll();
      showToast("Transaction deleted.");
    },
  });
}

function requestClearAllTransactions() {
  if (!state.transactions.length) return;
  showConfirmation({
    title: "Clear all transactions?",
    message: `All ${state.transactions.length} income and expense records will be permanently deleted. Your categories will remain. This action cannot be undone.`,
    confirmLabel: "Clear all transactions",
    action: () => {
      state.transactions = [];
      clearStoredTransactions();
      resetTransactionFilters();
      renderAll();
      showToast("All transactions cleared. Your tracker is ready for a fresh start.");
    },
  });
}

function resetTransactionFilters() {
  refs.transactionSearch.value = "";
  refs.typeFilter.value = "all";
  refs.categoryFilter.value = "all";
  refs.monthFilter.value = "";
  refs.sortFilter.value = "newest";
}

function openCategoryModal(categoryId = "") {
  refs.categoryForm.reset();
  refs.categoryId.value = categoryId;
  $("#categoryNameError").textContent = "";
  refs.categoryType.disabled = false;

  if (categoryId) {
    const category = categoryById(categoryId);
    if (!category || category.isDefault) return;
    refs.categoryModalTitle.textContent = "Edit category";
    refs.categoryType.value = category.type;
    refs.categoryType.disabled = true;
    refs.categoryName.value = category.name;
  } else {
    refs.categoryModalTitle.textContent = "Add category";
    refs.categoryType.value = "expense";
  }
  openModal(refs.categoryModal, refs.categoryName);
}

function saveCategoryFromForm(event) {
  event.preventDefault();
  const id = refs.categoryId.value;
  const type = refs.categoryType.value;
  const name = refs.categoryName.value.trim();
  const error = $("#categoryNameError");
  error.textContent = "";

  if (!name) {
    error.textContent = "Enter a category name.";
    return;
  }

  const duplicate = state.categories.some(
    (category) => category.id !== id && category.type === type && category.name.toLowerCase() === name.toLowerCase(),
  );
  if (duplicate) {
    error.textContent = "A category with this name already exists for this type.";
    return;
  }

  if (id) {
    const category = categoryById(id);
    if (!category || category.isDefault) return;
    category.name = name;
    showToast("Category updated successfully.");
  } else {
    state.categories.push({ id: makeId("category"), name, type, isDefault: false });
    showToast("Category added successfully.");
  }
  saveCategories(state.categories);
  closeModal(refs.categoryModal);
  renderAll();
}

function requestDeleteCategory(categoryId) {
  const category = categoryById(categoryId);
  if (!category || category.isDefault) return;
  const usageCount = state.transactions.filter((transaction) => transaction.categoryId === categoryId).length;
  if (usageCount > 0) {
    showToast(`“${category.name}” is used by ${usageCount} ${usageCount === 1 ? "transaction" : "transactions"} and cannot be deleted.`, "error");
    return;
  }

  showConfirmation({
    title: "Delete this category?",
    message: `“${category.name}” will be permanently removed.`,
    confirmLabel: "Delete category",
    action: () => {
      state.categories = state.categories.filter((item) => item.id !== categoryId);
      saveCategories(state.categories);
      renderAll();
      showToast("Category deleted.");
    },
  });
}

function showToast(message, type = "success") {
  const toast = createElement("div", `toast ${type}`);
  toast.setAttribute("role", "status");
  const symbol = createElement("span", "toast-symbol", type === "success" ? "✓" : "!");
  const copy = createElement("p", "", message);
  toast.append(symbol, copy);
  refs.toastRegion.append(toast);
  window.setTimeout(() => toast.remove(), 3800);
}

function handleConfirmation() {
  const action = state.confirmationAction;
  state.confirmationAction = null;
  closeModal(refs.confirmationModal);
  action?.();
}

function bindEvents() {
  $$('[data-view]').forEach((button) => button.addEventListener("click", () => switchView(button.dataset.view)));
  $$('[data-go-to]').forEach((button) => button.addEventListener("click", () => switchView(button.dataset.goTo)));
  $$('[data-open-transaction]').forEach((button) => button.addEventListener("click", () => openTransactionModal()));
  $$('[data-close-modal]').forEach((button) => button.addEventListener("click", () => closeModal(refs.transactionModal)));
  $$('[data-close-category]').forEach((button) => button.addEventListener("click", () => closeModal(refs.categoryModal)));

  refs.mobileMenuButton.addEventListener("click", () => (refs.sidebar.classList.contains("open") ? closeSidebar() : openSidebar()));
  refs.sidebarScrim.addEventListener("click", closeSidebar);
  refs.themeToggle.addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
  refs.transactionForm.addEventListener("submit", saveTransactionFromForm);
  refs.categoryForm.addEventListener("submit", saveCategoryFromForm);
  refs.addCategoryButton.addEventListener("click", () => openCategoryModal());
  refs.clearAllButton.addEventListener("click", requestClearAllTransactions);
  refs.cancelConfirmation.addEventListener("click", () => closeModal(refs.confirmationModal));
  refs.confirmActionButton.addEventListener("click", handleConfirmation);

  $$('input[name="transactionType"]').forEach((radio) => {
    radio.addEventListener("change", () => fillTransactionCategoryOptions(radio.value));
  });

  [refs.typeFilter, refs.categoryFilter, refs.monthFilter, refs.sortFilter].forEach((field) => field.addEventListener("change", renderTransactions));
  refs.transactionSearch.addEventListener("input", renderTransactions);
  refs.clearFiltersButton.addEventListener("click", () => {
    resetTransactionFilters();
    renderTransactions();
  });
  refs.reportMonth.addEventListener("change", () => {
    renderReports();
    requestAnimationFrame(renderReportCharts);
  });

  [refs.transactionModal, refs.categoryModal].forEach((backdrop) => {
    backdrop.addEventListener("mousedown", (event) => {
      if (event.target === backdrop) closeModal(backdrop);
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!refs.confirmationModal.hidden) closeModal(refs.confirmationModal);
    else if (!refs.categoryModal.hidden) closeModal(refs.categoryModal);
    else if (!refs.transactionModal.hidden) closeModal(refs.transactionModal);
    else closeSidebar();
  });

  let resizeTimer;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(renderVisibleCharts, 120);
    if (window.innerWidth > 950) closeSidebar();
  });
}

function initialise() {
  const today = new Date();
  refs.todayLabel.textContent = new Intl.DateTimeFormat("en-GH", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(today);
  refs.reportMonth.value = currentMonthString();
  refs.transactionDate.max = todayString();
  setTheme(loadTheme());
  bindEvents();
  renderAll();
}

initialise();
