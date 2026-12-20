const STORAGE_KEY = "lumen-studio-v1";

const SUBS_GOAL = 1000;
const HOURS_GOAL = 4000;
const SHORTS_GOAL = 10_000_000;

const state = {
  mode: "libre",
  views: 10_000_000,
  likes: 400_000,
  likesLinked: true,
  likeRate: 0.04,
  subs: 200_000,
  path: "long",
  yppSubs: 420,
  yppHours: 1800,
  yppShorts: 2_400_000,
  dailyTarget: 4000,
  rpm: 3.2,
  avgViews: 100_000,
  running: false,
  runProgress: 0,
};

let runTimer = null;

const $ = (id) => document.getElementById(id);

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    Object.assign(state, JSON.parse(raw), { running: false, runProgress: 0 });
  } catch {
    /* keep defaults */
  }
}

function save() {
  const { running, runProgress, ...persist } = state;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(persist));
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function groupThousands(intPart) {
  return String(intPart).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function formatInt(n) {
  const rounded = Math.round(n);
  const sign = rounded < 0 ? "-" : "";
  return sign + groupThousands(Math.abs(rounded));
}

function trimDecimal(value, digits) {
  return value
    .toFixed(digits)
    .replace(".", ",")
    .replace(/,0+$/, "")
    .replace(/(\,\d*[1-9])0+$/, "$1");
}

function formatCompact(n) {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    const value = abs / 1_000_000;
    const digits = value >= 10 ? 1 : 2;
    return `${sign}${trimDecimal(value, digits)}M`;
  }
  if (abs >= 1_000) {
    const value = abs / 1_000;
    const digits = value >= 100 ? 0 : value >= 10 ? 1 : 1;
    return `${sign}${trimDecimal(value, digits)}k`;
  }
  return formatInt(n);
}

function formatMoney(n, digits = 0) {
  const factor = 10 ** digits;
  const rounded = Math.round(n * factor) / factor;
  const sign = rounded < 0 ? "-" : "";
  const abs = Math.abs(rounded);
  const [intPart, fracPart = ""] = abs.toFixed(digits).split(".");
  const grouped = groupThousands(intPart);
  return digits ? `${sign}$${grouped},${fracPart}` : `${sign}$${grouped}`;
}

function formatRpm(n) {
  return formatMoney(n, 2);
}

function setMode(mode) {
  state.mode = mode;
  document.querySelectorAll(".mode").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.mode === mode);
  });
  document.querySelectorAll(".panel").forEach((panel) => {
    panel.classList.toggle("is-active", panel.dataset.panel === mode);
  });
  window.scrollTo(0, 0);
  save();
}

function syncLikeRateFromLikes() {
  if (state.views > 0) state.likeRate = state.likes / state.views;
}

function applyLinkedLikes() {
  if (!state.likesLinked) return;
  state.likes = clamp(Math.round(state.views * state.likeRate), 1000, 4_000_000);
}

function markChips(group, value) {
  document.querySelectorAll(`.chips[data-target="${group}"] button`).forEach((btn) => {
    btn.classList.toggle("is-active", Number(btn.dataset.value) === Number(value));
  });
}

function renderLibre() {
  $("views-slider").value = String(state.views);
  $("likes-slider").value = String(state.likes);
  $("subs-slider").value = String(state.subs);
  $("likes-linked").checked = state.likesLinked;
  $("likes-slider").disabled = state.likesLinked;

  $("libre-views-hero").textContent = formatCompact(state.views);
  $("libre-likes-hero").textContent = formatCompact(state.likes);
  $("libre-subs-hero").textContent = formatCompact(state.subs);
  $("libre-views-out").textContent = formatInt(state.views);
  $("libre-likes-out").textContent = formatInt(state.likes);
  $("libre-subs-out").textContent = formatInt(state.subs);

  const ratio = state.views ? (state.likes / state.views) * 100 : 0;
  $("libre-ratio").textContent = `${ratio.toFixed(1).replace(".", ",")}%`;

  markChips("views", state.views);
  markChips("likes", state.likes);
  markChips("subs", state.subs);
}

function progress(current, goal) {
  return clamp((current / goal) * 100, 0, 100);
}

function renderMonetization() {
  $("ypp-subs").value = String(state.yppSubs);
  $("ypp-hours").value = String(state.yppHours);
  $("ypp-shorts").value = String(state.yppShorts);

  document.querySelectorAll(".path-switch button").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.path === state.path);
  });

  $("req-hours").classList.toggle("is-hidden", state.path !== "long");
  $("req-shorts").classList.toggle("is-hidden", state.path !== "shorts");

  $("ypp-subs-label").textContent = `${formatInt(state.yppSubs)} / ${formatInt(SUBS_GOAL)}`;
  $("ypp-hours-label").textContent = `${formatInt(state.yppHours)} / ${formatInt(HOURS_GOAL)}`;
  $("ypp-shorts-label").textContent = `${formatCompact(state.yppShorts)} / 10M`;

  $("ypp-subs-bar").style.width = `${progress(state.yppSubs, SUBS_GOAL)}%`;
  $("ypp-hours-bar").style.width = `${progress(state.yppHours, HOURS_GOAL)}%`;
  $("ypp-shorts-bar").style.width = `${progress(state.yppShorts, SHORTS_GOAL)}%`;

  const subsOk = state.yppSubs >= SUBS_GOAL;
  const hoursOk = state.yppHours >= HOURS_GOAL;
  const shortsOk = state.yppShorts >= SHORTS_GOAL;
  const pathOk = state.path === "long" ? hoursOk : shortsOk;
  const ready = subsOk && pathOk;

  $("ypp-title").textContent = ready ? "Umbrales cubiertos" : "Aún no cumples";
  $("ypp-copy").textContent = ready
    ? "En esta simulación ya llegas a 1.000 suscriptores y a la vía de horas elegida."
    : "Hace falta 1.000 suscriptores y 4.000 horas públicas, o 10M de vistas de Shorts en 90 días.";

  const missingSubs = Math.max(0, SUBS_GOAL - state.yppSubs);
  const missingHours = Math.max(0, HOURS_GOAL - state.yppHours);
  const missingShorts = Math.max(0, SHORTS_GOAL - state.yppShorts);
  const items = [];

  if (missingSubs) {
    items.push(`Faltan ${formatInt(missingSubs)} suscriptores para el mínimo de 1.000.`);
  } else {
    items.push("Suscriptores: mínimo cubierto.");
  }

  if (state.path === "long") {
    if (missingHours) {
      const videos = Math.ceil(missingHours / 3.2);
      items.push(
        `Faltan ${formatInt(missingHours)} horas. Con una media de 3,2 horas por vídeo harían falta unos ${formatInt(videos)} vídeos largos.`
      );
    } else {
      items.push("Horas de visualización: mínimo cubierto.");
    }
  } else if (missingShorts) {
    const shorts = Math.ceil(missingShorts / 80_000);
    items.push(
      `Faltan ${formatCompact(missingShorts)} vistas de Shorts. Con 80k de media harían falta unos ${formatInt(shorts)} Shorts.`
    );
  } else {
    items.push("Vistas de Shorts: mínimo cubierto.");
  }

  items.push("Este plan es orientativo. YouTube revisa el canal antes de activar anuncios.");
  $("ypp-plan").innerHTML = items.map((item) => `<li>${item}</li>`).join("");
}

function viewsNeeded() {
  return Math.ceil((state.dailyTarget / state.rpm) * 1000);
}

function renderMoney() {
  $("money-slider").value = String(state.dailyTarget);
  $("rpm-slider").value = String(state.rpm);
  $("avg-slider").value = String(state.avgViews);

  const views = viewsNeeded();
  const videos = Math.max(1, Math.ceil(views / state.avgViews));

  $("money-target-hero").textContent = formatMoney(state.dailyTarget);
  $("money-target-out").textContent = formatMoney(state.dailyTarget);
  $("rpm-out").textContent = formatRpm(state.rpm);
  $("avg-out").textContent = formatInt(state.avgViews);
  $("money-need").textContent = `Con un RPM de ${formatRpm(state.rpm)} hacen falta ${formatInt(views)} visitas al día.`;
  $("need-views").textContent = formatCompact(views);
  $("need-views-month").textContent = formatCompact(views * 30);
  $("need-month").textContent = formatMoney(state.dailyTarget * 30);
  $("need-videos").textContent = formatInt(videos);

  markChips("money", state.dailyTarget);
  markChips("rpm", state.rpm);
  renderRun();
}

function renderRun() {
  const views = viewsNeeded();
  const revenue = state.dailyTarget * state.runProgress;
  const currentViews = views * state.runProgress;
  const minutes = Math.round(state.runProgress * 24 * 60);
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");

  $("run-bar").style.width = `${state.runProgress * 100}%`;
  $("run-revenue").textContent = formatMoney(revenue);
  $("run-views").textContent = formatCompact(currentViews);
  $("run-hour").textContent = `${hh}:${mm}`;

  const btn = $("run-btn");
  btn.classList.toggle("is-running", state.running);
  btn.textContent = state.running ? "Parar" : state.runProgress >= 1 ? "Otra vez" : "Ejecutar";

  if (state.running) {
    $("run-status").textContent = "Simulando el día…";
  } else if (state.runProgress >= 1) {
    $("run-status").textContent = `Día cerrado · ${formatMoney(state.dailyTarget)}`;
  } else if (state.runProgress > 0) {
    $("run-status").textContent = "Simulación en pausa";
  } else {
    $("run-status").textContent = "Listo para ejecutar";
  }
}

function render() {
  renderLibre();
  renderMonetization();
  renderMoney();
}

function stopRun() {
  state.running = false;
  if (runTimer) {
    clearInterval(runTimer);
    runTimer = null;
  }
  renderRun();
}

function startRun() {
  if (state.runProgress >= 1) state.runProgress = 0;
  state.running = true;
  const started = performance.now() - state.runProgress * 12000;
  runTimer = setInterval(() => {
    const elapsed = performance.now() - started;
    state.runProgress = clamp(elapsed / 12000, 0, 1);
    if (state.runProgress >= 1) stopRun();
    else renderRun();
  }, 50);
  renderRun();
}

function bind() {
  document.querySelectorAll(".mode").forEach((btn) => {
    btn.addEventListener("click", () => setMode(btn.dataset.mode));
  });

  $("views-slider").addEventListener("input", (event) => {
    state.views = Number(event.target.value);
    applyLinkedLikes();
    renderLibre();
    save();
  });

  $("likes-slider").addEventListener("input", (event) => {
    state.likes = Number(event.target.value);
    state.likesLinked = false;
    $("likes-linked").checked = false;
    syncLikeRateFromLikes();
    renderLibre();
    save();
  });

  $("likes-linked").addEventListener("change", (event) => {
    state.likesLinked = event.target.checked;
    if (state.likesLinked) applyLinkedLikes();
    else syncLikeRateFromLikes();
    renderLibre();
    save();
  });

  $("subs-slider").addEventListener("input", (event) => {
    state.subs = Number(event.target.value);
    renderLibre();
    save();
  });

  document.querySelectorAll('.chips[data-target="views"] button').forEach((btn) => {
    btn.addEventListener("click", () => {
      state.views = Number(btn.dataset.value);
      applyLinkedLikes();
      renderLibre();
      save();
    });
  });

  document.querySelectorAll('.chips[data-target="likes"] button').forEach((btn) => {
    btn.addEventListener("click", () => {
      state.likes = Number(btn.dataset.value);
      state.likesLinked = false;
      syncLikeRateFromLikes();
      renderLibre();
      save();
    });
  });

  document.querySelectorAll('.chips[data-target="subs"] button').forEach((btn) => {
    btn.addEventListener("click", () => {
      state.subs = Number(btn.dataset.value);
      renderLibre();
      save();
    });
  });

  document.querySelectorAll(".path-switch button").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.path = btn.dataset.path;
      renderMonetization();
      save();
    });
  });

  $("ypp-subs").addEventListener("input", (event) => {
    state.yppSubs = Number(event.target.value);
    renderMonetization();
    save();
  });
  $("ypp-hours").addEventListener("input", (event) => {
    state.yppHours = Number(event.target.value);
    renderMonetization();
    save();
  });
  $("ypp-shorts").addEventListener("input", (event) => {
    state.yppShorts = Number(event.target.value);
    renderMonetization();
    save();
  });

  $("money-slider").addEventListener("input", (event) => {
    state.dailyTarget = Number(event.target.value);
    if (state.running) stopRun();
    state.runProgress = 0;
    renderMoney();
    save();
  });
  $("rpm-slider").addEventListener("input", (event) => {
    state.rpm = Number(event.target.value);
    if (state.running) stopRun();
    state.runProgress = 0;
    renderMoney();
    save();
  });
  $("avg-slider").addEventListener("input", (event) => {
    state.avgViews = Number(event.target.value);
    renderMoney();
    save();
  });

  document.querySelectorAll('.chips[data-target="money"] button').forEach((btn) => {
    btn.addEventListener("click", () => {
      state.dailyTarget = Number(btn.dataset.value);
      if (state.running) stopRun();
      state.runProgress = 0;
      renderMoney();
      save();
    });
  });

  document.querySelectorAll('.chips[data-target="rpm"] button').forEach((btn) => {
    btn.addEventListener("click", () => {
      state.rpm = Number(btn.dataset.value);
      if (state.running) stopRun();
      state.runProgress = 0;
      renderMoney();
      save();
    });
  });

  $("run-btn").addEventListener("click", () => {
    if (state.running) stopRun();
    else startRun();
  });
}

load();
applyLinkedLikes();
bind();
setMode(state.mode);
render();
