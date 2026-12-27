// CREATOR WORKFLOW PLANNER

const STORAGE_KEY = "creatorIdeas";
const STATUSES = ["Idea", "Planning", "Scripting", "Editing", "Ready to publish", "Published"];
const TASKS = ["Research", "Write script", "Film", "Edit", "Thumbnail", "Title and description"];
const TEMPLATE = `HOOK (first 10 seconds)


INTRO (what viewers will get)


MAIN POINTS
1.
2.
3.

CALL TO ACTION
`;

const $ = id => document.getElementById(id);

let editingId = null;
let openedValues = "";
let month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

// ---------- Storage ----------

// Fill in missing fields, so ideas saved by the older version still work
function normalise(item, index) {
  return {
    id: Number(item.id) || Date.now() + index,
    title: String(item.title || "Untitled"),
    status: STATUSES.includes(item.status) ? item.status : "Idea",
    publishDate: /^\d{4}-\d{2}-\d{2}$/.test(item.publishDate) ? item.publishDate : "",
    notes: String(item.notes || ""),
    script: String(item.script || ""),
    done: Array.isArray(item.done) ? item.done.filter(task => TASKS.includes(task)) : []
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
    try {
      if (stored) localStorage.setItem(STORAGE_KEY + "-unreadable", stored);
    } catch (copyError) {
      console.error(copyError);
    }
    showMessage("Saved ideas could not be loaded.");
    return [];
  }
}

let ideas = loadIdeas();

function saveIdeas() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ideas));
    showMessage("");
  } catch (error) {
    console.error(error);
    showMessage("Your browser could not save. Export a backup before closing this page.");
  }
}

function update() {
  saveIdeas();
  render();
}

// ---------- Helpers ----------

// Local date as YYYY-MM-DD
function dateKey(date) {
  const pad = n => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function isOverdue(idea) {
  return idea.status !== "Published" && idea.publishDate !== "" && idea.publishDate < dateKey(new Date());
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

function fillStatuses(select) {
  STATUSES.forEach(status => select.add(new Option(status, status)));
}

// ---------- Display ----------

function render() {
  renderCounts();
  renderList();
  renderCalendar();
}

function renderCounts() {
  $("total-count").textContent = ideas.length;
  $("production-count").textContent = ideas.filter(i => !["Idea", "Published"].includes(i.status)).length;
  $("published-count").textContent = ideas.filter(i => i.status === "Published").length;
  $("overdue-count").textContent = ideas.filter(isOverdue).length;
}

function renderList() {
  const search = $("idea-search").value.toLowerCase();
  const status = $("status-filter").value;
  const order = $("sort-order").value;

  const shown = ideas
    .filter(i => [i.title, i.notes, i.script].some(text => text.toLowerCase().includes(search)))
    .filter(i => status === "All" || i.status === status)
    .sort((a, b) => {
      if (order === "title") return a.title.localeCompare(b.title);
      if (order === "newest") return b.id - a.id;
      // Ideas without a date go last
      return (a.publishDate || "9999").localeCompare(b.publishDate || "9999");
    });

  if (shown.length === 0) {
    const empty = make("div", "", "empty-state");
    empty.append(
      make("h3", ideas.length ? "No matching ideas found." : "Your next video starts here."),
      make("p", ideas.length ? "Try another search or filter." : "Add your first idea using the form.", "muted")
    );
    $("ideas-list").replaceChildren(empty);
    return;
  }

  $("ideas-list").replaceChildren(...shown.map(makeCard));
}

function makeCard(idea) {
  const card = make("article", "", "idea-card" + (isOverdue(idea) ? " overdue" : ""));
  const date = idea.publishDate ? "Target date: " + idea.publishDate : "No publishing date set.";

  const select = make("select");
  select.setAttribute("aria-label", "Status of " + idea.title);
  fillStatuses(select);
  select.value = idea.status;
  select.addEventListener("change", () => {
    idea.status = select.value;
    update();
  });

  const actions = make("div", "", "row");
  actions.append(
    makeButton("Edit and script", "", () => openEditor(idea)),
    makeButton("Delete", "danger", () => {
      if (!confirm(`Delete "${idea.title}"?`)) return;
      ideas = ideas.filter(item => item.id !== idea.id);
      update();
    })
  );

  card.append(
    make("h3", idea.title),
    make("p", isOverdue(idea) ? "Overdue · " + date : date, "muted"),
    make("p", `Checklist: ${idea.done.length} of ${TASKS.length} done`, "muted"),
    make("p", idea.notes || "No notes added.", "muted notes"),
    select,
    actions
  );
  return card;
}

function renderCalendar() {
  $("month-name").textContent = month.toLocaleDateString("en", { month: "long", year: "numeric" });

  const cells = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => make("div", d, "weekday"));
  for (let i = 0; i < month.getDay(); i++) cells.push(make("div"));

  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  for (let day = 1; day <= days; day++) {
    const key = dateKey(new Date(month.getFullYear(), month.getMonth(), day));
    const cell = make("div", "", "day" + (key === dateKey(new Date()) ? " today" : ""));
    cell.append(make("span", String(day)));
    ideas
      .filter(i => i.publishDate === key)
      .forEach(i => cell.append(makeButton(i.title, "event", () => openEditor(i))));
    cells.push(cell);
  }

  $("calendar").replaceChildren(...cells);
}

// ---------- Editor ----------

function editorValues() {
  return JSON.stringify({
    title: $("edit-title").value.trim(),
    status: $("edit-status").value,
    publishDate: $("edit-date").value,
    notes: $("edit-notes").value,
    script: $("edit-script").value,
    done: [...$("edit-checklist").querySelectorAll("input:checked")].map(box => box.value)
  });
}

function openEditor(idea) {
  editingId = idea.id;
  $("edit-title").value = idea.title;
  $("edit-status").value = idea.status;
  $("edit-date").value = idea.publishDate;
  $("edit-notes").value = idea.notes;
  $("edit-script").value = idea.script;

  $("edit-checklist").replaceChildren(...TASKS.map(task => {
    const label = make("label", "", "check");
    const box = make("input");
    box.type = "checkbox";
    box.value = task;
    box.checked = idea.done.includes(task);
    label.append(box, task);
    return label;
  }));

  openedValues = editorValues();
  $("editor").showModal();
}

function closeEditor() {
  if (editorValues() !== openedValues && !confirm("Discard your unsaved changes?")) return;
  $("editor").close();
}

$("editor-form").addEventListener("submit", event => {
  event.preventDefault();
  const values = JSON.parse(editorValues());
  if (!values.title) return;
  Object.assign(ideas.find(i => i.id === editingId), values);
  $("editor").close();
  update();
});

$("cancel-button").addEventListener("click", closeEditor);
// Escape key
$("editor").addEventListener("cancel", event => {
  event.preventDefault();
  closeEditor();
});
// Warn before leaving the page with unsaved edits
window.addEventListener("beforeunload", event => {
  if ($("editor").open && editorValues() !== openedValues) event.preventDefault();
});

$("template-button").addEventListener("click", () => {
  const script = $("edit-script");
  script.value = script.value ? script.value + "\n\n" + TEMPLATE : TEMPLATE;
  script.focus();
});

// ---------- Add, backup and controls ----------

$("idea-form").addEventListener("submit", event => {
  event.preventDefault();
  const title = $("idea-title").value.trim();
  if (!title) return;
  ideas.push(normalise({
    id: Date.now(),
    title,
    status: $("idea-status").value,
    publishDate: $("publish-date").value,
    notes: $("idea-notes").value.trim()
  }, 0));
  $("idea-form").reset();
  update();
});

$("export-button").addEventListener("click", () => {
  const link = make("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(ideas, null, 2)], { type: "application/json" }));
  link.download = `creator-planner-backup-${dateKey(new Date())}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

$("import-button").addEventListener("click", () => $("import-file").click());

$("import-file").addEventListener("change", async () => {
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
});

function changeMonth(step) {
  month = new Date(month.getFullYear(), month.getMonth() + step, 1);
  renderCalendar();
}

$("previous-month").addEventListener("click", () => changeMonth(-1));
$("next-month").addEventListener("click", () => changeMonth(1));
$("idea-search").addEventListener("input", renderList);
$("status-filter").addEventListener("change", renderList);
$("sort-order").addEventListener("change", renderList);

fillStatuses($("idea-status"));
fillStatuses($("edit-status"));
fillStatuses($("status-filter"));
$("add-button").disabled = false;
render();
