import { config } from "./config.js";

const DAY_COUNT = 24;
const PIECES_PER_DAY = 42;
const DEMO_PASSWORD = "advent";
const DEMO_PROGRESS_KEY = "christmas-puzzle-2026-progress";
const DEMO_ADMIN_KEY = "christmas-puzzle-2026-admin";
const demoMode =
  !config.supabaseUrl && !config.supabasePublishableKey && !config.adminEmail;

const board = document.querySelector("#board");
const adminButton = document.querySelector("#admin-button");
const dialog = document.querySelector("#admin-dialog");
const passwordInput = document.querySelector("#password");
const loginButton = document.querySelector("#login-button");
const loginError = document.querySelector("#login-error");
const status = document.querySelector("#board-status");
const cards = new Map();
const pending = new Set();

let completed = new Set();
let isAdmin = false;
let ready = false;
let supabase;
let statusError = "";
let refreshSequence = 0;

for (let row = 0; row < 4; row += 1) {
  for (let column = 0; column < 6; column += 1) {
    const day = column * 4 + row + 1;
    const card = document.createElement("button");
    card.type = "button";
    card.className = "card";
    card.style.setProperty("--image-x", `${column * 20}%`);
    card.style.setProperty("--image-y", `${(row * 100) / 3}%`);
    card.innerHTML = `
      <span class="card-inner" aria-hidden="true">
        <span class="card-face card-cover">
          <span class="flake">❄</span><span class="flake">❄</span>
          <span class="flake">❄</span><span class="flake">❄</span>
          <span class="medallion"><span class="day">${day}</span></span>
        </span>
        <span class="card-face card-image"></span>
      </span>`;
    card.addEventListener("click", () => toggleDay(day));
    cards.set(day, card);
    board.append(card);
  }
}

function render() {
  for (const [day, card] of cards) {
    const done = completed.has(day);
    card.classList.toggle("is-completed", done);
    card.classList.toggle("is-pending", pending.has(day));
    card.disabled = !ready || !isAdmin || pending.has(day);
    card.setAttribute(
      "aria-label",
      `Section ${day}, ${done ? "completed" : "unfinished"}`,
    );
    card.setAttribute("aria-pressed", String(done));
  }

  document.querySelector("#completed-count").textContent = completed.size;
  document.querySelector("#piece-count").textContent = (
    completed.size * PIECES_PER_DAY
  ).toLocaleString("en-US");
  document.querySelector("#percentage").textContent =
    `${Math.round((completed.size / DAY_COUNT) * 100)}%`;
  document.querySelector("#progress").value = completed.size;

  adminButton.textContent = isAdmin ? "Lock editing" : "Unlock editing";
  adminButton.disabled = !ready;
  status.classList.toggle("is-error", Boolean(statusError));
  status.textContent =
    statusError ||
    (ready
      ? isAdmin
        ? "Tap a section to update progress."
        : "Follow along as we put the puzzle together."
      : "Loading progress…");
}

function updateCountdown() {
  const christmas = new Date("2026-12-25T00:00:00-08:00");
  const seconds = Math.max(
    0,
    Math.ceil((christmas.getTime() - Date.now()) / 1000),
  );
  const days = Math.floor(seconds / (24 * 60 * 60));
  const hours = Math.floor(seconds / (60 * 60)) % 24;
  const minutes = Math.floor(seconds / 60) % 60;
  const remainingSeconds = seconds % 60;
  const clock = [hours, minutes, remainingSeconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
  document.querySelector("#countdown").textContent =
    seconds === 0 ? "Merry Christmas!" : `${days}d ${clock}`;
}

function loadDemoProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(DEMO_PROGRESS_KEY) || "[]");
    completed = new Set(
      Array.isArray(saved)
        ? saved.filter(
            (day) => Number.isInteger(day) && day >= 1 && day <= DAY_COUNT,
          )
        : [],
    );
    statusError = "";
  } catch {
    statusError = "Local progress could not be loaded.";
  }
  ready = true;
  render();
}

function setDemoAdmin(value) {
  isAdmin = value;
  try {
    sessionStorage.setItem(DEMO_ADMIN_KEY, String(value));
  } catch {
    // Editing still works for the current page when session storage is unavailable.
  }
}

async function loadSharedProgress() {
  const sequence = ++refreshSequence;
  const { data, error } = await supabase
    .from("advent_progress")
    .select("day, completed");
  if (sequence !== refreshSequence) return;

  if (error || data.length !== DAY_COUNT) {
    statusError = "Progress is unavailable. Please refresh to try again.";
  } else {
    completed = new Set(
      data.filter((section) => section.completed).map((section) => section.day),
    );
    statusError = "";
    ready = true;
  }
  render();
}

function applySession(session) {
  isAdmin = Boolean(
    session?.user?.email &&
    session.user.email.toLowerCase() === config.adminEmail.toLowerCase(),
  );
  render();
}

async function toggleDay(day) {
  if (!ready || !isAdmin || pending.has(day)) return;

  const nextState = !completed.has(day);
  statusError = "";

  if (demoMode) {
    const next = new Set(completed);
    if (nextState) next.add(day);
    else next.delete(day);
    try {
      localStorage.setItem(DEMO_PROGRESS_KEY, JSON.stringify([...next]));
      completed = next;
    } catch {
      statusError = "Could not save progress in this browser.";
    }
    render();
    return;
  }

  pending.add(day);
  render();
  try {
    const { data, error } = await supabase
      .from("advent_progress")
      .update({ completed: nextState })
      .eq("day", day)
      .select("completed")
      .single();
    if (error) throw error;
    if (data.completed) completed.add(day);
    else completed.delete(day);
  } catch {
    statusError = "Could not save this section. Please try again.";
  } finally {
    pending.delete(day);
    render();
  }
}

adminButton.addEventListener("click", async () => {
  if (!isAdmin) {
    loginError.hidden = true;
    passwordInput.value = "";
    dialog.showModal();
    passwordInput.focus();
    return;
  }

  if (demoMode) {
    setDemoAdmin(false);
  } else {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) statusError = "Could not lock editing. Please try again.";
    else isAdmin = false;
  }
  render();
});

document
  .querySelector("#cancel-login")
  .addEventListener("click", () => dialog.close());

document
  .querySelector("#admin-form")
  .addEventListener("submit", async (event) => {
    event.preventDefault();
    loginButton.disabled = true;
    loginError.hidden = true;

    try {
      if (demoMode) {
        if (passwordInput.value !== DEMO_PASSWORD)
          throw new Error("Invalid password");
        setDemoAdmin(true);
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: config.adminEmail,
          password: passwordInput.value,
        });
        if (error) throw error;
        applySession(data.session);
      }
      statusError = "";
      dialog.close();
      render();
    } catch {
      loginError.textContent =
        "Could not unlock editing. Check your password and try again.";
      loginError.hidden = false;
      passwordInput.focus();
    } finally {
      loginButton.disabled = false;
      passwordInput.value = "";
    }
  });

async function initialize() {
  render();
  updateCountdown();
  setInterval(updateCountdown, 1000);

  if (demoMode) {
    document.querySelector("#demo-label").hidden = false;
    document.querySelector("#demo-hint").hidden = false;
    try {
      isAdmin = sessionStorage.getItem(DEMO_ADMIN_KEY) === "true";
    } catch {
      isAdmin = false;
    }
    loadDemoProgress();
    window.addEventListener("storage", (event) => {
      if (event.key === DEMO_PROGRESS_KEY || event.key === null)
        loadDemoProgress();
    });
    return;
  }

  if (
    !config.supabaseUrl ||
    !config.supabasePublishableKey ||
    !config.adminEmail
  ) {
    statusError = "Complete the Supabase configuration to connect this page.";
    render();
    return;
  }

  try {
    const { createClient } =
      await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
    supabase = createClient(config.supabaseUrl, config.supabasePublishableKey);
    supabase.auth.onAuthStateChange((_event, session) => applySession(session));
    const { data } = await supabase.auth.getSession();
    applySession(data.session);
    await loadSharedProgress();

    supabase
      .channel("advent-progress")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "advent_progress" },
        loadSharedProgress,
      )
      .subscribe((subscriptionStatus) => {
        if (subscriptionStatus === "SUBSCRIBED") loadSharedProgress();
      });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) loadSharedProgress();
    });
  } catch {
    statusError =
      "Could not connect to shared progress. Please refresh to try again.";
    render();
  }
}

initialize();
