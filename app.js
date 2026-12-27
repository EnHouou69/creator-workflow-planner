// CREATOR WORKFLOW PLANNER

const STORAGE_KEY = "creatorIdeas";
const STATUSES = ["Idea", "Planning", "Scripting", "Editing", "Ready to publish", "Published"];
const TASKS = ["Research", "Write script", "Film", "Edit", "Thumbnail", "Title and description"];
const PRIORITIES = { "": "None", low: "Low", medium: "Medium", high: "High" };
const RANK = { high: 3, medium: 2, low: 1, "": 0 };
const REPEATS = { "": "Does not repeat", weekly: "Every week", fortnightly: "Every 2 weeks", monthly: "Every month" };
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const TEMPLATES = {
  "Basic": {
    script: "HOOK (first 10 seconds)\n\n\nINTRO (what viewers will get)\n\n\nMAIN POINTS\n1.\n2.\n3.\n\nCALL TO ACTION\n",
    steps: []
  },
  "Tutorial": {
    script: "HOOK (show the finished result)\n\n\nWHAT YOU NEED\n\n\nSTEPS\n1.\n2.\n3.\n\nCOMMON MISTAKES\n\n\nRECAP AND CALL TO ACTION\n",
    steps: ["Screen recording"]
  },
  "Product review": {
    script: "HOOK (your verdict in one line)\n\n\nWHO IT IS FOR\n\n\nWHAT IS GOOD\n\n\nWHAT IS NOT\n\n\nPRICE AND ALTERNATIVES\n\n\nFINAL VERDICT\n",
    steps: ["Test the product", "Add sponsorship disclosure"]
  },
  "Vlog": {
    script: "OPENING MOMENT\n\n\nTODAY'S PLAN\n\n\nSCENES TO CAPTURE\n1.\n2.\n3.\n\nCLOSING THOUGHT\n",
    steps: ["Collect B-roll"]
  },
  "Short video": {
    script: "HOOK (first 2 seconds)\n\n\nONE IDEA\n\n\nPAYOFF\n",
    steps: ["Add captions"]
  }
};

const $ = id => document.getElementById(id);

// ---------- Settings ----------

function readSetting(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch (error) {
    return fallback;
  }
}

function saveSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.error(error);
  }
}

// ---------- Dates ----------

// Local date as YYYY-MM-DD
function dateKey(date) {
  const pad = n => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function today() {
  return dateKey(new Date());
}

function parseDate(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(key, count) {
  const date = parseDate(key);
  date.setDate(date.getDate() + count);
  return dateKey(date);
}

function daysBetween(from, to) {
  return Math.round((parseDate(to) - parseDate(from)) / 86400000);
}

function relativeDay(key) {
  const days = daysBetween(today(), key);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days > 1) return `in ${days} days`;
  return days === -1 ? "1 day late" : `${-days} days late`;
}

// The next date in a repeating schedule
function nextDate(key, repeat) {
  if (repeat === "weekly") return addDays(key, 7);
  if (repeat === "fortnightly") return addDays(key, 14);
  const date = parseDate(key);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 2, 0).getDate();
  return dateKey(new Date(date.getFullYear(), date.getMonth() + 1, Math.min(date.getDate(), lastDay)));
}

function startOfWeek(key) {
  return addDays(key, -parseDate(key).getDay());
}

// ---------- Storage ----------

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

function textList(value) {
  const items = Array.isArray(value) ? value.map(item => String(item).trim()).filter(Boolean) : [];
  return [...new Set(items)];
}

// Fill in missing fields, so ideas saved by older versions still work
function normalise(item, index) {
  const status = STATUSES.includes(item.status) ? item.status : "Idea";
  const publishDate = validDate(item.publishDate);
  const steps = textList(item.steps).filter(step => !TASKS.includes(step));
  return {
    id: Number(item.id) || Date.now() + index,
    title: String(item.title || "Untitled"),
    status,
    publishDate,
    notes: String(item.notes || ""),
    script: String(item.script || ""),
    links: String(item.links || ""),
    priority: Object.hasOwn(PRIORITIES, item.priority) ? item.priority : "",
    repeat: Object.hasOwn(REPEATS, item.repeat) ? item.repeat : "",
    tags: textList(textList(item.tags).map(tag => tag.toLowerCase())),
    steps,
    done: textList(item.done).filter(task => TASKS.includes(task) || steps.includes(task)),
    focusMinutes: Number(item.focusMinutes) > 0 ? Number(item.focusMinutes) : 0,
    publishedOn: status === "Published" ? validDate(item.publishedOn) || publishDate : ""
  };
}

function parseIdeas(text) {
  const data = JSON.parse(text);
  if (!Array.isArray(data) || data.some(item => !item || typeof item !== "object")) {
    throw new Error("Not a list of ideas");
  }
  return data.map(normalise);
}

function showMessage(text) {
  $("message").textContent = text;
}

function loadIdeas() {
  let stored = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
    return stored ? parseIdeas(stored) : [];
  } catch (error) {
    console.error(error);
    // Keep a copy of unreadable data before anything overwrites it
    if (stored) saveSetting(STORAGE_KEY + "-unreadable", stored);
    showMessage("Saved ideas could not be loaded.");
    return [];
  }
}

function saveIdeas() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ideas));
    showMessage("");
  } catch (error) {
    console.error(error);
    showMessage("Your browser could not save. Export a backup before closing this page.");
  }
}

// ---------- State ----------

let ideas = loadIdeas();
let editingId = null;
let openedValues = "";
let view = readSetting("creatorView", "board");
let tab = readSetting("creatorTab", "videos");
let calendarView = readSetting("creatorCalendar", "month");
let cursor = today(); // the date the calendar is showing

function update() {
  saveIdeas();
  render();
}

function newId() {
  return ideas.reduce((id, idea) => Math.max(id, idea.id + 1), Date.now());
}

// ---------- Helpers ----------

function isOverdue(idea) {
  return idea.status !== "Published" && idea.publishDate !== "" && idea.publishDate < today();
}

function inProduction(idea) {
  return !["Idea", "Published"].includes(idea.status);
}

function matches(idea, filter) {
  if (filter === "All") return true;
  if (filter === "Overdue") return isOverdue(idea);
  if (filter === "In production") return inProduction(idea);
  return idea.status === filter;
}

function parseTags(text) {
  return textList(text.split(",").map(tag => tag.trim().replace(/^#/, "").toLowerCase()));
}

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function makeButton(text, className, onClick) {
  const button = make("button", text, className);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

function fillOptions(select, options) {
  Object.entries(options).forEach(([value, label]) => select.add(new Option(label, value)));
}

function tagChip(tag) {
  const chip = make("span", "#" + tag, "chip");
  const hue = [...tag].reduce((sum, letter) => sum + letter.codePointAt(0) * 37, 0) % 360;
  chip.style.setProperty("--hue", hue);
  return chip;
}

function toast(text, undo) {
  const box = make("div", "", "toast");
  box.append(make("span", text));
  if (undo) {
    box.append(makeButton("Undo", "secondary", () => {
      box.remove();
      undo();
    }));
  }
  $("toasts").append(box);
  // Keep three at most, dropping plain messages before ones with Undo
  while ($("toasts").children.length > 3) {
    const plain = [...$("toasts").children].find(item => !item.querySelector("button"));
    (plain || $("toasts").firstElementChild).remove();
  }
  setTimeout(() => box.remove(), undo ? 10000 : 4000);
}

// ---------- Actions ----------

// Changes a status and, for repeating videos, schedules the next one
function changeStatus(idea, status) {
  if (idea.status === status) return "";
  idea.status = status;
  if (status !== "Published") {
    idea.publishedOn = "";
    return "";
  }
  idea.publishedOn = idea.publishDate && idea.publishDate < today() ? idea.publishDate : today();
  if (!idea.repeat) return "";

  let date = nextDate(idea.publishDate || today(), idea.repeat);
  while (date <= today()) date = nextDate(date, idea.repeat);
  ideas.push(normalise({ ...idea, id: newId(), status: "Idea", publishDate: date, script: "", done: [], focusMinutes: 0 }, 0));
  idea.repeat = ""; // the new copy carries the schedule from now on
  return `Next one scheduled for ${date}`;
}

function setStatus(id, status) {
  const idea = ideas.find(i => i.id === id);
  if (!idea || idea.status === status) return;
  const note = changeStatus(idea, status);
  update();
  toast(note || `Moved to ${status}`);
}

function deleteIdea(idea) {
  const position = ideas.indexOf(idea);
  ideas.splice(position, 1);
  update();
  toast(`Deleted "${idea.title}"`, () => {
    ideas.splice(position, 0, idea);
    update();
  });
}

function addIdea(details) {
  ideas.push(normalise({ ...details, id: newId() }, 0));
  update();
  toast("Video added");
}

// Lets an element receive a dragged video
function dropTarget(element, type, onDrop) {
  element.addEventListener("dragover", event => {
    if (!event.dataTransfer.types.includes(type)) return;
    event.preventDefault();
    element.classList.add("drop");
  });
  element.addEventListener("dragleave", event => {
    if (!element.contains(event.relatedTarget)) element.classList.remove("drop");
  });
  element.addEventListener("drop", event => {
    event.preventDefault();
    element.classList.remove("drop");
    onDrop(Number(event.dataTransfer.getData(type)));
  });
}

function draggable(element, type, id) {
  element.draggable = true;
  element.addEventListener("dragstart", event => event.dataTransfer.setData(type, id));
}

// ---------- Display ----------

function render() {
  renderCounts();
  renderNextUpload();
  renderTagFilter();
  renderList();
  renderCalendar();
  renderFocusVideos();
  renderInsights();
}

function showTab(name) {
  tab = ["videos", "calendar", "focus", "insights"].includes(name) ? name : "videos";
  saveSetting("creatorTab", tab);
  document.querySelectorAll("[data-tab]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.tab === tab));
    $("tab-" + button.dataset.tab).hidden = button.dataset.tab !== tab;
  });
}

function renderCounts() {
  $("total-count").textContent = ideas.length;
  $("production-count").textContent = ideas.filter(inProduction).length;
  $("published-count").textContent = ideas.filter(i => i.status === "Published").length;
  $("overdue-count").textContent = ideas.filter(isOverdue).length;
  document.querySelectorAll(".stat").forEach(stat =>
    stat.setAttribute("aria-pressed", String(stat.dataset.filter === $("status-filter").value)));
}

// Countdown to the next planned video
function renderNextUpload() {
  const next = ideas
    .filter(i => i.status !== "Published" && i.publishDate >= today())
    .sort((a, b) => a.publishDate.localeCompare(b.publishDate))[0];
  $("next-upload").textContent = next
    ? `Next upload: ${next.title} (${relativeDay(next.publishDate)})`
    : "No upcoming upload scheduled.";
}

function renderTagFilter() {
  const select = $("tag-filter");
  const chosen = select.value;
  const tags = [...new Set(ideas.flatMap(i => i.tags))].sort();
  select.replaceChildren(new Option("All tags", ""), ...tags.map(tag => new Option("#" + tag, tag)));
  select.value = tags.includes(chosen) ? chosen : "";
}

function renderList() {
  const search = $("idea-search").value.toLowerCase().replace(/^#/, "");
  const status = $("status-filter").value;
  const tag = $("tag-filter").value;
  const order = $("sort-order").value;
  // Ideas without a date go last
  const byDate = (a, b) => (a.publishDate || "9999").localeCompare(b.publishDate || "9999");

  const shown = ideas
    .filter(i => [i.title, i.notes, i.script, ...i.tags].some(text => text.toLowerCase().includes(search)))
    .filter(i => matches(i, status) && (!tag || i.tags.includes(tag)))
    .sort((a, b) => {
      if (order === "title") return a.title.localeCompare(b.title);
      if (order === "newest") return b.id - a.id;
      if (order === "priority") return RANK[b.priority] - RANK[a.priority] || byDate(a, b);
      return byDate(a, b);
    });

  const list = $("ideas-list");
  list.className = view;
  $("board-hint").hidden = view !== "board";
  $("board-view").setAttribute("aria-pressed", String(view === "board"));
  $("list-view").setAttribute("aria-pressed", String(view === "list"));

  if (shown.length === 0) {
    const empty = make("div", "", "empty-state");
    empty.append(
      make("h3", ideas.length ? "No matching ideas found." : "Your next video starts here."),
      make("p", ideas.length ? "Try another search or filter." : "Use quick add or press + New video.", "muted")
    );
    list.className = "list";
    list.replaceChildren(empty);
    return;
  }

  if (view === "list") {
    list.replaceChildren(...shown.map(makeCard));
    return;
  }

  list.replaceChildren(...STATUSES.map(name => {
    const column = make("div", "", "column");
    const inColumn = shown.filter(i => i.status === name);
    column.append(make("h3", `${name} (${inColumn.length})`), ...inColumn.map(makeCard));
    dropTarget(column, "text/idea-status", id => setStatus(id, name));
    return column;
  }));
}

function makeCard(idea) {
  const card = make("article", "", "idea-card" + (isOverdue(idea) ? " overdue" : ""));
  card.append(make("h3", idea.title));

  const chips = make("div", "", "chips");
  if (idea.priority) chips.append(make("span", PRIORITIES[idea.priority] + " priority", "chip " + idea.priority));
  if (idea.repeat) chips.append(make("span", "↻ " + REPEATS[idea.repeat], "chip"));
  chips.append(...idea.tags.map(tagChip));
  if (chips.children.length) card.append(chips);

  let date = "No publishing date set.";
  if (idea.publishDate) {
    date = "Target date: " + idea.publishDate;
    if (idea.status !== "Published") date += ` (${relativeDay(idea.publishDate)})`;
  }
  card.append(make("p", date, "muted"));

  const total = TASKS.length + idea.steps.length;
  const progress = make("progress");
  progress.max = total;
  progress.value = idea.done.length;
  progress.setAttribute("aria-label", "Checklist progress");

  const details = [`${idea.done.length} of ${total} steps done`];
  if (idea.focusMinutes) details.push(`${idea.focusMinutes} min focused`);
  card.append(make("p", details.join(" · "), "muted"), progress);
  if (idea.notes) card.append(make("p", idea.notes, "muted notes"));

  const select = make("select");
  select.setAttribute("aria-label", "Status of " + idea.title);
  STATUSES.forEach(name => select.add(new Option(name, name)));
  select.value = idea.status;
  select.addEventListener("change", () => setStatus(idea.id, select.value));
  if (view === "board") draggable(card, "text/idea-status", idea.id);

  const actions = make("div", "", "row");
  actions.append(makeButton("Edit", "", () => openEditor(idea)));
  if (idea.status !== "Published") {
    actions.append(makeButton("Focus", "secondary", () => {
      $("focus-video").value = idea.id;
      timer.ideaId = idea.id;
      saveTimer();
      showTab("focus");
    }));
  }
  actions.append(makeButton("Delete", "danger", () => deleteIdea(idea)));

  card.append(select, actions);
  return card;
}

// ---------- Calendar ----------

function videoButton(idea) {
  const button = makeButton(idea.title, "event " + idea.priority, () => openEditor(idea));
  button.title = `${idea.title} (${idea.status})`;
  draggable(button, "text/idea-date", idea.id);
  return button;
}

function dayCell(key, label) {
  const cell = make("div", "", "day" + (key === today() ? " today" : ""));
  const number = makeButton(label, "day-number", () => openAdder(key));
  number.setAttribute("aria-label", "Add a video on " + key);
  cell.append(number, ...ideas.filter(i => i.publishDate === key).map(videoButton));
  cell.addEventListener("click", event => {
    if (event.target === cell) openAdder(key);
  });
  dropTarget(cell, "text/idea-date", id => {
    const idea = ideas.find(i => i.id === id);
    if (!idea || idea.publishDate === key) return;
    idea.publishDate = key;
    update();
    toast("Rescheduled to " + key);
  });
  return cell;
}

function shortDate(key, options) {
  return parseDate(key).toLocaleDateString("en", options);
}

function renderCalendar() {
  const calendar = $("calendar");
  calendar.className = "calendar " + calendarView;
  $("calendar-nav").hidden = calendarView === "agenda";
  $("calendar-hint").hidden = calendarView === "agenda";
  document.querySelectorAll("[data-calendar]").forEach(button =>
    button.setAttribute("aria-pressed", String(button.dataset.calendar === calendarView)));

  if (calendarView === "week") {
    const first = startOfWeek(cursor);
    const short = { month: "short", day: "numeric" };
    $("month-name").textContent = `${shortDate(first, short)} to ${shortDate(addDays(first, 6), short)}`;
    calendar.replaceChildren(...WEEKDAYS.map((_, i) => {
      const key = addDays(first, i);
      return dayCell(key, shortDate(key, { weekday: "short", day: "numeric" }));
    }));
    return;
  }

  if (calendarView === "agenda") {
    $("month-name").textContent = "Agenda";
    calendar.replaceChildren(...agendaItems());
    return;
  }

  const shown = parseDate(cursor);
  const year = shown.getFullYear();
  const month = shown.getMonth();
  $("month-name").textContent = shown.toLocaleDateString("en", { month: "long", year: "numeric" });

  const cells = WEEKDAYS.map(d => make("div", d[0].toUpperCase() + d.slice(1, 3), "weekday"));
  for (let i = 0; i < new Date(year, month, 1).getDay(); i++) cells.push(make("div"));
  const days = new Date(year, month + 1, 0).getDate();
  for (let day = 1; day <= days; day++) {
    cells.push(dayCell(dateKey(new Date(year, month, day)), String(day)));
  }
  calendar.replaceChildren(...cells);
}

// Unpublished videos with a date, earliest first
function agendaItems() {
  const planned = ideas
    .filter(i => i.publishDate && i.status !== "Published")
    .sort((a, b) => a.publishDate.localeCompare(b.publishDate));
  if (!planned.length) return [make("p", "Nothing scheduled yet.", "muted")];

  return planned.map(idea => {
    const row = make("div", "", "agenda-row" + (isOverdue(idea) ? " overdue" : ""));
    const when = shortDate(idea.publishDate, { weekday: "short", month: "short", day: "numeric" });
    row.append(make("span", `${when} · ${relativeDay(idea.publishDate)}`, "muted"), videoButton(idea));
    return row;
  });
}

function moveCalendar(step) {
  if (calendarView === "week") {
    cursor = addDays(cursor, step * 7);
  } else {
    const date = parseDate(cursor);
    cursor = dateKey(new Date(date.getFullYear(), date.getMonth() + step, 1));
  }
  renderCalendar();
}

// ---------- Insights ----------

// Weeks in a row with at least one published video
function uploadStreak() {
  const weeks = new Set(ideas.filter(i => i.publishedOn).map(i => startOfWeek(i.publishedOn)));
  let week = startOfWeek(today());
  // This week is not over yet, so it cannot break the streak
  if (!weeks.has(week)) week = addDays(week, -7);
  let streak = 0;
  while (weeks.has(week)) {
    streak++;
    week = addDays(week, -7);
  }
  return streak;
}

function renderInsights() {
  const thisMonth = today().slice(0, 7);
  $("month-count").textContent = ideas.filter(i => i.publishedOn.startsWith(thisMonth)).length;
  $("streak-count").textContent = uploadStreak();
  const minutes = ideas.reduce((sum, i) => sum + i.focusMinutes, 0);
  $("focus-total").textContent = minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

  $("stage-bars").replaceChildren(...STATUSES.map(status => {
    const count = ideas.filter(i => i.status === status).length;
    const row = make("div", "", "bar-row");
    const bar = make("progress");
    bar.max = ideas.length || 1;
    bar.value = count;
    bar.setAttribute("aria-label", status);
    row.append(make("span", status), bar, make("span", String(count)));
    return row;
  }));
}

// ---------- Focus timer ----------

function freshTimer(minutes, ideaId = 0) {
  return { minutes, ideaId, end: 0, left: minutes * 60 };
}

function loadTimer() {
  try {
    const saved = JSON.parse(readSetting("creatorTimer", "null"));
    return saved && [25, 5, 15].includes(saved.minutes) ? saved : freshTimer(25);
  } catch (error) {
    return freshTimer(25);
  }
}

let timer = loadTimer();
let audio = null;

function saveTimer() {
  saveSetting("creatorTimer", JSON.stringify(timer));
}

function secondsLeft() {
  return timer.end ? Math.max(0, Math.ceil((timer.end - Date.now()) / 1000)) : timer.left;
}

function sessionsToday() {
  const [date, count] = readSetting("creatorSessions", "").split(":");
  return date === today() ? Number(count) : 0;
}

function renderFocusVideos() {
  const select = $("focus-video");
  const open = ideas.filter(i => i.status !== "Published");
  select.replaceChildren(new Option("No particular video", "0"), ...open.map(i => new Option(i.title, i.id)));
  select.value = open.some(i => i.id === timer.ideaId) ? timer.ideaId : "0";
}

function renderTimer() {
  const left = secondsLeft();
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  $("clock").textContent = clock;
  $("timer-start").textContent = timer.end ? "Pause" : "Start";
  $("sessions-today").textContent = `Focus sessions finished today: ${sessionsToday()}`;
  document.title = timer.end ? `${clock} · Creator Workflow Planner` : "Creator Workflow Planner";
  document.querySelectorAll("[data-minutes]").forEach(button =>
    button.setAttribute("aria-pressed", String(Number(button.dataset.minutes) === timer.minutes)));
}

function beep() {
  if (!audio) return;
  const sound = audio.createOscillator();
  sound.connect(audio.destination);
  sound.start();
  sound.stop(audio.currentTime + 0.6);
}

function finishTimer() {
  // If another tab already finished this timer, do not count it twice
  const saved = loadTimer();
  if (saved.end !== timer.end) {
    timer = saved;
    return;
  }
  const wasFocus = timer.minutes === 25;
  if (wasFocus) {
    const idea = ideas.find(i => i.id === timer.ideaId);
    if (idea) idea.focusMinutes += 25;
    saveSetting("creatorSessions", `${today()}:${sessionsToday() + 1}`);
  }
  timer = freshTimer(timer.minutes, timer.ideaId);
  saveTimer();
  update();
  beep();
  toast(wasFocus ? "Focus session done. Take a break." : "Break over. Ready for the next one?");
}

function tick() {
  if (timer.end && secondsLeft() <= 0) finishTimer();
  renderTimer();
}

function startOrPause() {
  if (timer.end) {
    timer.left = secondsLeft();
    timer.end = 0;
  } else {
    timer.end = Date.now() + timer.left * 1000;
    // Browsers only allow sound after a click, so prepare it here
    if (window.AudioContext) {
      audio = audio || new AudioContext();
      audio.resume();
    }
  }
  saveTimer();
  renderTimer();
}

// ---------- Add and edit ----------

function openAdder(date = "") {
  $("idea-form").reset();
  $("publish-date").value = date;
  $("adder").showModal();
  $("idea-title").focus();
}

function checklistValues(selector) {
  return [...$("edit-checklist").querySelectorAll(selector)].map(box => box.value);
}

function customSteps() {
  return checklistValues("input").filter(step => !TASKS.includes(step));
}

function renderChecklist(steps, done) {
  $("edit-checklist").replaceChildren(...[...TASKS, ...steps].map(task => {
    const row = make("div", "", "check-row");
    const label = make("label", "", "check");
    const box = make("input");
    box.type = "checkbox";
    box.value = task;
    box.checked = done.includes(task);
    label.append(box, task);
    row.append(label);
    if (!TASKS.includes(task)) {
      row.append(makeButton("Remove", "secondary small", () =>
        renderChecklist(customSteps().filter(step => step !== task), checklistValues("input:checked"))));
    }
    return row;
  }));
}

function addStep() {
  const step = $("new-step").value.trim();
  if (step && !checklistValues("input").includes(step)) {
    renderChecklist([...customSteps(), step], checklistValues("input:checked"));
  }
  $("new-step").value = "";
}

function renderLinks() {
  // Only web addresses become clickable
  const links = $("edit-links").value.split("\n").map(line => line.trim()).filter(line => /^https?:\/\//i.test(line));
  $("link-list").replaceChildren(...links.map(address => {
    const link = make("a", address);
    link.href = address;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }));
}

// Roughly 140 spoken words make one minute of video
function renderWordCount() {
  const words = $("edit-script").value.split(/\s+/).filter(Boolean).length;
  $("word-count").textContent = words
    ? `${words} words · about ${Math.max(1, Math.round(words / 140))} min spoken`
    : "";
}

function editorValues() {
  const pending = $("new-step").value.trim();
  const steps = customSteps();
  if (pending && !steps.includes(pending) && !TASKS.includes(pending)) steps.push(pending);
  return {
    title: $("edit-title").value.trim(),
    status: $("edit-status").value,
    publishDate: $("edit-date").value,
    priority: $("edit-priority").value,
    repeat: $("edit-repeat").value,
    tags: parseTags($("edit-tags").value),
    notes: $("edit-notes").value,
    links: $("edit-links").value,
    script: $("edit-script").value,
    steps,
    done: checklistValues("input:checked")
  };
}

function hasUnsavedChanges() {
  return $("editor").open && JSON.stringify(editorValues()) !== openedValues;
}

function openEditor(idea) {
  editingId = idea.id;
  $("edit-title").value = idea.title;
  $("edit-status").value = idea.status;
  $("edit-date").value = idea.publishDate;
  $("edit-priority").value = idea.priority;
  $("edit-repeat").value = idea.repeat;
  $("edit-tags").value = idea.tags.join(", ");
  $("edit-notes").value = idea.notes;
  $("edit-links").value = idea.links;
  $("edit-script").value = idea.script;
  $("new-step").value = "";
  renderChecklist(idea.steps, idea.done);
  renderLinks();
  renderWordCount();
  openedValues = JSON.stringify(editorValues());
  $("editor").showModal();
}

function closeEditor() {
  if (hasUnsavedChanges() && !confirm("Discard your unsaved changes?")) return;
  $("editor").close();
}

function insertTemplate() {
  const template = TEMPLATES[$("edit-template").value];
  const script = $("edit-script");
  script.value = script.value ? script.value + "\n\n" + template.script : template.script;
  const steps = [...new Set([...customSteps(), ...template.steps])];
  renderChecklist(steps, checklistValues("input:checked"));
  renderWordCount();
  script.focus();
}

// ---------- Quick add ----------

// Reads "Desk tour friday !high #tech" into separate fields
function parseQuickAdd(text) {
  const result = { title: "", publishDate: "", priority: "", tags: [] };
  const words = text.trim().split(/\s+/).filter(word => {
    const priority = word.match(/^!(high|medium|low)$/i);
    if (priority) {
      result.priority = priority[1].toLowerCase();
      return false;
    }
    if (/^#(?!\d+$)[^#,]+$/.test(word)) {
      result.tags.push(word.slice(1).toLowerCase());
      return false;
    }
    return true;
  });
  result.title = words.join(" ");

  // A date is only read from the end, so "Monday morning routine" stays a title
  const pattern = new RegExp(
    `\\s+(?:(?:on|by)\\s+)?(today|tomorrow|next week|in (\\d{1,3}) days?|(?:next )?(?:${WEEKDAYS.join("|")})|\\d{4}-\\d{2}-\\d{2})$`, "i");
  const match = result.title.match(pattern);
  if (!match) return result;

  const word = match[1].toLowerCase();
  let date = "";
  if (word === "today") date = today();
  else if (word === "tomorrow") date = addDays(today(), 1);
  else if (word === "next week") date = addDays(today(), 7);
  else if (match[2]) date = addDays(today(), Number(match[2]));
  else if (/^\d/.test(word)) date = dateKey(parseDate(word)) === word ? word : "";
  else {
    const day = WEEKDAYS.indexOf(word.replace("next ", ""));
    date = addDays(today(), (day - new Date().getDay() + 7) % 7 || 7);
  }
  if (date) {
    result.publishDate = date;
    result.title = result.title.slice(0, match.index);
  }
  return result;
}

const quickHint = $("quick-preview").textContent;

function previewQuickAdd() {
  const idea = parseQuickAdd($("quick-input").value);
  const parts = [idea.title];
  if (idea.publishDate) parts.push("Date: " + idea.publishDate);
  if (idea.priority) parts.push(PRIORITIES[idea.priority] + " priority");
  parts.push(...idea.tags.map(tag => "#" + tag));
  $("quick-preview").textContent = $("quick-input").value.trim() ? "Will add: " + parts.filter(Boolean).join(" · ") : quickHint;
}

// ---------- Export and import ----------

function download(name, text, type) {
  const link = make("a");
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function exportBackup() {
  download(`creator-planner-backup-${today()}.json`, JSON.stringify(ideas, null, 2), "application/json");
}

function exportCsv() {
  // A leading apostrophe stops spreadsheets running text as a formula
  const cell = value => {
    const text = /^[=+\-@\t\r]/.test(value) ? "'" + value : String(value);
    return `"${text.replace(/"/g, '""')}"`;
  };
  const rows = [["Title", "Status", "Priority", "Publishing date", "Tags", "Notes", "Script"]];
  ideas.forEach(i => rows.push([i.title, i.status, PRIORITIES[i.priority], i.publishDate, i.tags.join(", "), i.notes, i.script]));
  // The first character tells Excel the file is UTF-8
  download(`creator-planner-${today()}.csv`, "\ufeff" + rows.map(row => row.map(cell).join(",")).join("\r\n"), "text/csv");
}

// Calendar files limit line length, so long lines are split
function foldLine(line) {
  let result = "";
  let size = 0;
  for (const letter of line) {
    const bytes = new TextEncoder().encode(letter).length;
    if (size + bytes > 73) {
      result += "\r\n ";
      size = 1;
    }
    result += letter;
    size += bytes;
  }
  return result;
}

function exportCalendar() {
  const planned = ideas.filter(i => i.publishDate && i.status !== "Published");
  if (!planned.length) {
    toast("Add a publishing date first");
    return;
  }
  const safe = text => text.replace(/\r/g, "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([;,])/g, "\\$1");
  const compact = key => key.replace(/-/g, "");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Creator Workflow Planner//EN"];
  planned.forEach(i => lines.push(
    "BEGIN:VEVENT",
    `UID:${i.id}@creator-workflow-planner`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(i.publishDate)}`,
    `DTEND;VALUE=DATE:${compact(addDays(i.publishDate, 1))}`,
    `SUMMARY:${safe("Publish: " + i.title)}`,
    `DESCRIPTION:${safe(i.notes)}`,
    "END:VEVENT"
  ));
  lines.push("END:VCALENDAR");
  download(`creator-schedule-${today()}.ics`, lines.map(foldLine).join("\r\n") + "\r\n", "text/calendar");
}

async function importBackup() {
  const file = $("import-file").files[0];
  if (!file) return;
  try {
    const imported = parseIdeas(await file.text());
    const existing = new Set(ideas.map(i => i.id));
    const added = imported.filter(i => !existing.has(i.id));
    ideas.push(...added);
    update();
    alert(`Ideas imported: ${added.length}. Already here: ${imported.length - added.length}.`);
  } catch (error) {
    alert("That file is not a planner backup.");
  }
  $("import-file").value = "";
}

// ---------- Controls ----------

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $("theme-button").textContent = theme === "light" ? "Dark theme" : "Light theme";
}

$("idea-form").addEventListener("submit", event => {
  event.preventDefault();
  const title = $("idea-title").value.trim();
  if (!title) return;
  const template = TEMPLATES[$("idea-template").value];
  const status = $("idea-status").value;
  const date = $("publish-date").value;
  addIdea({
    title,
    status,
    publishDate: date,
    publishedOn: date || today(),
    priority: $("idea-priority").value,
    repeat: $("idea-repeat").value,
    tags: parseTags($("idea-tags").value),
    notes: $("idea-notes").value.trim(),
    script: template ? template.script : "",
    steps: template ? template.steps : []
  });
  $("adder").close();
});

$("quick-form").addEventListener("submit", event => {
  event.preventDefault();
  const idea = parseQuickAdd($("quick-input").value);
  if (!idea.title) return;
  addIdea(idea);
  $("quick-input").value = "";
  previewQuickAdd();
});
$("quick-input").addEventListener("input", previewQuickAdd);

$("editor-form").addEventListener("submit", event => {
  event.preventDefault();
  const { status, ...values } = editorValues();
  if (!values.title) return;
  const idea = ideas.find(i => i.id === editingId);
  if (!idea) {
    alert("This video was deleted in another tab.");
    return;
  }
  Object.assign(idea, values);
  const note = changeStatus(idea, status);
  $("editor").close();
  update();
  toast(note || "Changes saved");
});

$("cancel-button").addEventListener("click", closeEditor);
// Escape key
$("editor").addEventListener("cancel", event => {
  event.preventDefault();
  closeEditor();
});
// Warn before leaving the page with unsaved edits
window.addEventListener("beforeunload", event => {
  if (hasUnsavedChanges()) event.preventDefault();
});
// Keep two open tabs from overwriting each other
window.addEventListener("storage", event => {
  if (event.key !== STORAGE_KEY) return;
  ideas = loadIdeas();
  render();
});

$("template-button").addEventListener("click", insertTemplate);
$("add-step").addEventListener("click", addStep);
$("new-step").addEventListener("keydown", event => {
  if (event.key !== "Enter") return;
  event.preventDefault(); // add the step instead of saving the whole form
  addStep();
});
$("edit-links").addEventListener("input", renderLinks);
$("edit-script").addEventListener("input", renderWordCount);

$("new-button").addEventListener("click", () => openAdder());
$("add-cancel").addEventListener("click", () => $("adder").close());
$("help-button").addEventListener("click", () => $("help").showModal());
$("export-button").addEventListener("click", exportBackup);
$("csv-button").addEventListener("click", exportCsv);
$("ics-button").addEventListener("click", exportCalendar);
$("import-button").addEventListener("click", () => $("import-file").click());
$("import-file").addEventListener("change", importBackup);
document.addEventListener("click", event => {
  const menu = $("data-menu");
  if (!menu.contains(event.target) || event.target.closest(".menu button")) menu.open = false;
});
$("theme-button").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  setTheme(next);
  saveSetting("creatorTheme", next);
});

document.querySelectorAll("[data-tab]").forEach(button =>
  button.addEventListener("click", () => showTab(button.dataset.tab)));
document.querySelectorAll(".stat").forEach(stat => stat.addEventListener("click", () => {
  $("status-filter").value = stat.dataset.filter;
  $("tag-filter").value = "";
  $("idea-search").value = "";
  showTab("videos");
  render();
}));

$("idea-search").addEventListener("input", renderList);
$("sort-order").addEventListener("change", renderList);
$("tag-filter").addEventListener("change", renderList);
$("status-filter").addEventListener("change", () => {
  renderCounts();
  renderList();
});
["board", "list"].forEach(name => $(name + "-view").addEventListener("click", () => {
  view = name;
  saveSetting("creatorView", name);
  renderList();
}));

document.querySelectorAll("[data-calendar]").forEach(button => button.addEventListener("click", () => {
  calendarView = button.dataset.calendar;
  saveSetting("creatorCalendar", calendarView);
  renderCalendar();
}));
$("previous-month").addEventListener("click", () => moveCalendar(-1));
$("next-month").addEventListener("click", () => moveCalendar(1));
$("today-button").addEventListener("click", () => {
  cursor = today();
  renderCalendar();
});

document.querySelectorAll("[data-minutes]").forEach(button => button.addEventListener("click", () => {
  timer = freshTimer(Number(button.dataset.minutes), timer.ideaId);
  saveTimer();
  renderTimer();
}));
$("timer-start").addEventListener("click", startOrPause);
$("timer-reset").addEventListener("click", () => {
  timer = freshTimer(timer.minutes, timer.ideaId);
  saveTimer();
  renderTimer();
});
$("focus-video").addEventListener("change", () => {
  timer.ideaId = Number($("focus-video").value);
  saveTimer();
});

// Keyboard shortcuts
document.addEventListener("keydown", event => {
  if (document.querySelector("dialog[open]")) return;
  const key = event.key.toLowerCase();
  const search = (event.ctrlKey || event.metaKey) && key === "k";
  if (!search) {
    if (event.target.closest("input, textarea, select")) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
  }

  const tabs = { 1: "videos", 2: "calendar", 3: "focus", 4: "insights" };
  if (search || key === "/") {
    showTab("videos");
    $("idea-search").focus();
  } else if (key === "n") {
    openAdder();
  } else if (key === "q") {
    showTab("videos");
    $("quick-input").focus();
  } else if (key === "?") {
    $("help").showModal();
  } else if (tabs[key]) {
    showTab(tabs[key]);
  } else {
    return;
  }
  event.preventDefault();
});

// ---------- Start ----------

[$("idea-status"), $("edit-status"), $("status-filter")].forEach(select =>
  STATUSES.forEach(status => select.add(new Option(status, status))));
["In production", "Overdue"].forEach(name => $("status-filter").add(new Option(name, name)));
[$("idea-priority"), $("edit-priority")].forEach(select => fillOptions(select, PRIORITIES));
[$("idea-repeat"), $("edit-repeat")].forEach(select => fillOptions(select, REPEATS));
Object.keys(TEMPLATES).forEach(name => {
  $("idea-template").add(new Option(name, name));
  $("edit-template").add(new Option(name, name));
});
$("new-button").disabled = false;
setTheme(readSetting("creatorTheme", "dark"));
showTab(tab);
render();
tick();
setInterval(tick, 500);
