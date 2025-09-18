// === Expense Stash Pro (Local) ===

const LOCAL_KEY = 'expense_stash_v1';
const BUDGET_KEY = 'expense_stash_budgets_v1';

let state = { expenses: [], budgets: {} };
let editingId = null;

function loadState() {
  const saved = localStorage.getItem(LOCAL_KEY);
  const budgets = localStorage.getItem(BUDGET_KEY);
  if (saved) state.expenses = JSON.parse(saved);
  if (budgets) state.budgets = JSON.parse(budgets);
}
function saveState() {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(state.expenses));
  localStorage.setItem(BUDGET_KEY, JSON.stringify(state.budgets));
}

function addExpense(exp) {
  state.expenses.push(exp);
  saveState();
  render();
}
function updateExpense(updated) {
  state.expenses = state.expenses.map(e => e.id === updated.id ? updated : e);
  saveState();
  render();
}
function deleteExpense(id) {
  state.expenses = state.expenses.filter(e => e.id !== id);
  saveState();
  render();
}

// === Rendering ===
function render() {
  renderExpenses();
  renderStats();
  renderCharts();
  renderBudgets();
}

function renderExpenses() {
  const list = document.getElementById("expensesList");
  list.innerHTML = "";

  let filtered = [...state.expenses];
  const search = document.getElementById("search").value.toLowerCase();
  const cat = document.getElementById("filterCat").value;
  const from = document.getElementById("fromDate").value;
  const to = document.getElementById("toDate").value;

  if (search) {
    filtered = filtered.filter(e =>
      e.title.toLowerCase().includes(search) ||
      (e.note && e.note.toLowerCase().includes(search))
    );
  }
  if (cat) filtered = filtered.filter(e => e.category === cat);
  if (from) filtered = filtered.filter(e => e.date >= from);
  if (to) filtered = filtered.filter(e => e.date <= to);

  filtered.sort((a, b) => b.date.localeCompare(a.date));

  for (const e of filtered) {
    const div = document.createElement("div");
    div.className = "expense-item";

    div.innerHTML = `
      <div class="expense-left">
        <div class="exp-title">${e.title}</div>
        <div class="exp-meta">${e.category} • ${e.date}${e.note ? " • " + e.note : ""}</div>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <div class="exp-amt">₹${Number(e.amount).toFixed(2)}</div>
        <div class="controls">
          <button class="btn-ghost" onclick="startEdit('${e.id}')">✏</button>
          <button class="btn-ghost danger" onclick="deleteExpense('${e.id}')">🗑</button>
        </div>
      </div>
    `;
    list.appendChild(div);
  }
}

function renderStats() {
  const total = state.expenses.reduce((a, b) => a + Number(b.amount), 0);
  document.getElementById("totalAmount").textContent = total.toFixed(2);
  document.getElementById("countItems").textContent = state.expenses.length;

  const now = new Date();
  const monthStr = now.toISOString().slice(0, 7);
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());

  const monthTotal = state.expenses.filter(e => e.date.startsWith(monthStr))
    .reduce((a, b) => a + Number(b.amount), 0);
  document.getElementById("monthTotal").textContent = "₹" + monthTotal.toFixed(2);

  const weekTotal = state.expenses.filter(e => new Date(e.date) >= weekStart)
    .reduce((a, b) => a + Number(b.amount), 0);
  document.getElementById("weekTotal").textContent = "₹" + weekTotal.toFixed(2);

  const byMonth = {};
  for (const e of state.expenses) {
    const m = e.date.slice(0, 7);
    byMonth[m] = (byMonth[m] || 0) + Number(e.amount);
  }
  const avg = Object.values(byMonth).reduce((a, b) => a + b, 0) / Math.max(1, Object.keys(byMonth).length);
  document.getElementById("avgMonth").textContent = "₹" + avg.toFixed(2);
}

// === Charts ===
let lineChart, pieChart;
function renderCharts() {
  const ctxLine = document.getElementById("lineChart").getContext("2d");
  const ctxPie = document.getElementById("pieChart").getContext("2d");

  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(d.toISOString().slice(0, 7));
  }
  const monthLabels = months.map(m => m);
  const monthData = months.map(m => state.expenses
    .filter(e => e.date.startsWith(m))
    .reduce((a, b) => a + Number(b.amount), 0));

  if (lineChart) lineChart.destroy();
  lineChart = new Chart(ctxLine, {
    type: "line",
    data: {
      labels: monthLabels,
      datasets: [{
        label: "Expenses",
        data: monthData,
        borderColor: "#7c3aed",
        backgroundColor: "rgba(124,58,237,0.2)",
        tension: 0.3,
        fill: true
      }]
    },
    options: { plugins: { legend: { display: false } } }
  });

  const catTotals = {};
  for (const e of state.expenses) {
    const y = e.date.slice(0, 4);
    if (y === String(now.getFullYear())) {
      catTotals[e.category] = (catTotals[e.category] || 0) + Number(e.amount);
    }
  }
  if (pieChart) pieChart.destroy();
  pieChart = new Chart(ctxPie, {
    type: "pie",
    data: {
      labels: Object.keys(catTotals),
      datasets: [{
        data: Object.values(catTotals),
        backgroundColor: ["#7c3aed","#06b6d4","#f59e0b","#10b981","#ef4444","#8b5cf6"]
      }]
    },
    options: { plugins: { legend: { position: "bottom" } } }
  });
}

// === Budgets ===
function renderBudgets() {
  const wrap = document.getElementById("budgetsWrap");
  wrap.innerHTML = "";

  for (const [cat, limit] of Object.entries(state.budgets)) {
    const spent = state.expenses.filter(e => e.category === cat)
      .reduce((a, b) => a + Number(b.amount), 0);
    const percent = Math.min(100, (spent / limit) * 100);

    const row = document.createElement("div");
    row.className = "budget-row";
    row.innerHTML = `
      <div class="small">${cat}</div>
      <div class="progress"><i style="width:${percent}%"></i></div>
      <div class="small">${spent.toFixed(0)}/${limit}</div>
      <button class="btn-ghost danger" onclick="removeBudget('${cat}')">✕</button>
    `;
    wrap.appendChild(row);
  }
}
function removeBudget(cat) {
  delete state.budgets[cat];
  saveState();
  renderBudgets();
}

// === Editing ===
function startEdit(id) {
  const e = state.expenses.find(x => x.id === id);
  if (!e) return;
  editingId = id;
  document.getElementById("title").value = e.title;
  document.getElementById("amount").value = e.amount;
  document.getElementById("category").value = e.category;
  document.getElementById("date").value = e.date;
  document.getElementById("note").value = e.note || "";

  document.getElementById("addBtn").style.display = "none";
  document.getElementById("updateBtn").style.display = "inline-block";
  document.getElementById("cancelEdit").style.display = "inline-block";
}
function cancelEdit() {
  editingId = null;
  document.getElementById("expense-form")?.reset?.();
  document.getElementById("addBtn").style.display = "inline-block";
  document.getElementById("updateBtn").style.display = "none";
  document.getElementById("cancelEdit").style.display = "none";
}

// === CSV Import/Export ===
function exportCSV() {
  let csv = "Title,Amount,Category,Date,Note\n";
  for (const e of state.expenses) {
    csv += `${e.title},${e.amount},${e.category},${e.date},${e.note||""}\n`;
  }
  const blob = new Blob([csv], {type:"text/csv"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "expenses.csv"; a.click();
  URL.revokeObjectURL(url);
}
function importCSV(text) {
  const lines = text.trim().split("\n").slice(1);
  for (const line of lines) {
    const [title, amount, category, date, note] = line.split(",");
    state.expenses.push({id:Date.now()+Math.random(), title, amount, category, date, note});
  }
  saveState();
  render();
}

// === Event Listeners ===
window.addEventListener("DOMContentLoaded", () => {
  loadState();
  render();

  document.getElementById("addBtn").onclick = () => {
    const title = document.getElementById("title").value.trim();
    const amount = parseFloat(document.getElementById("amount").value);
    const category = document.getElementById("category").value.trim() || "Other";
    const date = document.getElementById("date").value || new Date().toISOString().slice(0,10);
    const note = document.getElementById("note").value.trim();
    if (!title || isNaN(amount)) return alert("Please enter title and amount");
    addExpense({id:Date.now().toString(), title, amount, category, date, note});
    document.getElementById("expense-form")?.reset?.();
  };

  document.getElementById("updateBtn").onclick = () => {
    const title = document.getElementById("title").value.trim();
    const amount = parseFloat(document.getElementById("amount").value);
    const category = document.getElementById("category").value.trim() || "Other";
    const date = document.getElementById("date").value || new Date().toISOString().slice(0,10);
    const note = document.getElementById("note").value.trim();
    if (!title || isNaN(amount)) return alert("Please enter title and amount");
    updateExpense({id:editingId, title, amount, category, date, note});
    cancelEdit();
  };

  document.getElementById("cancelEdit").onclick = cancelEdit;

  document.getElementById("search").oninput = renderExpenses;
  document.getElementById("filterCat").onchange = renderExpenses;
  document.getElementById("fromDate").onchange = renderExpenses;
  document.getElementById("toDate").onchange = renderExpenses;

  document.getElementById("setBudget").onclick = () => {
    const cat = document.getElementById("budgetCat").value.trim();
    const amt = parseFloat(document.getElementById("budgetAmt").value);
    if (!cat || isNaN(amt)) return;
    state.budgets[cat] = amt;
    saveState();
    renderBudgets();
    document.getElementById("budgetCat").value = "";
    document.getElementById("budgetAmt").value = "";
  };

  document.getElementById("exportCsvBtn").onclick = exportCSV;
  document.getElementById("importCsvBtn").onclick = () => document.getElementById("fileInput").click();
  document.getElementById("fileInput").onchange = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => importCSV(reader.result);
    reader.readAsText(file);
  };
  document.getElementById("clearBtn").onclick = () => {
    if (confirm("Clear all expenses and budgets?")) {
      state = {expenses:[],budgets:{}};
      saveState(); render();
    }
  };
});
