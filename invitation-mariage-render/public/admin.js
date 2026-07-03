const loginForm = document.querySelector("#loginForm");
const loginStatus = document.querySelector("#loginStatus");
const dashboard = document.querySelector("#dashboard");
const rowsEl = document.querySelector("#rsvpRows");
const exportLink = document.querySelector("#exportLink");
const tabs = [...document.querySelectorAll(".tab")];
let token = sessionStorage.getItem("adminToken") || "";
let rows = [];
let activeFilter = "all";

function setText(id, value) {
  document.querySelector(id).textContent = value;
}

function formatDate(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

function renderRows() {
  const filtered = activeFilter === "all" ? rows : rows.filter((row) => row.attendance === activeFilter);
  rowsEl.innerHTML = "";

  if (!filtered.length) {
    rowsEl.innerHTML = '<tr><td colspan="6" class="empty-cell">Aucune réponse pour ce filtre.</td></tr>';
    return;
  }

  for (const row of filtered) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${row.firstName} ${row.lastName}</strong></td>
      <td>${row.phone}</td>
      <td><span class="badge ${row.attendance === "yes" ? "yes" : "no"}">${row.attendance === "yes" ? "Présent" : "Absent"}</span></td>
      <td>${row.guests || 1}</td>
      <td>${row.message || ""}</td>
      <td>${formatDate(row.updatedAt)}</td>
    `;
    rowsEl.appendChild(tr);
  }
}

async function loadDashboard() {
  const response = await fetch("/api/admin/rsvps", {
    headers: { Authorization: `Bearer ${token}` }
  });
  const result = await response.json();

  if (!response.ok) throw new Error(result.error || "Connexion expirée.");

  rows = result.rows;
  setText("#statTotal", result.stats.total);
  setText("#statYes", result.stats.yes);
  setText("#statNo", result.stats.no);
  setText("#statGuests", result.stats.guests);
  exportLink.href = `/api/admin/export.csv?token=${encodeURIComponent(token)}`;
  loginForm.classList.add("is-hidden");
  dashboard.classList.remove("is-hidden");
  renderRows();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginStatus.textContent = "Connexion...";
  loginStatus.className = "form-status";

  try {
    const payload = Object.fromEntries(new FormData(loginForm).entries());
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json();

    if (!response.ok) throw new Error(result.error || "Connexion impossible.");

    token = result.token;
    sessionStorage.setItem("adminToken", token);
    await loadDashboard();
  } catch (error) {
    loginStatus.textContent = error.message;
    loginStatus.classList.add("is-error");
  }
});

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((item) => item.classList.remove("is-active"));
    tab.classList.add("is-active");
    activeFilter = tab.dataset.filter;
    renderRows();
  });
});

if (token) {
  loadDashboard().catch(() => sessionStorage.removeItem("adminToken"));
}
