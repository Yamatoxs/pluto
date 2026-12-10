const STORAGE_KEY = "pluto-diary-v1";
const MEDIA_DB_NAME = "pluto-media-v1";
const LOCAL_MODE_KEY = "pluto-local-mode";
const MAX_IMAGE_SIDE = 900;
const MAX_MEDIA_BYTES = 100 * 1024 * 1024;
const views = ["today", "history", "profile"];
const defaultState = { profile: { name: "", about: "", photo: "", cover: "" }, days: {} };
let state = readState();
let activeDate = dateKey(new Date());
let deferredInstallPrompt = null;
let toastTimer;
let mediaDatabase;
let mediaRenderId = 0;
let mediaUrls = [];

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return saved && typeof saved === "object" ? { ...defaultState, ...saved, profile: { ...defaultState.profile, ...(saved.profile || {}) }, days: saved.days || {} } : structuredClone(defaultState);
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState(message) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    renderAll();
    if (message) showToast(message);
  } catch {
    showToast("O navegador ficou sem espaço para salvar. Remova alguma foto e tente de novo.");
  }
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function dateFromKey(key) {
  const parts = key.split("-").map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function dayData(key = activeDate) {
  if (!state.days[key]) state.days[key] = { plans: [], moments: [], reflection: "" };
  state.days[key].plans ||= [];
  state.days[key].moments ||= [];
  state.days[key].media ||= [];
  state.days[key].reflection ||= "";
  return state.days[key];
}

function formatDate(date, options) {
  return new Intl.DateTimeFormat("pt-BR", options).format(date);
}

function getCurrentWeek(date = dateFromKey(activeDate)) {
  const monday = new Date(date);
  monday.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + index);
    return day;
  });
}

function hasRecord(key) {
  const day = state.days[key];
  return Boolean(day && ((day.plans && day.plans.length) || (day.moments && day.moments.length) || (day.media && day.media.length) || day.reflection));
}

function renderHeader() {
  const date = dateFromKey(activeDate);
  const dateLabel = formatDate(date, { weekday: "long", day: "numeric", month: "long" });
  $("#topbar-date").textContent = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);
  $("#date-eyebrow").textContent = activeDate === dateKey(new Date()) ? "SEU DIÁRIO PESSOAL" : formatDate(date, { weekday: "long", day: "numeric", month: "long" }).toLocaleUpperCase("pt-BR");
  $("#cover-date").textContent = formatDate(date, { day: "2-digit", month: "short" }).replace(".", "").toLocaleUpperCase("pt-BR");
  $("#cover-weekday").textContent = formatDate(date, { weekday: "long" }).toLocaleUpperCase("pt-BR");
  const name = state.profile.name.trim() || "Meu espaço";
  $("#profile-name").textContent = name;
  $("#top-name").textContent = name;
  const initial = name.trim().charAt(0).toLocaleUpperCase("pt-BR") || "P";
  $("#top-avatar").textContent = initial;
  $(".avatar-button").textContent = initial;
  $("#profile-initials").textContent = initial;
  $("#profile-note").textContent = state.profile.about || "Um registro seu, para você voltar quando quiser.";
  $("#profile-photo").hidden = !state.profile.photo;
  if (state.profile.photo) $("#profile-photo").src = state.profile.photo;
  $("#profile-initials").hidden = Boolean(state.profile.photo);
  if (state.profile.cover) {
    $("#profile-cover").style.backgroundImage = "url('" + state.profile.cover + "')";
    $("#profile-cover").classList.add("has-photo");
  } else {
    $("#profile-cover").style.backgroundImage = "";
    $("#profile-cover").classList.remove("has-photo");
  }
  if (state.days[activeDate] && state.days[activeDate].cover) {
    $("#cover-photo-layer").style.backgroundImage = "url('" + state.days[activeDate].cover + "')";
    $("#day-cover").classList.add("has-photo");
  } else {
    $("#cover-photo-layer").style.backgroundImage = "";
    $("#day-cover").classList.remove("has-photo");
  }
  $("#name-field").value = state.profile.name || "";
  $("#about-field").value = state.profile.about || "";
}

function renderWeek() {
  const week = getCurrentWeek();
  const strip = $("#week-strip");
  strip.replaceChildren();
  week.forEach((date) => {
    const key = dateKey(date);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "day-chip" + (key === activeDate ? " is-selected" : "") + (key === dateKey(new Date()) ? " is-today" : "");
    button.setAttribute("aria-pressed", String(key === activeDate));
    button.innerHTML = "<span>" + formatDate(date, { weekday: "short" }).replace(".", "") + "</span><strong>" + date.getDate() + "</strong>" + (hasRecord(key) ? '<i class="day-mark" aria-hidden="true"></i>' : "");
    button.addEventListener("click", () => {
      activeDate = key;
      renderAll();
    });
    strip.append(button);
  });
  const recorded = week.filter((date) => hasRecord(dateKey(date))).length;
  $("#week-summary strong").textContent = String(recorded);
  const dots = $("#week-dots");
  dots.replaceChildren();
  week.forEach((date) => {
    const item = document.createElement("span");
    item.className = "week-dot" + (hasRecord(dateKey(date)) ? " has-record" : "") + (dateKey(date) === dateKey(new Date()) ? " is-current" : "");
    item.innerHTML = "<i aria-hidden=\"true\"></i><span>" + formatDate(date, { weekday: "short" }).replace(".", "") + "</span>";
    dots.append(item);
  });
}

function renderPlans() {
  const day = dayData();
  const list = $("#task-list");
  list.replaceChildren();
  const total = day.plans.length;
  const done = day.plans.filter((plan) => plan.done).length;
  $("#plan-count").textContent = total + (total === 1 ? " plano" : " planos");
  $("#done-count").textContent = done + " concluídos";
  $("#progress-fill").style.width = total ? (done / total * 100) + "%" : "0%";
  day.plans.forEach((plan) => {
    const item = document.createElement("li");
    item.className = "task-item" + (plan.done ? " is-done" : "");
    const checkbox = document.createElement("button");
    checkbox.className = "task-check";
    checkbox.type = "button";
    checkbox.setAttribute("aria-label", (plan.done ? "Marcar como pendente: " : "Marcar como feito: ") + plan.text);
    checkbox.setAttribute("aria-pressed", String(Boolean(plan.done)));
    checkbox.innerHTML = '<svg><use href="#i-check"></use></svg>';
    checkbox.addEventListener("click", () => {
      plan.done = !plan.done;
      saveState(plan.done ? "Plano marcado como feito." : "Plano voltou para a lista.");
    });
    const text = document.createElement("span");
    text.className = "task-text";
    text.textContent = plan.text;
    const remove = document.createElement("button");
    remove.className = "task-delete";
    remove.type = "button";
    remove.setAttribute("aria-label", "Remover plano: " + plan.text);
    remove.innerHTML = '<svg><use href="#i-trash"></use></svg>';
    remove.addEventListener("click", () => {
      day.plans = day.plans.filter((entry) => entry.id !== plan.id);
      saveState("Plano removido.");
    });
    item.append(checkbox, text, remove);
    list.append(item);
  });
  if (!total) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.innerHTML = "<strong>Comece com uma intenção.</strong><span>Adicione algo que queira fazer hoje e volte para registrar como foi.</span>";
    list.append(empty);
  }
  $("#comparison-planned").textContent = String(total);
  $("#comparison-done").textContent = String(done);
  const ratio = total ? Math.max(16, done / total * 100) : 0;
  $("#planned-line").style.width = total ? "100%" : "0%";
  $("#done-line").style.width = ratio + "%";
  $("#comparison-copy").textContent = total ? done + " de " + total + " " + (total === 1 ? "plano concluído" : "planos concluídos") + "." : "Quando você criar planos, o Pluto vai mostrar o que conseguiu fazer.";
}

function renderMoments() {
  const day = dayData();
  const list = $("#timeline-list");
  list.replaceChildren();
  const moments = [...day.moments].sort((a, b) => a.time.localeCompare(b.time));
  moments.forEach((moment) => {
    const item = document.createElement("li");
    item.className = "timeline-item";
    const dot = document.createElement("span");
    dot.className = "timeline-dot";
    dot.setAttribute("aria-hidden", "true");
    const time = document.createElement("time");
    time.className = "timeline-time";
    time.textContent = moment.time;
    const content = document.createElement("div");
    const text = document.createElement("p");
    text.className = "timeline-text";
    text.textContent = moment.text;
    content.append(text);
    if (moment.mood) {
      const mood = document.createElement("span");
      mood.className = "timeline-mood";
      mood.textContent = moment.mood;
      content.append(mood);
    }
    item.append(dot, time, content);
    list.append(item);
  });
  if (!moments.length) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.innerHTML = "<strong>Seu dia ainda está aberto.</strong><span>Guarde um momento quando quiser lembrar dele depois.</span>";
    list.append(empty);
  }
}

function openMediaDatabase() {
  if (mediaDatabase) return mediaDatabase;
  mediaDatabase = new Promise((resolve, reject) => {
    const request = indexedDB.open(MEDIA_DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Não foi possível abrir o armazenamento de mídia."));
  });
  return mediaDatabase;
}

async function saveMediaFile(id, file) {
  const database = await openMediaDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("files", "readwrite");
    transaction.objectStore("files").put(file, id);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("Não foi possível guardar este arquivo."));
    transaction.onabort = () => reject(transaction.error || new Error("O armazenamento recusou este arquivo."));
  });
}

async function getMediaFile(id) {
  const database = await openMediaDatabase();
  return new Promise((resolve, reject) => {
    const request = database.transaction("files", "readonly").objectStore("files").get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error("Não foi possível abrir este arquivo."));
  });
}

async function deleteMediaFile(id) {
  const database = await openMediaDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("files", "readwrite");
    transaction.objectStore("files").delete(id);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("Não foi possível remover este arquivo."));
  });
}

function makeMediaEmptyState() {
  const empty = document.createElement("div");
  empty.className = "media-empty";
  empty.innerHTML = '<span class="media-empty-mark"><svg><use href="#i-image"></use></svg></span><strong>Guarde um passo do seu dia.</strong><p>Importe um vídeo seu em ação ou uma foto ligada ao que viveu.</p>';
  return empty;
}

async function renderMedia() {
  const currentRender = ++mediaRenderId;
  mediaUrls.forEach((url) => URL.revokeObjectURL(url));
  mediaUrls = [];
  const list = $("#media-grid");
  list.replaceChildren();
  const media = [...dayData().media].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (!media.length) {
    list.append(makeMediaEmptyState());
    return;
  }
  for (const record of media) {
    const card = document.createElement("article");
    card.className = "media-item";
    const frame = document.createElement("div");
    frame.className = "media-frame";
    const loading = document.createElement("span");
    loading.className = "media-loading";
    loading.textContent = "Abrindo arquivo…";
    frame.append(loading);
    const info = document.createElement("div");
    info.className = "media-info";
    const title = document.createElement("span");
    title.className = "media-title";
    title.textContent = record.activityLabel || (record.type === "video" ? "Vídeo do dia" : "Foto do dia");
    const actions = document.createElement("span");
    actions.className = "media-actions";
    const time = document.createElement("span");
    time.className = "media-time";
    time.textContent = formatDate(new Date(record.createdAt), { hour: "2-digit", minute: "2-digit" });
    const note = document.createElement("p");
    note.className = "media-note";
    note.textContent = record.caption || "";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "media-remove";
    remove.setAttribute("aria-label", "Remover arquivo de mídia");
    remove.innerHTML = '<svg><use href="#i-trash"></use></svg>';
    remove.addEventListener("click", async () => {
      try {
        await deleteMediaFile(record.id);
        dayData().media = dayData().media.filter((item) => item.id !== record.id);
        saveState("Arquivo removido do seu diário.");
      } catch {
        showToast("Não foi possível remover este arquivo.");
      }
    });
    actions.append(time, remove);
    info.append(title, actions);
    if (record.caption) info.append(note);
    card.append(frame, info);
    list.append(card);
    try {
      const file = await getMediaFile(record.id);
      if (currentRender !== mediaRenderId) return;
      if (!file) {
        loading.textContent = "Este arquivo não está neste aparelho.";
        continue;
      }
      const url = URL.createObjectURL(file);
      mediaUrls.push(url);
      const download = document.createElement("a");
      download.href = url;
      download.download = record.fileName || "pluto-midia";
      download.setAttribute("aria-label", "Baixar arquivo de mídia");
      download.innerHTML = '<svg><use href="#i-arrow"></use></svg>';
      download.title = "Baixar arquivo";
      actions.insertBefore(download, remove);
      if (record.type === "video") {
        const video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";
        video.setAttribute("aria-label", record.activityLabel ? "Vídeo: " + record.activityLabel : "Vídeo do seu dia");
        video.src = url;
        frame.replaceChildren(video);
      } else {
        const image = document.createElement("img");
        image.src = url;
        image.alt = record.activityLabel || record.caption || "Foto guardada no seu diário";
        frame.replaceChildren(image);
      }
    } catch {
      if (currentRender === mediaRenderId) loading.textContent = "Não foi possível abrir este arquivo.";
    }
  }
}

function refreshMediaPlanOptions() {
  const select = $("#media-plan");
  const selected = select.value;
  select.replaceChildren(new Option("Sem plano associado", ""));
  dayData().plans.forEach((plan) => select.add(new Option(plan.text, plan.id)));
  if ([...select.options].some((option) => option.value === selected)) select.value = selected;
}

function renderReflection() {
  const day = dayData();
  const field = $("#reflection-text");
  if (document.activeElement !== field) field.value = day.reflection || "";
  $("#reflection-status").textContent = day.reflection ? "Reflexão guardada neste aparelho." : "Só você verá este registro.";
}

function renderHistory() {
  const keys = Object.keys(state.days).filter(hasRecord).sort((a, b) => b.localeCompare(a));
  const list = $("#history-list");
  list.replaceChildren();
  $("#history-count").textContent = keys.length + (keys.length === 1 ? " dia registrado" : " dias registrados");
  if (!keys.length) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.innerHTML = '<svg><use href="#i-book"></use></svg><strong>Seu histórico começa com o primeiro registro.</strong><span>Planos, momentos e reflexões vão aparecer aqui.</span>';
    list.append(empty);
    return;
  }
  keys.forEach((key) => {
    const day = state.days[key];
    const date = dateFromKey(key);
    const card = document.createElement("button");
    card.type = "button";
    card.className = "history-entry";
    card.setAttribute("aria-label", "Abrir registros de " + formatDate(date, { day: "numeric", month: "long" }));
    const dateBlock = document.createElement("span");
    dateBlock.className = "history-date";
    dateBlock.innerHTML = "<span>" + formatDate(date, { month: "short" }).replace(".", "") + "</span><strong>" + date.getDate() + "</strong>";
    const copy = document.createElement("span");
    copy.className = "history-copy";
    const title = document.createElement("strong");
    title.textContent = day.reflection || (day.moments && day.moments[0] && day.moments[0].text) || ((day.plans || []).length + " planos registrados");
    const details = document.createElement("span");
    details.textContent = (day.plans || []).filter((plan) => plan.done).length + " de " + (day.plans || []).length + " planos feitos · " + (day.moments || []).length + " momentos · " + (day.media || []).length + " mídias";
    copy.append(title, details);
    const arrow = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    arrow.setAttribute("aria-hidden", "true");
    arrow.innerHTML = '<use href="#i-chevron"></use>';
    card.append(dateBlock, copy, arrow);
    card.addEventListener("click", () => {
      activeDate = key;
      switchView("today");
      renderAll();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    list.append(card);
  });
}

function renderAll() {
  renderHeader();
  renderWeek();
  renderPlans();
  renderMoments();
  void renderMedia();
  renderReflection();
  renderHistory();
}

function switchView(name) {
  if (!views.includes(name)) return;
  views.forEach((view) => {
    const section = $("#view-" + view);
    section.hidden = view !== name;
    section.classList.toggle("is-visible", view === name);
  });
  $$('[data-view]').forEach((button) => {
    const active = button.dataset.view === name;
    button.classList.toggle("is-active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  if (name === "profile") {
    $("#name-field").value = state.profile.name || "";
    $("#about-field").value = state.profile.about || "";
  }
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

let authMode = "login";

function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === "signup";
  const reset = mode === "reset";
  $("#auth-title").textContent = signup ? "Crie seu Pluto" : reset ? "Recupere sua senha" : "Entre no seu Pluto";
  $("#auth-description").textContent = signup
    ? "Crie seu espaço pessoal para acompanhar a rotina."
    : reset
      ? "Informe seu e-mail para receber um link de recuperação."
      : "Acompanhe sua rotina e volte aos seus registros quando quiser.";
  $("#auth-name-group").hidden = !signup;
  $("#auth-name").required = signup;
  $("#auth-password-group").hidden = reset;
  $("#auth-password").required = !reset;
  $("#auth-password").autocomplete = signup ? "new-password" : "current-password";
  $("#auth-switch").hidden = reset;
  $("#auth-forgot").hidden = signup || reset;
  $("#auth-back-login").hidden = !reset;
  $("#auth-submit").textContent = signup ? "Criar conta" : reset ? "Enviar link" : "Entrar";
  $$('[data-auth-mode]').forEach((button) => {
    const active = button.dataset.authMode === mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });
  $("#auth-feedback").hidden = true;
  $("#auth-feedback").textContent = "";
}

function showAuthFeedback(message) {
  const feedback = $("#auth-feedback");
  feedback.textContent = message;
  feedback.hidden = false;
}

function showAuthScreen() {
  localStorage.removeItem(LOCAL_MODE_KEY);
  setAuthMode("login");
  $("#app-shell").hidden = true;
  $("#auth-screen").hidden = false;
  window.scrollTo({ top: 0 });
}

function continueLocally() {
  localStorage.setItem(LOCAL_MODE_KEY, "local");
  $("#auth-screen").hidden = true;
  $("#app-shell").hidden = false;
  renderAll();
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) return reject(new Error("Escolha uma imagem."));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível abrir a imagem."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Não foi possível abrir a imagem."));
      image.onload = () => {
        const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.76));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function openDialog(id) {
  const dialog = $("#" + id);
  if (!dialog || dialog.open) return;
  dialog.showModal();
  const field = dialog.querySelector("input:not([type=hidden]):not([type=file]), textarea");
  if (field) setTimeout(() => field.focus(), 40);
}

function closeDialog(form) {
  const dialog = form.closest("dialog");
  if (dialog) dialog.close();
}

$$('[data-view]').forEach((button) => button.addEventListener("click", () => switchView(button.dataset.view)));
$$('[data-auth-mode]').forEach((button) => button.addEventListener("click", () => setAuthMode(button.dataset.authMode)));
$$('[data-open]').forEach((button) => button.addEventListener("click", () => {
  if (button.dataset.open === "media-dialog") refreshMediaPlanOptions();
  openDialog(button.dataset.open);
}));
$("#continue-local").addEventListener("click", continueLocally);
$("#open-auth").addEventListener("click", showAuthScreen);
$("#auth-forgot").addEventListener("click", () => setAuthMode("reset"));
$("#auth-back-login").addEventListener("click", () => setAuthMode("login"));
$("#auth-form").addEventListener("submit", (event) => {
  event.preventDefault();
  showAuthFeedback(authMode === "reset"
    ? "A recuperação por e-mail será ativada quando o Supabase estiver conectado."
    : "A conta ainda não está conectada. Configure o projeto Supabase para entrar ou criar uma conta.");
});
$$('[data-upload]').forEach((button) => button.addEventListener("click", () => $("#" + button.dataset.upload).click()));

$("#task-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = $("#task-input").value.trim();
  if (!text) return;
  dayData().plans.push({ id: crypto.randomUUID(), text, done: false });
  saveState("Plano adicionado ao seu dia.");
  event.currentTarget.reset();
  closeDialog(event.currentTarget);
});

$("#moment-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = $("#moment-input").value.trim();
  if (!text) return;
  const time = formatDate(new Date(), { hour: "2-digit", minute: "2-digit" });
  dayData().moments.push({ id: crypto.randomUUID(), text, mood: $("#moment-mood").value, time });
  saveState("Momento guardado no seu diário.");
  event.currentTarget.reset();
  closeDialog(event.currentTarget);
});

$("#media-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const file = $("#media-file").files[0];
  if (!file) return;
  if (file.size > MAX_MEDIA_BYTES) {
    showToast("Escolha um arquivo de até 100 MB.");
    return;
  }
  const type = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : "";
  if (!type) {
    showToast("Escolha uma foto ou um vídeo compatível.");
    return;
  }
  const id = crypto.randomUUID();
  const plan = dayData().plans.find((item) => item.id === $("#media-plan").value);
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  submit.textContent = "Guardando…";
  try {
    await saveMediaFile(id, file);
    dayData().media.push({
      id,
      type,
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      activityLabel: plan ? plan.text : "",
      caption: $("#media-caption").value.trim(),
      createdAt: new Date().toISOString()
    });
    saveState("Mídia guardada no seu dia.");
    form.reset();
    closeDialog(form);
  } catch {
    showToast("Não foi possível guardar este arquivo neste aparelho.");
  } finally {
    submit.disabled = false;
    submit.textContent = "Guardar no meu dia";
  }
});

$("#reflection-form").addEventListener("submit", (event) => {
  event.preventDefault();
  dayData().reflection = $("#reflection-text").value.trim();
  saveState("Reflexão guardada.");
});

$("#profile-form").addEventListener("submit", (event) => {
  event.preventDefault();
  state.profile.name = $("#name-field").value.trim();
  state.profile.about = $("#about-field").value.trim();
  saveState("Perfil atualizado.");
});

$("#profile-upload").addEventListener("change", async (event) => {
  try {
    state.profile.photo = await compressImage(event.target.files[0]);
    saveState("Foto de perfil atualizada.");
  } catch (error) { showToast(error.message); }
  event.target.value = "";
});

$("#cover-upload").addEventListener("change", async (event) => {
  try {
    state.profile.cover = await compressImage(event.target.files[0]);
    saveState("Capa do perfil atualizada.");
  } catch (error) { showToast(error.message); }
  event.target.value = "";
});

$("#export-data").addEventListener("click", () => {
  const data = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = "pluto-meus-registros-" + dateKey(new Date()) + ".json";
  link.click();
  URL.revokeObjectURL(url);
  showToast("Lista dos seus registros exportada. Os arquivos de mídia continuam no aparelho.");
});

$$('dialog').forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  $(".dialog-dismiss", dialog).addEventListener("submit", (event) => {
    event.preventDefault();
    dialog.close();
  });
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  $("#install-app").hidden = false;
});

$("#install-app").addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  $("#install-app").hidden = true;
});

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

if (localStorage.getItem(LOCAL_MODE_KEY) === "local") {
  $("#auth-screen").hidden = true;
  $("#app-shell").hidden = false;
} else {
  $("#auth-screen").hidden = false;
  $("#app-shell").hidden = true;
}

renderAll();
