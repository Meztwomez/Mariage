const detailsButton = document.querySelector("#detailsButton");
const details = document.querySelector("#details");
const form = document.querySelector("#rsvpForm");
const statusEl = document.querySelector("#formStatus");

async function loadConfig() {
  try {
    const response = await fetch("/config.json", { cache: "no-store" });
    if (!response.ok) return;
    const config = await response.json();
    document.title = config.title || document.title;
    document.querySelector("#headline").textContent = config.headline || "";
    document.querySelector("#introText").textContent = config.intro || "";
    document.querySelector("#weddingDate").textContent = config.date || "";
    document.querySelector("#weddingPlace").textContent = config.ceremony || config.place || "";
    document.querySelector("#weddingTime").textContent = config.ceremonyTime || config.time || "";
    document.querySelector("#receptionPlace").textContent = config.reception || "";
    document.querySelector("#receptionTime").textContent = config.receptionTime || "";
  } catch {
    // The static fallback content remains visible if the config cannot load.
  }
}

loadConfig();

detailsButton.addEventListener("click", () => {
  details.scrollIntoView({ behavior: "smooth", block: "start" });
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusEl.textContent = "Enregistrement en cours...";
  statusEl.className = "form-status";

  const payload = Object.fromEntries(new FormData(form).entries());

  try {
    const response = await fetch("/api/rsvp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json();

    if (!response.ok) throw new Error(result.error || "Erreur d'enregistrement.");

    form.reset();
    form.elements.guests.value = "1";
    statusEl.textContent = "Merci, votre réponse a bien été enregistrée.";
    statusEl.classList.add("is-success");
  } catch (error) {
    statusEl.textContent = error.message;
    statusEl.classList.add("is-error");
  }
});
