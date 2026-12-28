// CREATOR WORKFLOW PLANNER

const STORAGE_KEY = "creatorIdeas";
const STATUSES = ["Idea", "Planning", "Scripting", "Editing", "Ready to publish", "Published"];
const TASKS = ["Research", "Write script", "Film", "Edit", "Thumbnail", "Title and description"];
const PRIORITIES = { "": "None", low: "Low", medium: "Medium", high: "High" };
const RANK = { high: 3, medium: 2, low: 1, "": 0 };
const REPEATS = { "": "Does not repeat", weekly: "Every week", fortnightly: "Every 2 weeks", monthly: "Every month" };
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const TAB_TITLES = { videos: "Videos", calendar: "Calendar", focus: "Focus", insights: "Insights", planner: "AI Planner" };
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

function addMonths(key, count) {
  const date = parseDate(key);
  const target = new Date(date.getFullYear(), date.getMonth() + count, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(date.getDate(), lastDay));
  return dateKey(target);
}

// The first date on or after the start date that falls on a chosen weekday
function nextWeekdayOnOrAfter(startKey, weekday) {
  let date = startKey;
  while (parseDate(date).getDay() !== weekday) date = addDays(date, 1);
  return date;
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
  tab = ["videos", "calendar", "focus", "insights", "planner"].includes(name) ? name : "videos";
  saveSetting("creatorTab", tab);
  document.querySelectorAll("[data-tab]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.tab === tab));
    $("tab-" + button.dataset.tab).hidden = button.dataset.tab !== tab;
  });
  $("header-title").textContent = TAB_TITLES[tab];
}

function renderCounts() {
  $("total-count").textContent = ideas.length;
  $("production-count").textContent = ideas.filter(inProduction).length;
  $("published-count").textContent = ideas.filter(i => i.status === "Published").length;
  $("overdue-count").textContent = ideas.filter(isOverdue).length;
  $("nav-videos-count").textContent = ideas.length;
  $("nav-calendar-count").textContent = ideas.filter(i => i.publishDate && i.status !== "Published").length;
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
  $("sidebar-next-upload").textContent = next
    ? `${next.title} · ${relativeDay(next.publishDate)}`
    : "Nothing scheduled yet.";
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
  document.title = timer.end ? `${clock} · Creondea` : "Creondea — Your Creative Workflow";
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

// ---------- AI Planner ----------

const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, a: 1, an: 1 };
const INTERVAL_WORDS = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve";
const ITEM_WORDS = "videos?|shorts?|reels?|posts?|episodes?|vlogs?|plans?|ideas?|uploads?";
const COUNT_PATTERN = `\\b(\\d{1,3}|${INTERVAL_WORDS}|a|an)\\s+(?:new\\s+)?(?:(?!(?:week|weeks|month|months|day|days|of|in|on|for|and)\\b)[a-z][a-z'-]*\\s+){0,2}(?:${ITEM_WORDS})\\b`;
const MONTH_PATTERN = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const SCHEDULE_WEEKDAY = "(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)";
const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKLY_DEFAULT_DAYS = { 2: [2, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6] };
const TITLE_MINOR_WORDS = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "from", "in", "into", "of", "on", "or", "the", "to", "with", "vs", "via"]);
const TITLE_PROPER_WORDS = { youtube: "YouTube", iphone: "iPhone", ipad: "iPad", ios: "iOS", chatgpt: "ChatGPT", tiktok: "TikTok" };
const TITLE_ANGLES = [
  "The Complete Guide",
  "5 Tips for Beginners",
  "Common Mistakes to Avoid",
  "Step-by-Step Tutorial",
  "Tools and Gear I Use",
  "Behind the Scenes",
  "Quick Start in 10 Minutes",
  "Your Questions Answered",
  "My Honest Results",
  "What I Would Do Differently",
  "Advanced Tips",
  "Best Ideas From Viewers"
];
const GENERIC_TOPIC = /^(?:(?:my|the|our|this|next)\s+)?(?:week|month|calendar|schedule|planner|content|channel|ideas?|videos?|posts?|plans?|uploads?|week of content|month of content)$/i;

let aiDraft = [];
let aiSummary = null;

function numberValue(word) {
  const text = String(word).toLowerCase();
  if (/^\d+$/.test(text)) return Number(text);
  return NUMBER_WORDS[text] || 0;
}

function monthIndex(word) {
  const name = word.toLowerCase().replace(/\./g, "");
  return MONTH_NAMES.findIndex(month => month.startsWith(name));
}

function titleCase(text) {
  return String(text).trim().split(/\s+/).map((word, index) => {
    if (/^[A-Z0-9]{2,}$/.test(word)) return word;
    const lower = word.toLowerCase();
    if (TITLE_PROPER_WORDS[lower]) return TITLE_PROPER_WORDS[lower];
    if (index > 0 && TITLE_MINOR_WORDS.has(lower)) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }).join(" ");
}

// Text before the first scheduling detail, such as "every Tuesday" or "next week"
function cutSchedule(text) {
  const pattern = new RegExp([
    String.raw`\s+(?:starting|beginning)\s+(?:on\s+)?(?:today|tomorrow|next\b|this\b|in\s+\d|\d{4}-\d{2}-\d{2}|${MONTH_PATTERN}|${SCHEDULE_WEEKDAY})`,
    String.raw`\s+from\s+(?:${SCHEDULE_WEEKDAY}|next\b|today\b|tomorrow\b|\d{4}-\d{2}-\d{2}|${MONTH_PATTERN}\.?\s+\d{1,2})`,
    String.raw`\s+(?:every|each)\s+(?:day|weekday|week|month|other|${INTERVAL_WORDS}|\d|${SCHEDULE_WEEKDAY})`,
    String.raw`\s+(?:once\s+(?:a|per|each)\s+week|(?:twice|thrice)\s+(?:a|per|each)\s+week|(?:\d|${INTERVAL_WORDS})\s+times?\s+(?:a|per|each)\s+week)\b`,
    String.raw`\s+(?:daily|weekly|monthly|fortnightly|biweekly|weekdays?)\b(?=\s*(?:[,.;!?]|$|at\b|starting\b|beginning\b|from\b|on\b|in\b|\d))`,
    String.raw`\s+(?:next\s+)?${SCHEDULE_WEEKDAY}\b(?=\s*(?:[,.;!?]|$|at\b|starting\b|beginning\b|from\b))`,
    String.raw`\s+on\s+(?:${SCHEDULE_WEEKDAY}|next\b|today\b|tomorrow\b|\d{4}-\d{2}-\d{2}|${MONTH_PATTERN}\.?\s+\d)`,
    String.raw`\s+(?:next\s+(?:week|month)\b(?!['’]s)|this\s+week\b|today\b|tomorrow\b)`,
    String.raw`\s+in\s+\d+\s+(?:days?|weeks?|months?)`,
    String.raw`\s+\d{4}-\d{2}-\d{2}\b`,
    String.raw`\s+${MONTH_PATTERN}\.?\s+\d{1,2}(?:st|nd|rd|th)?\b`,
    String.raw`\s+at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b`,
    String.raw`\s+(?:high|medium|low)\s+priority\b`,
    String.raw`\s+priority\s*[:=]?\s*(?:high|medium|low)\b`
  ].join("|"), "i");
  const match = text.match(pattern);
  return match ? text.slice(0, match.index) : text;
}

function fallbackTopic(text) {
  let result = text
    .replace(/^\s*(?:please\s+)?(?:(?:can|could|would)\s+you\s+(?:please\s+)?|help\s+me\s+|i\s+(?:need|want|would\s+like)\s+(?:to\s+)?|give\s+me\s+)/i, " ")
    .replace(/^\s*(?:please\s+)?(?:plan|schedule|add|create|make|build|set\s*up|organi[sz]e|map\s+out|put\s+together|let'?s\s+(?:plan|make|create|build))\b/i, " ")
    .replace(new RegExp(COUNT_PATTERN, "gi"), " ")
    .replace(/\b(?:to\s+(?:my|the)\s+(?:calendar|planner|schedule|channel))\b/gi, " ")
    .replace(/^\s*(?:a|an|the|some|new|for|on|to)\s+/i, "");
  return result.replace(/\s+/g, " ").trim().replace(/^[\s,;:\-–—]+|[\s,;:.!?\-–—]+$/g, "").trim();
}

function finishTopic(phrase, count, scheduleText) {
  const text = cutSchedule(String(phrase)).replace(/^[\s,;:\-–—]+|[\s,;:.!?\-–—]+$/g, "").replace(/\s+/g, " ").trim();
  let series = "";
  let listText = text;
  const colon = listText.match(/^([^:]{2,60}):\s*([\s\S]+)$/);
  if (colon) {
    series = colon[1].trim();
    listText = colon[2].trim();
  }
  const listContext = Boolean(series) || /[,;\n]/.test(listText);
  let parts = listText.split(/\s*(?:,|;|\n)\s*/).map(part => part.trim()).filter(Boolean);
  if (listContext) parts = parts.flatMap(part => part.split(/\s+(?:and|&)\s+/i));
  else if (count > 1) {
    // Keep phrases like "tips and tricks for editing" as one topic
    const pieces = listText.split(/\s+(?:and|&)\s+/i);
    parts = pieces.length === 2 && /\b(?:for|of|in|on|to|with|from|about)\b/i.test(pieces[1]) ? [listText] : pieces;
  }
  parts = [...new Set(parts
    .map(part => part.replace(/^["'“‘]+|["'”’]+$/g, "").trim())
    .filter(part => part && !GENERIC_TOPIC.test(part)))];
  return { topics: parts, series, scheduleText };
}

// Reads the topic, the series name and the list of titles from a goal
function extractTopic(work, count) {
  const quoted = [...work.matchAll(/"([^"]{2,90})"|“([^”]{2,90})”/g)]
    .map(match => (match[1] || match[2] || "").trim()).filter(Boolean);
  if (quoted.length) return { topics: [...new Set(quoted)], series: "", scheduleText: work };

  const about = work.match(/\b(?:about|covering|on the topic of|focused on|centred on|centered on|around)\s+([\s\S]+)$/i);
  if (about) {
    const before = work.slice(0, about.index);
    const raw = about[1];
    const topicPart = cutSchedule(raw);
    const tail = raw.slice(topicPart.length);
    return finishTopic(topicPart, count, `${before} ${tail}`);
  }

  const prefix = cutSchedule(work);
  const tail = work.slice(prefix.length);
  const colon = prefix.match(/^([^:]{1,80}):\s*([\s\S]+)$/);
  if (colon) return finishTopic(colon[2], count, `${colon[1]} ${tail}`);

  const phrase = fallbackTopic(prefix);
  return finishTopic(phrase, count, phrase ? work.replace(phrase, " ") : work);
}

function weekdayIndexes(text) {
  const indexes = [];
  const pattern = new RegExp(`\\b(${SCHEDULE_WEEKDAY})s?\\b`, "gi");
  let match;
  while ((match = pattern.exec(text))) {
    const index = WEEKDAYS.indexOf(match[1].toLowerCase());
    if (index >= 0) indexes.push(index);
  }
  return indexes;
}

// Weekdays that form a repeating rule, not just the first date
function cadenceWeekdays(lower) {
  const every = lower.match(new RegExp(`\\b(?:every|each)\\s+(?:week\\s+on\\s+)?((?:${SCHEDULE_WEEKDAY})s?(?:\\s*(?:,|and|&)\\s*(?:${SCHEDULE_WEEKDAY})s?)*)`, "i"));
  if (every) return [...new Set(weekdayIndexes(every[1]))];
  const plural = lower.match(new RegExp(`\\b((?:${SCHEDULE_WEEKDAY})s(?:\\s*(?:,|and|&)\\s*(?:${SCHEDULE_WEEKDAY})s?)*)`, "i"));
  if (plural) return [...new Set(weekdayIndexes(plural[1]))];
  const pair = lower.match(new RegExp(`\\b(${SCHEDULE_WEEKDAY})\\s+(?:and|&)\\s+(${SCHEDULE_WEEKDAY})\\b`, "i"));
  if (pair) return [...new Set(weekdayIndexes(`${pair[1]} and ${pair[2]}`))];
  return [];
}

function parseCadence(text) {
  const lower = String(text).toLowerCase();
  const cadenceDays = cadenceWeekdays(lower);
  let cadence = null;
  let inferredCount = 0;
  let match;

  if (/\b(?:every\s+other|every\s+two|every\s+2)\s+weeks?\b|\bfortnightly\b|\bbi-?weekly\b/.test(lower)) {
    cadence = { kind: "day", interval: 14, label: "every 2 weeks" };
  } else if ((match = lower.match(new RegExp(`\\bevery\\s+(\\d{1,2}|${INTERVAL_WORDS})\\s+days?\\b`)))) {
    const days = numberValue(match[1]);
    if (days > 0) cadence = { kind: "day", interval: days, label: `every ${days} ${days === 1 ? "day" : "days"}` };
  } else if ((match = lower.match(new RegExp(`\\bevery\\s+(\\d{1,2}|${INTERVAL_WORDS})\\s+weeks?\\b`)))) {
    const weeks = numberValue(match[1]);
    if (weeks > 0) cadence = { kind: "day", interval: weeks * 7, label: weeks === 1 ? "every week" : `every ${weeks} weeks` };
  } else if ((match = lower.match(new RegExp(`\\bevery\\s+(\\d{1,2}|${INTERVAL_WORDS})\\s+months?\\b`)))) {
    const months = numberValue(match[1]);
    if (months > 0) cadence = { kind: "month", step: months, label: months === 1 ? "every month" : `every ${months} months` };
  }

  if (!cadence) {
    const otherDay = lower.match(new RegExp(`\\bevery\\s+other\\s+(${SCHEDULE_WEEKDAY})\\b`, "i"));
    if (otherDay) cadence = { kind: "day", interval: 14, label: `every other ${titleCase(otherDay[1])}` };
  }

  if (!cadence && /\b(?:every|each|on)\s+weekdays?\b|\bweekdays?\s+only\b|\bmon(?:day)?\s*(?:-|to|through)\s*fri(?:day)?\b/.test(lower)) {
    cadence = { kind: "weekdays", weekdays: [1, 2, 3, 4, 5], label: "every weekday" };
  }

  if (!cadence) {
    let perWeek = 0;
    const times = lower.match(new RegExp(`\\b(\\d|${INTERVAL_WORDS})\\s+times?\\s+(?:a|per|each)\\s+week\\b`));
    if (times) perWeek = numberValue(times[1]);
    else if (/\btwice\s+(?:a|per|each)\s+week\b/.test(lower)) perWeek = 2;
    else if (/\bthrice\s+(?:a|per|each)\s+week\b/.test(lower)) perWeek = 3;
    else if (/\bonce\s+(?:a|per|each)\s+week\b/.test(lower)) perWeek = 1;
    if (perWeek > 7) perWeek = 0;
    if (perWeek === 1) {
      const day = cadenceDays[0];
      cadence = day === undefined
        ? { kind: "day", interval: 7, label: "once a week" }
        : { kind: "weekdays", weekdays: [day], label: "every " + titleCase(WEEKDAYS[day]) };
    } else if (perWeek > 1) {
      const picked = WEEKLY_DEFAULT_DAYS[perWeek].slice(0, perWeek);
      const days = [...cadenceDays].sort((a, b) => a - b);
      picked.forEach(day => { if (days.length < perWeek && !days.includes(day)) days.push(day); });
      const chosen = days.slice(0, perWeek);
      cadence = {
        kind: "weekdays",
        weekdays: chosen,
        label: `${perWeek} times a week (${chosen.map(day => SHORT_WEEKDAYS[day]).join(" & ")})`
      };
    }
  }

  if (!cadence && cadenceDays.length) {
    const days = [...cadenceDays].sort((a, b) => a - b);
    cadence = {
      kind: "weekdays",
      weekdays: days,
      label: days.length === 1 ? "every " + titleCase(WEEKDAYS[days[0]]) : "every " + days.map(day => SHORT_WEEKDAYS[day]).join(" & ")
    };
  }

  if (!cadence && /\bdaily\b|\bevery\s+day\b|\beach\s+day\b/.test(lower)) {
    cadence = { kind: "day", interval: 1, label: "every day" };
  }
  if (!cadence && /\bweekly\b|\bevery\s+week\b/.test(lower)) {
    cadence = { kind: "day", interval: 7, label: "every week" };
  }
  if (!cadence && /\bmonthly\b|\bevery\s+month\b/.test(lower)) {
    cadence = { kind: "month", step: 1, label: "every month" };
  }

  const weekOf = /\bweek\s+of\s+(?:content|videos?|posts?|uploads?)\b/.test(lower);
  const monthOf = /\bmonth\s+of\s+(?:content|videos?|posts?|uploads?)\b/.test(lower);
  if (!cadence && weekOf) {
    cadence = { kind: "day", interval: 1, label: "every day for a week" };
    inferredCount = 7;
  } else if (!cadence && monthOf) {
    cadence = { kind: "day", interval: 7, label: "every week for a month" };
    inferredCount = 4;
  }
  if (weekOf && cadence && cadence.kind === "day" && cadence.interval === 1) inferredCount = 7;
  if (monthOf && cadence && cadence.kind === "day" && cadence.interval === 7 && !inferredCount) inferredCount = 4;

  if (cadence && cadence.kind === "day" && cadence.interval >= 7) {
    const anchor = lower.match(new RegExp(`\\b(?:every\\s+other|every\\s+(?:\\d{1,2}|${INTERVAL_WORDS})\\s+weeks?|fortnightly|bi-?weekly|every\\s+week)\\b[^.;,]*?\\b(${SCHEDULE_WEEKDAY})\\b`, "i"))
      || lower.match(new RegExp(`\\bon\\s+(${SCHEDULE_WEEKDAY})\\b`, "i"));
    if (anchor) cadence.anchor = WEEKDAYS.indexOf(anchor[1].toLowerCase());
  }

  return { cadence, inferredCount };
}

function parseStartDate(text, cadence) {
  const lower = String(text).toLowerCase();
  const now = today();

  let match = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (match && validDate(match[1]) && dateKey(parseDate(match[1])) === match[1]) return match[1];

  match = lower.match(new RegExp(`\\b${MONTH_PATTERN}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, "i"));
  if (match) {
    const month = monthIndex(match[1]);
    const day = Number(match[2]);
    if (month >= 0 && day >= 1 && day <= 31) {
      const year = Number(now.slice(0, 4));
      let key = dateKey(new Date(year, month, day));
      if (dateKey(parseDate(key)) === key) {
        if (key < now) key = dateKey(new Date(year + 1, month, day));
        return key;
      }
    }
  }

  match = lower.match(/\bin\s+(\d{1,3})\s+(days?|weeks?|months?)\b/);
  if (match) {
    const amount = Number(match[1]);
    if (match[2].startsWith("day")) return addDays(now, amount);
    if (match[2].startsWith("week")) return addDays(now, amount * 7);
    return addMonths(now, amount);
  }

  const dayMention = lower.match(new RegExp(`\\b(?:starting|beginning|from|on|by)\\s+(?:on\\s+)?(?:next\\s+)?(${SCHEDULE_WEEKDAY})\\b|\\bnext\\s+(${SCHEDULE_WEEKDAY})\\b`, "i"));
  const weekday = dayMention ? WEEKDAYS.indexOf(dayMention[1] || dayMention[2]) : -1;

  if (/\bnext\s+week\b(?!['’]s)/.test(lower)) {
    const nextMonday = addDays(startOfWeek(now), 8);
    return weekday >= 0 ? nextWeekdayOnOrAfter(nextMonday, weekday) : nextMonday;
  }
  if (/\bnext\s+month\b(?!['’]s)/.test(lower)) {
    const date = parseDate(now);
    const first = dateKey(new Date(date.getFullYear(), date.getMonth() + 1, 1));
    return weekday >= 0 ? nextWeekdayOnOrAfter(first, weekday) : first;
  }
  if (/\btomorrow\b/.test(lower)) return addDays(now, 1);
  if (/\btoday\b/.test(lower)) return now;

  if (weekday >= 0) {
    const hasStartWord = new RegExp(`\\b(?:starting|beginning|from|by)\\s+(?:on\\s+)?(?:next\\s+)?${SCHEDULE_WEEKDAY}\\b|\\bnext\\s+${SCHEDULE_WEEKDAY}\\b`, "i").test(lower);
    if (cadence && cadence.kind === "weekdays" && cadence.weekdays.length > 1 && !hasStartWord) return now;
    const nextOnly = new RegExp(`\\bnext\\s+${SCHEDULE_WEEKDAY}\\b`, "i").test(lower);
    let diff = (weekday - parseDate(now).getDay() + 7) % 7;
    if (nextOnly && diff === 0) diff = 7;
    return addDays(now, diff);
  }
  return now;
}

function scheduleDates(start, count, cadence) {
  if (!cadence) return Array.from({ length: count }, (_, index) => addDays(start, index));
  if (cadence.kind === "month") {
    return Array.from({ length: count }, (_, index) => addMonths(start, index * cadence.step));
  }
  if (cadence.kind === "weekdays") {
    const dates = [];
    let date = start;
    let guard = 0;
    while (dates.length < count && guard < 4000) {
      if (cadence.weekdays.includes(parseDate(date).getDay())) dates.push(date);
      date = addDays(date, 1);
      guard++;
    }
    return dates;
  }
  const first = cadence.anchor === undefined ? start : nextWeekdayOnOrAfter(start, cadence.anchor);
  return Array.from({ length: count }, (_, index) => addDays(first, index * cadence.interval));
}

function repeatForCadence(cadence, count) {
  if (!cadence || count !== 1) return "";
  if (cadence.kind === "weekdays" && cadence.weekdays.length === 1) return "weekly";
  if (cadence.kind === "day" && cadence.interval === 7) return "weekly";
  if (cadence.kind === "day" && cadence.interval === 14) return "fortnightly";
  if (cadence.kind === "month" && cadence.step === 1) return "monthly";
  return "";
}

function planTitles(topicData, count) {
  const { topics, series } = topicData;
  const prefix = series ? titleCase(series) + ": " : "";
  const main = titleCase(topics[0]);
  const titles = topics.length > 1
    ? topics.map(topic => prefix + titleCase(topic))
    : [prefix + main];
  let angle = 0;
  while (titles.length < count) {
    const candidate = angle < TITLE_ANGLES.length
      ? (series ? prefix + TITLE_ANGLES[angle] : `${main}: ${TITLE_ANGLES[angle]}`)
      : `${series ? prefix : main + ": "}Part ${angle - TITLE_ANGLES.length + 2}`;
    if (!titles.includes(candidate)) titles.push(candidate);
    angle++;
  }
  return titles.slice(0, count);
}

// Turns a plain-language goal into a draft list of video plans
function buildAiPlan(input) {
  const goal = String(input || "").trim();
  if (!goal) return { ok: false, error: "Write a goal first. For example: Plan 3 videos about home office setup every Tuesday." };

  let work = goal;
  const tags = [];
  work = work.replace(/(^|\s)#([a-zA-Z0-9_-]+)/g, (whole, space, tag) => {
    if (!/^\d+$/.test(tag)) tags.push(tag.toLowerCase());
    return space;
  });

  let priority = "";
  work = work.replace(/(^|\s)!(high|medium|low)\b/gi, (whole, space, value) => {
    priority = value.toLowerCase();
    return space;
  });
  if (!priority) work = work.replace(/\b(high|medium|low)\s+priority\b/gi, (whole, value) => { priority = value.toLowerCase(); return " "; });
  if (!priority) work = work.replace(/\bpriority\s*[:=]?\s*(high|medium|low)\b/gi, (whole, value) => { priority = value.toLowerCase(); return " "; });

  const countMatch = work.match(new RegExp(COUNT_PATTERN, "i"));
  const countGiven = Boolean(countMatch);
  const givenCount = countGiven ? numberValue(countMatch[1]) : 0;
  if (countGiven && (givenCount < 1 || givenCount > 52)) {
    return { ok: false, error: "Choose between 1 and 52 videos at a time." };
  }

  const topicData = extractTopic(work, givenCount);
  if (!topicData.topics.length) {
    return { ok: false, error: "Add what the videos should be about. For example: Plan 3 videos about home office setup every Tuesday." };
  }

  const { cadence, inferredCount } = parseCadence(topicData.scheduleText);
  let count = givenCount;
  if (!count) {
    if (inferredCount) count = inferredCount;
    else if (topicData.topics.length > 1) count = topicData.topics.length;
    else if (cadence) count = 4;
    else count = 1;
  }

  let schedule = cadence;
  if (!schedule && count > 1) schedule = { kind: "day", interval: 2, label: "every 2 days" };
  const start = parseStartDate(topicData.scheduleText, schedule);
  const dates = scheduleDates(start, count, schedule);
  const repeat = repeatForCadence(schedule, count);
  const seriesTag = topicData.series ? topicData.series.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") : "";
  const allTags = textList([...tags, seriesTag]);
  const titles = planTitles(topicData, count);

  const plans = dates.map((publishDate, index) => ({
    title: titles[index],
    status: "Planning",
    publishDate,
    priority,
    repeat,
    tags: allTags,
    notes: "",
    script: "",
    steps: [],
    done: []
  }));

  return {
    ok: true,
    plans,
    cadenceLabel: schedule ? schedule.label : "",
    priorityText: priority ? PRIORITIES[priority] + " priority" : ""
  };
}

function clearAiResult() {
  aiDraft = [];
  aiSummary = null;
  $("ai-result").hidden = true;
  $("ai-preview").replaceChildren();
  $("ai-summary").replaceChildren();
  $("ai-error").hidden = true;
  $("ai-error").textContent = "";
}

function showAiError(text) {
  aiDraft = [];
  aiSummary = null;
  $("ai-result").hidden = true;
  $("ai-preview").replaceChildren();
  $("ai-error").textContent = text;
  $("ai-error").hidden = false;
}

function renderAiPreview() {
  const hasDraft = aiDraft.length > 0;
  $("ai-result").hidden = !hasDraft;
  $("ai-add").disabled = !hasDraft;
  if (!hasDraft || !aiSummary) {
    $("ai-preview").replaceChildren();
    if (!hasDraft) $("ai-summary").replaceChildren();
    return;
  }

  const formatDay = key => shortDate(key, { weekday: "short", month: "short", day: "numeric" });
  let range = formatDay(aiDraft[0].publishDate);
  if (aiDraft.length > 1) range += " to " + formatDay(aiDraft[aiDraft.length - 1].publishDate);
  const detail = [aiSummary.cadenceLabel, range, aiSummary.priorityText].filter(Boolean).join(" · ");
  $("ai-summary").replaceChildren(
    make("strong", `${aiDraft.length} ${aiDraft.length === 1 ? "plan" : "plans"} ready to review`),
    make("span", detail)
  );

  $("ai-preview").replaceChildren(...aiDraft.map((plan, index) => {
    const item = make("article", "", "ai-item");
    const date = parseDate(plan.publishDate);
    const when = make("div", "", "ai-date");
    when.append(
      make("span", date.toLocaleDateString("en", { weekday: "short" })),
      make("strong", date.toLocaleDateString("en", { month: "short", day: "numeric" }))
    );

    const info = make("div", "", "ai-info");
    info.append(make("h3", plan.title));
    const chips = make("div", "", "chips");
    if (plan.priority) chips.append(make("span", PRIORITIES[plan.priority] + " priority", "chip " + plan.priority));
    if (plan.repeat) chips.append(make("span", "↻ " + REPEATS[plan.repeat], "chip"));
    chips.append(...plan.tags.map(tagChip));
    if (chips.children.length) info.append(chips);
    info.append(make("p", `${date.toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })} · ${relativeDay(plan.publishDate)}`, "muted"));

    const remove = makeButton("Remove", "secondary ai-remove", () => {
      aiDraft.splice(index, 1);
      if (!aiDraft.length) clearAiResult();
      else renderAiPreview();
    });
    remove.setAttribute("aria-label", "Remove " + plan.title);
    item.append(when, info, remove);
    return item;
  }));
}

function runAiPlanner(event) {
  if (event) event.preventDefault();
  const result = buildAiPlan($("ai-goal").value);
  if (!result.ok) {
    showAiError(result.error);
    return;
  }
  aiDraft = result.plans;
  aiSummary = { cadenceLabel: result.cadenceLabel, priorityText: result.priorityText };
  $("ai-error").hidden = true;
  $("ai-error").textContent = "";
  renderAiPreview();
}

function addAiDraft() {
  if (!aiDraft.length) return;
  const added = [];
  aiDraft.forEach(plan => {
    const item = normalise({ ...plan, id: newId() }, 0);
    ideas.push(item);
    added.push(item);
  });
  const ids = new Set(added.map(plan => plan.id));
  $("ai-goal").value = "";
  clearAiResult();
  cursor = added[0].publishDate;
  setSidebar(false, false);
  update();
  showTab("calendar");
  toast(`${added.length} ${added.length === 1 ? "plan" : "plans"} added to your calendar`, () => {
    ideas = ideas.filter(plan => !ids.has(plan.id));
    update();
  });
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
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Creondea//EN"];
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

function setSidebar(open, restoreFocus = true) {
  $("sidebar").classList.toggle("open", open);
  $("sidebar-overlay").hidden = !open;
  $("menu-button").setAttribute("aria-expanded", String(open));
  if (open) {
    $("sidebar-close").focus();
  } else if (restoreFocus && $("sidebar").contains(document.activeElement)) {
    $("menu-button").focus();
  }
}

$("menu-button").addEventListener("click", () => setSidebar(true));
$("sidebar-close").addEventListener("click", () => setSidebar(false));
$("sidebar-overlay").addEventListener("click", () => setSidebar(false));
$("sidebar-ai-button").addEventListener("click", () => {
  showTab("planner");
  setSidebar(false, false);
  $("ai-goal").focus();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && $("sidebar").classList.contains("open")) setSidebar(false);
});
window.matchMedia("(min-width: 981px)").addEventListener("change", event => {
  if (event.matches) setSidebar(false, false);
});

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
  button.addEventListener("click", () => {
    showTab(button.dataset.tab);
    setSidebar(false, false);
  }));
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
$("ai-form").addEventListener("submit", runAiPlanner);
$("ai-add").addEventListener("click", addAiDraft);
$("ai-clear").addEventListener("click", () => {
  $("ai-goal").value = "";
  clearAiResult();
  $("ai-goal").focus();
});
$("ai-discard").addEventListener("click", () => {
  clearAiResult();
  $("ai-goal").focus();
});
$("ai-goal").addEventListener("input", () => {
  if (aiDraft.length) clearAiResult();
  else if (!$("ai-error").hidden) {
    $("ai-error").hidden = true;
    $("ai-error").textContent = "";
  }
});
document.querySelectorAll("[data-ai-example]").forEach(button => button.addEventListener("click", () => {
  $("ai-goal").value = button.dataset.aiExample;
  runAiPlanner();
  $("ai-goal").focus();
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

  const tabs = { 1: "videos", 2: "calendar", 3: "focus", 4: "insights", 5: "planner" };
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
