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

// ---------- Branches ----------

const BRANCH_KEY = "creondeaBranches";
const ACTIVE_BRANCH_KEY = "creondeaActiveBranch";
const HABIT_KEY = "creondeaHabits";
const COUNTDOWN_KEY = "creondeaCountdowns";
const ideasKey = branchId => `${STORAGE_KEY}:${branchId}`;
const habitsKey = branchId => `${HABIT_KEY}:${branchId}`;
const countdownsKey = branchId => `${COUNTDOWN_KEY}:${branchId}`;

function makeBranchId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function saveBranchesList(list) {
  try {
    localStorage.setItem(BRANCH_KEY, JSON.stringify(list));
  } catch (error) {
    console.error(error);
  }
}

function loadBranches() {
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(BRANCH_KEY) || "null");
  } catch (error) {
    stored = null;
  }
  const list = Array.isArray(stored) ? stored
    .filter(branch => branch && typeof branch === "object" && branch.id)
    .map(branch => ({
      id: String(branch.id), name: String(branch.name || "Untitled branch"),
      description: String(branch.description || ""), owner: branch.owner ? String(branch.owner) : "",
      cloud: branch.cloud === true
    }))
    : [];
  if (list.length) return list;

  // First visit: make one branch and move ideas saved by older versions into it
  const branch = { id: makeBranchId(), name: "My channel", description: "My main videos", owner: "", cloud: false };
  try {
    const old = localStorage.getItem(STORAGE_KEY);
    if (old) {
      localStorage.setItem(ideasKey(branch.id), old);
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch (error) {
    console.error(error);
  }
  saveBranchesList([branch]);
  return [branch];
}

function loadIdeas(branchId) {
  let stored = null;
  try {
    stored = localStorage.getItem(ideasKey(branchId));
    return stored ? parseIdeas(stored) : [];
  } catch (error) {
    console.error(error);
    // Keep a copy of unreadable data before anything overwrites it
    if (stored) saveSetting(ideasKey(branchId) + "-unreadable", stored);
    showMessage("Saved ideas could not be loaded.");
    return [];
  }
}

function saveIdeasLocal() {
  try {
    localStorage.setItem(ideasKey(activeBranchId), JSON.stringify(ideas));
    showMessage("");
  } catch (error) {
    console.error(error);
    showMessage("Your browser could not save. Export a backup before closing this page.");
  }
}

function saveIdeas() {
  saveIdeasLocal();
  if (CLOUD.user) queueCloudSave();
}

function activeBranch() {
  return branches.find(branch => branch.id === activeBranchId) || branches[0];
}

// ---------- Habits and countdowns ----------

function normaliseHabit(item, index) {
  return {
    id: Number(item.id) || Date.now() + index,
    name: String(item.name || "Untitled habit").slice(0, 80),
    log: textList(item.log).filter(date => validDate(date) === date)
  };
}

function normaliseCountdown(item, index) {
  return {
    id: Number(item.id) || Date.now() + index,
    title: String(item.title || "Untitled countdown").slice(0, 80),
    date: validDate(item.date)
  };
}

function loadHabits(branchId) {
  try {
    const stored = JSON.parse(localStorage.getItem(habitsKey(branchId)) || "[]");
    if (!Array.isArray(stored)) return [];
    return stored.filter(item => item && typeof item === "object").map(normaliseHabit);
  } catch (error) {
    console.error(error);
    showMessage("Saved habits could not be loaded.");
    return [];
  }
}

function loadCountdowns(branchId) {
  try {
    const stored = JSON.parse(localStorage.getItem(countdownsKey(branchId)) || "[]");
    if (!Array.isArray(stored)) return [];
    return stored
      .filter(item => item && typeof item === "object")
      .map(normaliseCountdown)
      .filter(item => item.date);
  } catch (error) {
    console.error(error);
    showMessage("Saved countdowns could not be loaded.");
    return [];
  }
}

function saveHabitsLocal() {
  try {
    localStorage.setItem(habitsKey(activeBranchId), JSON.stringify(habits));
    showMessage("");
  } catch (error) {
    console.error(error);
    showMessage("Your browser could not save. Export a backup before closing this page.");
  }
}

function saveCountdownsLocal() {
  try {
    localStorage.setItem(countdownsKey(activeBranchId), JSON.stringify(countdowns));
    showMessage("");
  } catch (error) {
    console.error(error);
    showMessage("Your browser could not save. Export a backup before closing this page.");
  }
}

function saveHabits() {
  saveHabitsLocal();
  if (CLOUD.user) queueCloudSave();
}

function saveCountdowns() {
  saveCountdownsLocal();
  if (CLOUD.user) queueCloudSave();
}

// ---------- Accounts (Supabase) ----------

const CLOUD = { client: null, user: null, status: "off", message: "" };
let authMode = "signin";
let cloudTimer = 0;
let cloudRetryTimer = 0;
let cloudRetryDelay = 0;
let cloudQueue = Promise.resolve(); // sync work runs one task at a time
let cloudPushing = false;
let cloudRefreshing = false;
let pendingSync = new Set(); // branch ids with changes that are not in the account yet
let lastSync = null; // { userId, at }
let syncError = "";
let syncErrorKind = "";
let saveErrorNotified = false;
let dataVersion = 0; // goes up when local data changes during a sync
let lastAutoRefresh = 0;
let sessionUserId; // undefined until the first session check
const PENDING_SYNC_KEY = "creondeaPendingSync";
const LAST_SYNC_KEY = "creondeaLastSync";

function loadPendingSync() {
  try {
    const list = JSON.parse(localStorage.getItem(PENDING_SYNC_KEY) || "[]");
    return new Set(Array.isArray(list) ? list.map(String) : []);
  } catch (error) {
    return new Set();
  }
}

function savePendingSync() {
  try {
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify([...pendingSync]));
  } catch (error) {
    console.error(error);
  }
}

function loadLastSync() {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_SYNC_KEY) || "null");
    return saved && saved.userId && Number(saved.at) ? saved : null;
  } catch (error) {
    return null;
  }
}

function saveLastSync() {
  try {
    if (lastSync) localStorage.setItem(LAST_SYNC_KEY, JSON.stringify(lastSync));
    else localStorage.removeItem(LAST_SYNC_KEY);
  } catch (error) {
    console.error(error);
  }
}

pendingSync = loadPendingSync();
lastSync = loadLastSync();

function queueCloudTask(task) {
  const run = cloudQueue.then(task, task);
  cloudQueue = run.catch(() => {});
  return run;
}

// Reads config.js. Returns null when accounts are not set up.
async function getClient() {
  const config = window.CREONDEA_CONFIG || {};
  const url = String(config.supabaseUrl || "").trim();
  const key = String(config.supabaseAnonKey || "").trim();
  if (!/^https?:\/\/[^\s]+$/i.test(url) || !key) return null;
  if (!CLOUD.client) {
    // The Supabase library loads from a free public CDN, so the site needs no build step
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
    CLOUD.client = createClient(url, key);
  }
  return CLOUD.client;
}

async function initCloud() {
  try {
    const client = await getClient();
    if (!client) {
      CLOUD.status = "off";
      return;
    }
    CLOUD.status = "on";
    client.auth.onAuthStateChange((event, session) => {
      // Run after this callback so Supabase can finish its own work first
      setTimeout(() => {
        if (event === "PASSWORD_RECOVERY") {
          // The user opened the reset link from their email
          setAuthMode("recovery");
          showSideTab("accounts");
          setSidebar(true);
          $("recover-password").focus();
        }
        handleSession(session);
      }, 0);
    });
    const { data } = await client.auth.getSession();
    await handleSession(data.session);
  } catch (error) {
    console.error(error);
    CLOUD.status = "error";
    CLOUD.message = "Could not reach the account service. Check your internet connection and reload.";
  } finally {
    renderAccountPanel();
    renderInfo();
  }
}

async function handleSession(session) {
  const user = session ? session.user : null;
  const nextId = user ? user.id : null;
  if (nextId === sessionUserId) return;
  sessionUserId = nextId;
  CLOUD.user = user;
  CLOUD.message = "";
  clearTimeout(cloudRetryTimer);
  cloudRetryTimer = 0;
  cloudRetryDelay = 0;
  syncError = "";
  syncErrorKind = "";
  saveErrorNotified = false;
  if (user) {
    lastSync = loadLastSync();
    if (!lastSync || lastSync.userId !== user.id) lastSync = null;
    // If loading fails, the next session check or auto-refresh tries again
    if (!(await refreshCloud({ initial: true })) && sessionUserId === nextId) sessionUserId = undefined;
  }
  renderAccountPanel();
  renderInfo();
}

async function fetchCloudList(table, branchId, userId) {
  const { data, error } = await CLOUD.client.from(table)
    .select("data").eq("branch_id", branchId).eq("user_id", userId);
  if (error) throw error;
  return (data || []).map(row => row.data || {});
}

// These loaders skip the result if the branch, account or local data changed while loading
async function loadIdeasFromCloud(branchId, version = dataVersion) {
  const userId = CLOUD.user.id;
  const list = (await fetchCloudList("ideas", branchId, userId)).map(normalise);
  if (branchId !== activeBranchId || !CLOUD.user || CLOUD.user.id !== userId || dataVersion !== version) return false;
  ideas = list;
  saveIdeasLocal();
  return true;
}

async function loadHabitsFromCloud(branchId, version = dataVersion) {
  const userId = CLOUD.user.id;
  const list = (await fetchCloudList("habits", branchId, userId)).map(normaliseHabit);
  if (branchId !== activeBranchId || !CLOUD.user || CLOUD.user.id !== userId || dataVersion !== version) return false;
  habits = list;
  saveHabitsLocal();
  return true;
}

async function loadCountdownsFromCloud(branchId, version = dataVersion) {
  const userId = CLOUD.user.id;
  const list = (await fetchCloudList("countdowns", branchId, userId))
    .map(normaliseCountdown).filter(item => item.date);
  if (branchId !== activeBranchId || !CLOUD.user || CLOUD.user.id !== userId || dataVersion !== version) return false;
  countdowns = list;
  saveCountdownsLocal();
  return true;
}

// Saves one table's rows for a branch, then removes rows that are no longer in the list
async function pushBranchItems(table, userId, branchId, list) {
  if (list.length) {
    const rows = list.map(item => ({ user_id: userId, branch_id: branchId, id: item.id, data: item }));
    const { error: upsertError } = await CLOUD.client.from(table).upsert(rows);
    if (upsertError) throw upsertError;
  }
  let remove = CLOUD.client.from(table).delete().eq("branch_id", branchId).eq("user_id", userId);
  if (list.length) remove = remove.not("id", "in", `(${list.map(item => item.id).join(",")})`);
  const { error: deleteError } = await remove;
  if (deleteError) throw deleteError;
}

// Saves one branch and all its videos, habits and countdowns to the signed-in account
async function pushBranchData(branch, list, habitList = [], countdownList = []) {
  const userId = CLOUD.user.id;
  const { error: branchError } = await CLOUD.client.from("branches").upsert({
    id: branch.id, user_id: userId, name: branch.name, description: branch.description
  });
  if (branchError) throw branchError;

  // Save new rows first, then remove ones that are no longer in the list
  await pushBranchItems("ideas", userId, branch.id, list);
  await pushBranchItems("habits", userId, branch.id, habitList);
  await pushBranchItems("countdowns", userId, branch.id, countdownList);
}

function markSynced() {
  if (!CLOUD.user) return;
  lastSync = { userId: CLOUD.user.id, at: Date.now() };
  saveLastSync();
}

function setSyncError(error, kind) {
  console.error(error);
  syncErrorKind = kind;
  if (kind === "offline" || (typeof navigator !== "undefined" && navigator.onLine === false)) {
    syncErrorKind = "offline";
    syncError = "You are offline. Changes are saved in this browser and will sync when you are back online.";
  } else if (kind === "save") {
    syncError = "Could not save changes to your account. Changes are safe in this browser. Retrying soon.";
  } else {
    syncError = "Could not check for new changes from your account. Will try again soon.";
  }
}

function clearSyncError() {
  syncError = "";
  syncErrorKind = "";
  saveErrorNotified = false;
  cloudRetryDelay = 0;
  clearTimeout(cloudRetryTimer);
  cloudRetryTimer = 0;
}

function scheduleFlush(delay = 700) {
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(() => { flushCloud(); }, delay);
}

function scheduleSyncRetry() {
  if (!CLOUD.user || cloudRetryTimer) return;
  const delay = cloudRetryDelay || 5000;
  cloudRetryTimer = setTimeout(async () => {
    cloudRetryTimer = 0;
    cloudRetryDelay = Math.min(Math.max(delay * 2, 5000), 60000);
    if (!CLOUD.user) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      scheduleSyncRetry();
      return;
    }
    if (pendingSync.size) {
      await flushCloud();
    } else {
      lastAutoRefresh = 0;
      autoRefreshCloud();
    }
  }, delay);
}

function reportSaveFailure(error) {
  setSyncError(error, "save");
  scheduleSyncRetry();
  if (!saveErrorNotified) {
    saveErrorNotified = true;
    toast(syncError);
  }
  renderAccountPanel();
  renderInfo();
}

function queueCloudSave() {
  dataVersion++;
  if (!CLOUD.user) return;
  pendingSync.add(activeBranchId);
  savePendingSync();
  scheduleFlush(700);
  renderAccountPanel();
  renderInfo();
}

function listsForBranch(branchId) {
  return branchId === activeBranchId
    ? [ideas, habits, countdowns]
    : [loadIdeas(branchId), loadHabits(branchId), loadCountdowns(branchId)];
}

function removeBranchLocalData(branchId) {
  try {
    localStorage.removeItem(ideasKey(branchId));
    localStorage.removeItem(habitsKey(branchId));
    localStorage.removeItem(countdownsKey(branchId));
  } catch (error) {
    console.error(error);
  }
}

// Saves every branch with pending changes. Runs only inside the cloud queue.
async function flushPending() {
  const userId = CLOUD.user && CLOUD.user.id;
  if (!userId || !pendingSync.size) return true;
  cloudPushing = true;
  renderAccountPanel();
  renderInfo();
  let allOk = true;
  let lastError = null;
  let cancelled = false;
  const ids = [...pendingSync];
  for (const id of ids) {
    const currentUserId = CLOUD.user && CLOUD.user.id;
    if (!currentUserId || currentUserId !== userId) { cancelled = true; break; }
    const branch = branches.find(item => item.id === id);
    if (!branch) { pendingSync.delete(id); savePendingSync(); continue; }
    if (branch.owner && branch.owner !== userId) { pendingSync.delete(id); savePendingSync(); continue; }
    // Remove it first, so an edit made during the save marks this branch again
    pendingSync.delete(id);
    savePendingSync();
    const [list, habitList, countdownList] = listsForBranch(id);
    try {
      if (branch.owner !== userId) {
        branch.owner = userId;
        saveBranchesList(branches);
      }
      await pushBranchData(branch, list, habitList, countdownList);
      branch.cloud = true;
      saveBranchesList(branches);
      markSynced();
    } catch (error) {
      lastError = error;
      allOk = false;
      pendingSync.add(id);
      savePendingSync();
    }
  }
  cloudPushing = false;
  if (!cancelled) {
    if (!allOk) {
      setSyncError(lastError || new Error("Save failed"), "save");
      scheduleSyncRetry();
      if (!saveErrorNotified) {
        saveErrorNotified = true;
        toast(syncError);
      }
    } else {
      clearSyncError();
      if (pendingSync.size) scheduleFlush(700);
    }
  }
  renderAccountPanel();
  renderInfo();
  return !cancelled && allOk && !pendingSync.size;
}

// Saves pending changes now. Saves run one at a time, so they cannot mix.
function flushCloud() {
  clearTimeout(cloudTimer);
  cloudTimer = 0;
  return queueCloudTask(() => flushPending());
}

// Refreshes from the account, but only after pending local changes are saved.
async function refreshCloud({ manual = false, initial = false } = {}) {
  const userId = CLOUD.user && CLOUD.user.id;
  if (!userId || !CLOUD.client) return false;
  return queueCloudTask(async () => {
    if (!CLOUD.user || CLOUD.user.id !== userId) return false;
    cloudRefreshing = true;
    renderAccountPanel();
    renderInfo();
    try {
      let ready = true;
      if (!initial && pendingSync.size) ready = await flushPending();
      if (!ready || (pendingSync.size && !initial)) {
        if (manual) toast(syncError || "Could not save changes yet. Retrying soon.");
        return false;
      }
      const result = await pullCloudData();
      if (result && CLOUD.user && CLOUD.user.id === userId) {
        if (pendingSync.size) {
          scheduleSyncRetry();
        } else {
          clearSyncError();
        }
        markSynced();
        if (manual && !syncError) toast("Sync complete");
        else if (manual) toast(syncError || "Sync finished. Some local changes are still waiting to save.");
      } else if (CLOUD.user && CLOUD.user.id === userId) {
        if (!syncError) setSyncError(new Error("Refresh failed"), "refresh");
        scheduleSyncRetry();
        if (manual) toast("Could not sync. " + syncError);
      }
      return result && !pendingSync.size;
    } catch (error) {
      if (CLOUD.user && CLOUD.user.id === userId) {
        setSyncError(error, "refresh");
        scheduleSyncRetry();
        if (manual) toast("Could not sync. " + syncError);
      }
      return false;
    } finally {
      cloudRefreshing = false;
      if (CLOUD.user && CLOUD.user.id === userId) {
        renderAccountPanel();
        renderInfo();
      }
    }
  });
}

function autoRefreshCloud() {
  if (!CLOUD.user || !CLOUD.client || cloudRefreshing || cloudPushing) return;
  if (document.visibilityState === "hidden" || document.querySelector("dialog[open]")) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  if (Date.now() - lastAutoRefresh < 2000) return;
  lastAutoRefresh = Date.now();
  refreshCloud().catch(error => console.error(error));
}

// Loads the account's branches, videos, habits and countdowns. Returns true on success.
async function pullCloudData() {
  CLOUD.message = "";
  const userId = CLOUD.user && CLOUD.user.id;
  if (!userId) return false;
  const version = dataVersion;
  const blocked = new Set(); // branches with local changes that could not be saved yet
  try {
    const { data, error } = await CLOUD.client.from("branches")
      .select("id, name, description").order("created_at", { ascending: true });
    if (error) throw error;
    const list = (data || []).map(branch => ({
      id: String(branch.id), name: String(branch.name || "Untitled branch"),
      description: String(branch.description || ""), owner: userId, cloud: true
    }));
    const cloudIds = new Set(list.map(branch => branch.id));

    // Branches with videos, habits or countdowns made on this device while signed out join the account.
    // Branches that belong to another account are not uploaded. Branches deleted on another device leave.
    let localUploadFailed = false;
    let uploadError = null;
    for (const local of branches) {
      const isPending = pendingSync.has(local.id);
      if (cloudIds.has(local.id)) {
        if (!isPending) continue;
        if (local.owner && local.owner !== userId) { pendingSync.delete(local.id); savePendingSync(); continue; }
        const remote = list.find(branch => branch.id === local.id);
        if (remote) { remote.name = local.name; remote.description = local.description; }
        const [localIdeas, localHabits, localCountdowns] = listsForBranch(local.id);
        try {
          if (local.owner !== userId) { local.owner = userId; saveBranchesList(branches); }
          await pushBranchData(local, localIdeas, localHabits, localCountdowns);
          local.cloud = true;
          saveBranchesList(branches);
          pendingSync.delete(local.id);
          savePendingSync();
          markSynced();
        } catch (error) {
          console.error(error);
          localUploadFailed = true;
          uploadError = error;
          blocked.add(local.id);
        }
        continue;
      }

      // Local branch that is not in the account yet
      if (local.owner && local.owner !== userId) continue;
      const [localIdeas, localHabits, localCountdowns] = listsForBranch(local.id);
      const hasData = localIdeas.length || localHabits.length || localCountdowns.length;
      if (local.owner === userId && local.cloud && !isPending) {
        // It was in the account before and was deleted on another device
        continue;
      }
      if (!hasData && !isPending) continue;
      local.owner = userId;
      list.push(local);
      try {
        await pushBranchData(local, localIdeas, localHabits, localCountdowns);
        local.cloud = true;
        saveBranchesList(branches);
        pendingSync.delete(local.id);
        savePendingSync();
        markSynced();
      } catch (error) {
        // Keep the branch on this device and try to upload it again soon
        console.error(error);
        localUploadFailed = true;
        uploadError = error;
        blocked.add(local.id);
        pendingSync.add(local.id);
        savePendingSync();
      }
    }

    if (!list.length) {
      const branch = { id: makeBranchId(), name: "My channel", description: "My main videos", owner: userId, cloud: true };
      list.push(branch);
      await pushBranchData(branch, [], [], []);
    }
    if (!CLOUD.user || CLOUD.user.id !== userId) return false; // signed out while loading
    if (dataVersion !== version) {
      // Local changes happened during this load. Keep them and try again on the next sync.
      if (localUploadFailed) {
        CLOUD.message = "Some local data is on this device only and could not be saved to your account yet.";
        setSyncError(uploadError || new Error("Save failed"), "save");
        scheduleSyncRetry();
        if (!saveErrorNotified) {
          saveErrorNotified = true;
          toast(syncError);
        }
      }
      return true;
    }

    const oldIds = new Set(branches.map(branch => branch.id));
    branches = list;
    saveBranchesList(branches);
    const keepIds = new Set(list.map(branch => branch.id));
    for (const id of oldIds) {
      if (!keepIds.has(id)) {
        removeBranchLocalData(id);
        pendingSync.delete(id);
      }
    }
    savePendingSync();
    if (!branches.some(branch => branch.id === activeBranchId)) activeBranchId = branches[0].id;
    saveSetting(ACTIVE_BRANCH_KEY, activeBranchId);
    const branchId = activeBranchId;
    habits = loadHabits(branchId);
    countdowns = loadCountdowns(branchId);

    // Still show local data for any part that cannot load from the account
    const warnings = [];
    if (blocked.has(branchId)) {
      ideas = loadIdeas(branchId);
      habits = loadHabits(branchId);
      countdowns = loadCountdowns(branchId);
    } else {
      try {
        await loadIdeasFromCloud(branchId, version);
      } catch (error) {
        console.error(error);
        ideas = loadIdeas(branchId);
        warnings.push("videos");
      }
      try {
        await loadHabitsFromCloud(branchId, version);
      } catch (error) {
        console.error(error);
        habits = loadHabits(branchId);
        warnings.push("habits");
      }
      try {
        await loadCountdownsFromCloud(branchId, version);
      } catch (error) {
        console.error(error);
        countdowns = loadCountdowns(branchId);
        warnings.push("countdowns");
      }
    }
    const message = [];
    if (localUploadFailed) message.push("Some local data is on this device only and could not be saved to your account yet.");
    if (warnings.length) message.push(`Could not load ${warnings.join(", ")} from your account. Showing data saved on this device.`);
    if (message.length) CLOUD.message = message.join(" ");
    if (localUploadFailed) {
      setSyncError(uploadError || new Error("Save failed"), "save");
      scheduleSyncRetry();
      if (!saveErrorNotified) {
        saveErrorNotified = true;
        toast(syncError);
      }
    }
    render();
    renderBranchPanel();
    return true;
  } catch (error) {
    console.error(error);
    CLOUD.message = "Could not load your account data. " + (error.message || "Please try again.");
    return false;
  }
}

async function switchBranch(branchId) {
  if (branchId === activeBranchId || !branches.some(branch => branch.id === branchId)) return;
  await flushCloud();
  activeBranchId = branchId;
  saveSetting(ACTIVE_BRANCH_KEY, branchId);
  ideas = loadIdeas(branchId);
  habits = loadHabits(branchId);
  countdowns = loadCountdowns(branchId);
  if (CLOUD.user && !pendingSync.has(branchId)) {
    const warnings = [];
    try {
      await loadIdeasFromCloud(branchId);
    } catch (error) {
      console.error(error);
      ideas = loadIdeas(branchId);
      warnings.push("videos");
    }
    try {
      await loadHabitsFromCloud(branchId);
    } catch (error) {
      console.error(error);
      habits = loadHabits(branchId);
      warnings.push("habits");
    }
    try {
      await loadCountdownsFromCloud(branchId);
    } catch (error) {
      console.error(error);
      countdowns = loadCountdowns(branchId);
      warnings.push("countdowns");
    }
    if (warnings.length) {
      CLOUD.message = `Could not load ${warnings.join(", ")} from your account. Showing data saved on this device.`;
    }
  } else if (CLOUD.user) {
    // The save did not finish, so keep the local copy until it can sync.
    scheduleSyncRetry();
  }
  if (branchId !== activeBranchId) return; // another branch was picked while loading
  render();
  renderBranchPanel();
  renderInfo();
}

async function createBranch(name, description) {
  dataVersion++;
  const branch = { id: makeBranchId(), name, description, owner: CLOUD.user ? CLOUD.user.id : "", cloud: false };
  branches.push(branch);
  saveBranchesList(branches);
  if (CLOUD.user) {
    try {
      const { error } = await CLOUD.client.from("branches")
        .insert({ id: branch.id, user_id: CLOUD.user.id, name, description });
      if (error) throw error;
      branch.cloud = true;
      saveBranchesList(branches);
      pendingSync.delete(branch.id);
      savePendingSync();
      markSynced();
    } catch (error) {
      pendingSync.add(branch.id);
      savePendingSync();
      reportSaveFailure(error);
    }
  }
  await switchBranch(branch.id);
  toast(`Branch "${name}" created`);
}

async function updateBranch(branch) {
  dataVersion++;
  saveBranchesList(branches);
  if (CLOUD.user) {
    try {
      const { error } = await CLOUD.client.from("branches")
        .update({ name: branch.name, description: branch.description })
        .eq("id", branch.id).eq("user_id", CLOUD.user.id);
      if (error) throw error;
      markSynced();
    } catch (error) {
      pendingSync.add(branch.id);
      savePendingSync();
      reportSaveFailure(error);
    }
  }
  renderBranchIndicator();
  renderBranchPanel();
  renderInfo();
}

async function deleteBranch(branch) {
  if (branches.length <= 1) return;
  if (!confirm(`Delete the branch "${branch.name}" and all its videos, habits and countdowns?`)) return;
  // Do not upload the branch that is about to be deleted, and finish any save first
  dataVersion++;
  const hadPending = pendingSync.has(branch.id);
  pendingSync.delete(branch.id);
  savePendingSync();
  await flushCloud();
  if (CLOUD.user && branch.owner === CLOUD.user.id) {
    try {
      const { error } = await CLOUD.client.from("branches").delete()
        .eq("id", branch.id).eq("user_id", CLOUD.user.id);
      if (error) throw error;
      markSynced();
    } catch (error) {
      console.error(error);
      if (hadPending) {
        pendingSync.add(branch.id);
        savePendingSync();
        scheduleSyncRetry();
      }
      CLOUD.message = "Could not delete the branch from your account. " + (error.message || "");
      renderInfo();
      return;
    }
  }
  branches = branches.filter(item => item.id !== branch.id);
  saveBranchesList(branches);
  removeBranchLocalData(branch.id);
  pendingSync.delete(branch.id);
  savePendingSync();
  if (branch.id === activeBranchId) await switchBranch(branches[0].id);
  renderBranchPanel();
  renderInfo();
  toast(`Branch "${branch.name}" deleted`);
}

function friendlyAuthError(message) {
  const text = String(message || "");
  if (/invalid login credentials/i.test(text)) return "That email or password is not correct.";
  if (/already registered|already exists/i.test(text)) return "An account with this email already exists. Sign in instead.";
  if (/at least 6 characters|password should be/i.test(text)) return "Use a password with at least 6 characters.";
  if (/not confirmed|confirm/i.test(text)) return "Confirm your email first, then sign in. Check your inbox and spam folder.";
  if (/should be different|different from the (old|previous)/i.test(text)) return "Use a new password that is different from the old one.";
  if (/expired|invalid.*token|otp/i.test(text)) return "This reset link is old or not valid. Ask for a new link.";
  if (/rate limit|too many/i.test(text)) return "Too many tries. Wait a minute and try again.";
  if (/fetch|network|connect/i.test(text)) return "Could not reach the account service. Check your internet connection.";
  return text || "Something went wrong. Please try again.";
}

async function submitAuth(event) {
  event.preventDefault();
  const signup = authMode === "signup";
  const reset = authMode === "reset";
  const email = $("auth-email").value.trim();
  const password = $("auth-password").value;
  const name = $("auth-name").value.trim();
  if (!email || (!reset && !password)) return;
  if (signup && password.length < 6) {
    $("auth-message").textContent = "Use a password with at least 6 characters.";
    return;
  }
  const button = $("auth-submit");
  button.disabled = true;
  $("auth-message").textContent = signup ? "Creating your account..." : reset ? "Sending reset link..." : "Signing in...";
  try {
    const client = await getClient();
    if (!client) throw new Error("Accounts are not set up yet.");
    if (reset) {
      // Supabase sends the email. The link comes back to this page as a recovery session.
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.href.split("#")[0]
      });
      if (error) throw error;
      $("auth-message").textContent = "If an account exists for that email, a reset link is on its way. Check your inbox and spam folder.";
    } else if (signup) {
      const { data, error } = await client.auth.signUp({
        email, password,
        options: { data: { name }, emailRedirectTo: window.location.href.split("#")[0] }
      });
      if (error) throw error;
      $("auth-message").textContent = data.session
        ? "Account created. You are signed in."
        : "Account created. Check your email to confirm it, then sign in.";
    } else {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      $("auth-message").textContent = "Signed in.";
    }
    if (!reset) $("auth-form").reset();
  } catch (error) {
    console.error(error);
    $("auth-message").textContent = friendlyAuthError(error.message);
  }
  button.disabled = false;
  renderAccountPanel(true);
}

async function submitRecovery(event) {
  event.preventDefault();
  const password = $("recover-password").value;
  const repeat = $("recover-password2").value;
  if (password.length < 6) {
    $("auth-message").textContent = "Use a password with at least 6 characters.";
    return;
  }
  if (password !== repeat) {
    $("auth-message").textContent = "The two passwords are not the same.";
    return;
  }
  const button = $("recover-submit");
  button.disabled = true;
  $("auth-message").textContent = "Saving your new password...";
  try {
    const client = await getClient();
    if (!client) throw new Error("Accounts are not set up yet.");
    const { error } = await client.auth.updateUser({ password });
    if (error) throw error;
    $("recover-form").reset();
    setAuthMode("signin");
    $("auth-message").textContent = "Password updated. You are signed in.";
  } catch (error) {
    console.error(error);
    $("auth-message").textContent = friendlyAuthError(error.message);
  }
  button.disabled = false;
  renderAccountPanel(true);
}

async function signOut() {
  if (!CLOUD.client) return;
  await flushCloud();
  const { error } = await CLOUD.client.auth.signOut();
  if (error) {
    console.error(error);
    CLOUD.message = friendlyAuthError(error.message);
    $("auth-message").textContent = CLOUD.message;
    renderInfo();
    return;
  }
  toast("Signed out");
}

// ---------- State ----------

let branches = loadBranches();
let activeBranchId = readSetting(ACTIVE_BRANCH_KEY, "");
if (!branches.some(branch => branch.id === activeBranchId)) activeBranchId = branches[0].id;
let ideas = loadIdeas(activeBranchId);
let habits = loadHabits(activeBranchId);
let countdowns = loadCountdowns(activeBranchId);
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

function nextLocalId(list) {
  return list.reduce((id, item) => Math.max(id, (Number(item.id) || 0) + 1), Date.now());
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
  const branchId = activeBranchId;
  ideas.splice(position, 1);
  update();
  toast(`Deleted "${idea.title}"`, () => {
    if (branchId !== activeBranchId) {
      toast("Undo is not available in another branch.");
      return;
    }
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
  renderBranchIndicator();
  renderCounts();
  renderNextUpload();
  renderTagFilter();
  renderList();
  renderCalendar();
  renderHabits();
  renderCountdowns();
  renderFocusVideos();
  renderInsights();
}

function renderBranchIndicator() {
  const branch = activeBranch();
  $("current-branch").textContent = branch ? branch.name : "";
}

function syncStateInfo() {
  if (cloudPushing || cloudRefreshing) {
    return { state: "busy", label: cloudPushing ? "Saving changes…" : "Checking for changes…" };
  }
  if (syncError) {
    const label = syncErrorKind === "offline" ? "Offline" : syncErrorKind === "refresh" ? "Sync problem" : "Save failed";
    return { state: "error", label };
  }
  if (pendingSync.size) return { state: "waiting", label: "Saving changes…" };
  return { state: "ok", label: "Synced" };
}

function syncLastSyncTime() {
  if (!CLOUD.user || !lastSync || lastSync.userId !== CLOUD.user.id) return 0;
  return lastSync.at;
}

function formatSyncTime(at) {
  const diff = Math.max(0, Date.now() - at);
  if (diff < 45000) return "just now";
  if (diff < 3600000) return `${Math.max(1, Math.round(diff / 60000))} min ago`;
  const date = new Date(at);
  const sameDay = date.toDateString() === new Date().toDateString();
  if (sameDay) return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function renderSyncStatus() {
  const box = $("sync-box");
  if (!box) return;
  const user = CLOUD.user;
  box.hidden = !user || authMode === "recovery";
  if (box.hidden) return;
  const info = syncStateInfo();
  box.dataset.state = info.state;
  $("sync-state").textContent = info.label;
  const at = syncLastSyncTime();
  $("sync-last").textContent = at ? `Last sync: ${formatSyncTime(at)}` : "Last sync: not yet";
  $("sync-error").hidden = !syncError;
  $("sync-error").textContent = syncError || "";
  const busy = cloudPushing || cloudRefreshing;
  $("sync-now").disabled = busy;
  $("sync-now").textContent = busy ? "Syncing…" : "Sync now";
}

function renderAccountPanel(keepMessage) {
  const off = CLOUD.status !== "on";
  const user = CLOUD.user;
  const recovery = authMode === "recovery";
  $("auth-form").hidden = off || Boolean(user) || recovery;
  $("recover-form").hidden = authMode !== "recovery";
  $("account-user").hidden = !user || recovery;
  $("account-status").textContent = CLOUD.status === "error"
    ? CLOUD.message
    : off
      ? "Accounts are not set up yet. Add your Supabase project URL and anon key to config.js, then reload. You can still use Creondea without an account."
      : user
      ? CLOUD.message || "You are signed in. Your branches, videos, habits and countdowns are saved to your account."
      : "Sign in or create an account to keep your branches, videos, habits and countdowns safe on every device.";
  if (user) {
    const meta = user.user_metadata || {};
    const name = meta.name || meta.full_name || "";
    $("account-name").textContent = name;
    $("account-name").hidden = !name;
    $("account-email").textContent = user.email || "";
  }
  if (!keepMessage) {
    $("auth-message").textContent = authMode === "recovery" ? "Enter a new password for your account." : "";
  }
  renderSyncStatus();
}

function renderBranchPanel() {
  const list = $("branch-list");
  const rows = branches.map(branch => {
    const row = make("div", "", "branch-row" + (branch.id === activeBranchId ? " active" : ""));
    const nameButton = makeButton(branch.name, "branch-pick", () => switchBranch(branch.id));
    if (branch.id === activeBranchId) nameButton.setAttribute("aria-current", "true");
    row.append(nameButton);
    if (branch.description) row.append(make("p", branch.description, "muted"));
    const actions = make("div", "", "row");
    actions.append(makeButton("Rename", "secondary small", () => {
      const name = prompt("New branch name", branch.name);
      if (name === null) return;
      const trimmed = name.trim();
      if (!trimmed || trimmed === branch.name) return;
      branch.name = trimmed;
      updateBranch(branch);
    }));
    if (branches.length > 1) actions.append(makeButton("Delete", "danger small", () => deleteBranch(branch)));
    row.append(actions);
    return row;
  });
  const title = make("h3", `Your branches (${branches.length})`, "side-subhead");
  list.replaceChildren(title, ...rows);
}

function infoRow(label, value) {
  const row = make("div", "", "info-row");
  row.append(make("span", label, "muted"), make("span", value));
  return row;
}

function renderInfo() {
  const rows = [
    infoRow("App", "Creondea · Creative workflow"),
    infoRow("Version", "1.2")
  ];
  if (CLOUD.user) {
    const meta = CLOUD.user.user_metadata || {};
    if (meta.name) rows.push(infoRow("Name", String(meta.name)));
    rows.push(infoRow("Account", CLOUD.user.email || "Signed in"));
    if (CLOUD.user.created_at) {
      rows.push(infoRow("Member since", shortDate(CLOUD.user.created_at.slice(0, 10), { year: "numeric", month: "short", day: "numeric" })));
    }
    rows.push(infoRow("Sync", syncStateInfo().label));
    rows.push(infoRow("Last sync", syncLastSyncTime() ? formatSyncTime(syncLastSyncTime()) : "Not yet"));
  } else {
    const account = CLOUD.status === "on" ? "Not signed in" : CLOUD.status === "error" ? "Service unavailable" : "Not set up";
    rows.push(infoRow("Account", account));
  }
  rows.push(
    infoRow("Where data is saved", CLOUD.user ? "In this browser and in your account" : "In this browser only"),
    infoRow("Current branch", activeBranch() ? activeBranch().name : "None"),
    infoRow("Branches", String(branches.length)),
    infoRow("Videos in this branch", String(ideas.length)),
    infoRow("Habits in this branch", String(habits.length)),
    infoRow("Countdowns in this branch", String(countdowns.length))
  );
  const list = $("info-list");
  list.replaceChildren(...rows);
  if (syncError) list.append(make("p", syncError, "muted info-note"));
  if (CLOUD.message) list.append(make("p", CLOUD.message, "muted info-note"));
}

const SIDE_TABS = ["accounts", "branches", "info"];
let sideTab = readSetting("creondeaSideTab", "accounts");

function showSideTab(name) {
  sideTab = SIDE_TABS.includes(name) ? name : "accounts";
  saveSetting("creondeaSideTab", sideTab);
  document.querySelectorAll("[data-side]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.side === sideTab));
    $("side-" + button.dataset.side).hidden = button.dataset.side !== sideTab;
  });
}

function setSidebar(open) {
  $("sidebar").hidden = !open;
  $("sidebar-scrim").hidden = !open;
  $("sidebar-toggle").setAttribute("aria-expanded", String(open));
  if (open) {
    renderAccountPanel();
    renderBranchPanel();
    renderInfo();
  }
}

function setAuthMode(mode) {
  authMode = ["signup", "reset", "recovery"].includes(mode) ? mode : "signin";
  const signup = authMode === "signup";
  const reset = authMode === "reset";
  $("auth-name").hidden = !signup;
  $("auth-name-label").hidden = !signup;
  $("auth-password").hidden = reset;
  $("auth-password").required = !reset;
  $("auth-password").autocomplete = signup ? "new-password" : "current-password";
  $("auth-forgot").hidden = authMode !== "signin";
  $("auth-submit").textContent = signup ? "Create account" : reset ? "Send reset link" : "Sign in";
  $("auth-switch").textContent = authMode === "signin" ? "Create account" : reset ? "Back to sign in" : "I already have an account";
  $("auth-message").textContent = authMode === "recovery" ? "Enter a new password for your account." : "";
  renderAccountPanel(true);
}

function showTab(name) {
  tab = ["videos", "calendar", "focus", "habits", "insights"].includes(name) ? name : "videos";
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

function dayHeadline(key) {
  const diff = daysBetween(today(), key);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return shortDate(key, { weekday: "long", month: "long", day: "numeric" });
}

function dayPlanItem(idea) {
  const row = make("div", "", "day-item" + (isOverdue(idea) ? " overdue" : ""));
  const meta = make("div", "", "day-item-meta");
  meta.append(make("span", idea.status));
  if (idea.status !== "Published") meta.append(make("span", relativeDay(idea.publishDate), "muted"));
  row.append(videoButton(idea), meta);
  return row;
}

function renderDayPlan(container) {
  const panel = make("div", "", "day-view" + (cursor === today() ? " today" : ""));
  const head = make("div", "", "day-view-head");
  const title = make("div");
  title.append(
    make("strong", dayHeadline(cursor)),
    make("p", shortDate(cursor, { weekday: "long", month: "long", day: "numeric", year: "numeric" }), "muted")
  );
  head.append(title, makeButton("+ Add video on this day", "secondary", () => openAdder(cursor)));
  panel.append(head);

  const byDate = (a, b) => (a.publishDate || "9999").localeCompare(b.publishDate || "9999");
  const overdue = ideas.filter(isOverdue).sort(byDate);
  if (overdue.length) {
    const section = make("div", "", "day-section");
    section.append(make("h3", `Overdue (${overdue.length})`), ...overdue.map(dayPlanItem));
    panel.append(section);
  }

  const scheduled = ideas.filter(idea => idea.publishDate === cursor).sort((a, b) => a.title.localeCompare(b.title));
  const section = make("div", "", "day-section");
  section.append(make("h3", `Scheduled (${scheduled.length})`));
  if (scheduled.length) section.append(...scheduled.map(dayPlanItem));
  else section.append(make("p", "Nothing scheduled for this day. Add a video, or drag one here to move it.", "muted"));
  panel.append(section);

  dropTarget(panel, "text/idea-date", id => {
    const idea = ideas.find(i => i.id === id);
    if (!idea || idea.publishDate === cursor) return;
    idea.publishDate = cursor;
    update();
    toast("Rescheduled to " + cursor);
  });
  container.replaceChildren(panel);
}

function renderCalendar() {
  const calendar = $("calendar");
  calendar.className = "calendar " + (calendarView === "day" ? "day-cal" : calendarView);
  $("calendar-nav").hidden = calendarView === "agenda";
  $("calendar-hint").hidden = calendarView === "agenda";
  $("calendar-hint").textContent = calendarView === "day"
    ? "Click a video to edit it. Drag a video here to move it to this day."
    : "Click a date to add a video. Drag a video to reschedule it.";
  document.querySelectorAll("[data-calendar]").forEach(button =>
    button.setAttribute("aria-pressed", String(button.dataset.calendar === calendarView)));

  if (calendarView === "day") {
    $("month-name").textContent = shortDate(cursor, { month: "long", year: "numeric" });
    renderDayPlan(calendar);
    return;
  }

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
  if (calendarView === "day") {
    cursor = addDays(cursor, step);
  } else if (calendarView === "week") {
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
  const weekStart = startOfWeek(today());
  $("habit-week-count").textContent = habits.reduce((sum, habit) =>
    sum + habit.log.filter(date => date >= weekStart && date <= today()).length, 0);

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

function freshTimer(minutes, ideaId = 0, kind = "focus") {
  return { minutes, ideaId, kind, end: 0, left: minutes * 60 };
}

function loadTimer() {
  try {
    const saved = JSON.parse(readSetting("creatorTimer", "null"));
    if (!saved || !Number.isFinite(Number(saved.minutes))) return freshTimer(25);
    const minutes = Math.round(Number(saved.minutes));
    if (minutes < 1 || minutes > 180) return freshTimer(25);
    const kind = saved.kind === "focus" || saved.kind === "break"
      ? saved.kind
      : (minutes === 25 ? "focus" : "break");
    const savedLeft = Number(saved.left);
    return {
      minutes,
      ideaId: Number(saved.ideaId) || 0,
      kind,
      end: Number(saved.end) || 0,
      left: savedLeft > 0 && savedLeft <= minutes * 60 ? savedLeft : minutes * 60
    };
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
  return date === today() ? Number(count) || 0 : 0;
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
  $("timer-mode").textContent = timer.kind === "focus"
    ? (timer.end ? "Focus session in progress" : "Focus session")
    : (timer.end ? "Break in progress" : "Break");
  $("timer-start").textContent = timer.end ? "Pause" : timer.kind === "focus" ? "Start focus" : "Start break";
  $("sessions-today").textContent = `Focus sessions finished today: ${sessionsToday()}`;
  document.title = timer.end ? `${clock} · Creondea` : "Creondea — Your Creative Workflow";
  document.querySelectorAll("[data-minutes]").forEach(button =>
    button.setAttribute("aria-pressed", String(Number(button.dataset.minutes) === timer.minutes && button.dataset.kind === timer.kind)));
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
  const wasFocus = timer.kind === "focus";
  let message = "Break over. Ready for the next one?";
  if (wasFocus) {
    const idea = ideas.find(i => i.id === timer.ideaId);
    if (idea) idea.focusMinutes += timer.minutes;
    const count = sessionsToday() + 1;
    saveSetting("creatorSessions", `${today()}:${count}`);
    message = count % 4 === 0
      ? "Focus session done. Take a 15 minute break."
      : "Focus session done. Take a break.";
  }
  timer = freshTimer(timer.minutes, timer.ideaId, timer.kind);
  saveTimer();
  update();
  beep();
  toast(message);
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

// ---------- Habits ----------

function habitStats(habit) {
  const dates = new Set(habit.log);
  const todayKey = today();
  let current = 0;
  let day = dates.has(todayKey) ? todayKey : addDays(todayKey, -1);
  while (dates.has(day)) {
    current++;
    day = addDays(day, -1);
  }
  let best = 0;
  let run = 0;
  let previous = "";
  [...dates].sort().forEach(date => {
    run = previous && daysBetween(previous, date) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  });
  return { current, best, total: dates.size };
}

function updateHabits() {
  saveHabits();
  renderHabits();
  renderInsights();
}

function addHabit(name) {
  const clean = name.trim().slice(0, 80);
  if (!clean) return;
  if (habits.some(habit => habit.name.toLowerCase() === clean.toLowerCase())) {
    toast("That habit already exists");
    return;
  }
  habits.push({ id: nextLocalId(habits), name: clean, log: [] });
  updateHabits();
  toast(`Habit "${clean}" added`);
}

function toggleHabit(id, key) {
  if (key > today()) return;
  const habit = habits.find(item => item.id === id);
  if (!habit) return;
  habit.log = habit.log.includes(key)
    ? habit.log.filter(date => date !== key)
    : textList([...habit.log, key]);
  updateHabits();
}

function deleteHabit(habit) {
  const position = habits.indexOf(habit);
  const branchId = activeBranchId;
  habits.splice(position, 1);
  updateHabits();
  toast(`Deleted habit "${habit.name}"`, () => {
    if (branchId !== activeBranchId) {
      toast("Undo is not available in another branch.");
      return;
    }
    habits.splice(position, 0, habit);
    updateHabits();
  });
}

function makeHabitCard(habit) {
  const stats = habitStats(habit);
  const doneToday = habit.log.includes(today());
  const card = make("article", "", "habit-card" + (doneToday ? " done" : ""));
  const head = make("div", "", "habit-head");
  head.append(make("h3", habit.name));
  const remove = makeButton("Delete", "danger small", () => deleteHabit(habit));
  remove.setAttribute("aria-label", "Delete habit " + habit.name);
  head.append(remove);
  card.append(head, make("p", `${stats.current}-day streak · Best ${stats.best} · ${stats.total} check-ins`, "muted habit-stats"));

  const week = make("div", "", "habit-week");
  for (let offset = 6; offset >= 0; offset--) {
    const key = addDays(today(), -offset);
    const logged = habit.log.includes(key);
    const button = makeButton("", "secondary habit-day" + (logged ? " logged" : "") + (key === today() ? " today" : ""), () => toggleHabit(habit.id, key));
    button.setAttribute("aria-pressed", String(logged));
    button.setAttribute("aria-label", `${logged ? "Remove check-in for" : "Check in"} ${habit.name} on ${shortDate(key, { month: "long", day: "numeric" })}`);
    button.title = key;
    button.append(
      make("span", shortDate(key, { weekday: "short" })),
      make("strong", String(parseDate(key).getDate())),
      make("span", logged ? "✓" : "", "habit-check")
    );
    week.append(button);
  }
  card.append(week);
  return card;
}

function renderHabits() {
  const list = $("habit-list");
  const doneToday = habits.filter(habit => habit.log.includes(today())).length;
  $("habit-summary").textContent = habits.length ? `${doneToday} of ${habits.length} done today` : "";
  if (!habits.length) {
    const empty = make("div", "", "empty-state");
    empty.append(
      make("h3", "No habits yet."),
      make("p", "Add one small action you can repeat, or pick an idea above.", "muted")
    );
    list.replaceChildren(empty);
    return;
  }
  list.replaceChildren(...habits.map(makeHabitCard));
}

// ---------- Countdowns ----------

function countdownLabel(days) {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days > 1) return `In ${days} days`;
  if (days === -1) return "Yesterday";
  return `${-days} days ago`;
}

function updateCountdowns() {
  saveCountdowns();
  renderCountdowns();
}

function addCountdown(title, dateValue) {
  const clean = title.trim().slice(0, 80);
  const date = validDate(dateValue);
  if (!clean || !date) {
    toast("Add a title and a date");
    return;
  }
  if (countdowns.some(item => item.title.toLowerCase() === clean.toLowerCase() && item.date === date)) {
    toast("That countdown already exists");
    return;
  }
  countdowns.push({ id: nextLocalId(countdowns), title: clean, date });
  updateCountdowns();
  toast(`Countdown "${clean}" added`);
}

function deleteCountdown(item) {
  const position = countdowns.indexOf(item);
  const branchId = activeBranchId;
  countdowns.splice(position, 1);
  updateCountdowns();
  toast(`Deleted countdown "${item.title}"`, () => {
    if (branchId !== activeBranchId) {
      toast("Undo is not available in another branch.");
      return;
    }
    countdowns.splice(position, 0, item);
    updateCountdowns();
  });
}

function makeCountdownCard(item) {
  const days = daysBetween(today(), item.date);
  const state = days < 0 ? " past" : days === 0 ? " today" : "";
  const card = make("article", "", "countdown-card" + state);
  const info = make("div", "", "countdown-info");
  info.append(
    make("h3", item.title),
    make("p", `${shortDate(item.date, { weekday: "short", month: "short", day: "numeric", year: "numeric" })} · ${countdownLabel(days)}`, "muted")
  );
  const big = make("div", "", "countdown-days");
  big.append(make("strong", days === 0 ? "Today" : String(Math.abs(days))));
  if (days !== 0) big.append(make("span", days > 0
    ? (Math.abs(days) === 1 ? "day left" : "days left")
    : (Math.abs(days) === 1 ? "day ago" : "days ago")));
  const remove = makeButton("Delete", "danger small", () => deleteCountdown(item));
  remove.setAttribute("aria-label", "Delete countdown " + item.title);
  card.append(info, big, remove);
  return card;
}

function renderCountdowns() {
  const list = $("countdown-list");
  if (!countdowns.length) {
    list.replaceChildren(make("p", "No countdowns yet. Add a launch, deadline or anniversary.", "muted"));
    return;
  }
  const sorted = [...countdowns].sort((a, b) => {
    const da = daysBetween(today(), a.date);
    const db = daysBetween(today(), b.date);
    if ((da >= 0) !== (db >= 0)) return da >= 0 ? -1 : 1;
    return da >= 0
      ? a.date.localeCompare(b.date) || a.title.localeCompare(b.title)
      : b.date.localeCompare(a.date) || a.title.localeCompare(b.title);
  });
  list.replaceChildren(...sorted.map(makeCountdownCard));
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

function backupData() {
  return {
    app: "Creondea",
    version: 2,
    exportedAt: new Date().toISOString(),
    activeBranchId,
    branches: branches.map(branch => ({
      id: branch.id,
      name: branch.name,
      description: branch.description,
      ideas: branch.id === activeBranchId ? ideas : loadIdeas(branch.id),
      habits: branch.id === activeBranchId ? habits : loadHabits(branch.id),
      countdowns: branch.id === activeBranchId ? countdowns : loadCountdowns(branch.id)
    }))
  };
}

function exportBackup() {
  download(`creator-planner-backup-${today()}.json`, JSON.stringify(backupData(), null, 2), "application/json");
}

function exportCsv() {
  // A leading apostrophe stops spreadsheets running text as a formula
  const cell = value => {
    const text = /^[=+\-@\t\r]/.test(String(value)) ? "'" + value : String(value);
    return `"${text.replace(/"/g, '""')}"`;
  };
  const rows = [["Title", "Status", "Priority", "Repeat", "Publishing date", "Published on", "Tags", "Checklist done", "Checklist total", "Focus minutes", "Notes", "Links", "Script"]];
  ideas.forEach(i => rows.push([
    i.title, i.status, PRIORITIES[i.priority], REPEATS[i.repeat], i.publishDate, i.publishedOn,
    i.tags.join(", "), i.done.length, TASKS.length + i.steps.length, i.focusMinutes, i.notes, i.links, i.script
  ]));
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

function parseBackup(text) {
  const data = JSON.parse(text);
  if (Array.isArray(data)) {
    if (data.some(item => !item || typeof item !== "object")) throw new Error("Not a list of ideas");
    return { legacyIdeas: data.map(normalise) };
  }
  if (!data || typeof data !== "object" || !Array.isArray(data.branches)) {
    throw new Error("Not a planner backup");
  }
  const list = data.branches
    .filter(branch => branch && typeof branch === "object")
    .map(branch => ({
      id: branch.id ? String(branch.id) : "",
      name: String(branch.name || "Imported branch").slice(0, 80) || "Imported branch",
      description: String(branch.description || "").slice(0, 240),
      ideas: (Array.isArray(branch.ideas) ? branch.ideas : [])
        .filter(item => item && typeof item === "object").map(normalise),
      habits: (Array.isArray(branch.habits) ? branch.habits : [])
        .filter(item => item && typeof item === "object").map(normaliseHabit),
      countdowns: (Array.isArray(branch.countdowns) ? branch.countdowns : [])
        .filter(item => item && typeof item === "object").map(normaliseCountdown).filter(item => item.date)
    }));
  if (!list.length) throw new Error("No branches in backup");
  return { branches: list };
}

async function importBranches(importedBranches) {
  dataVersion++;
  const summary = { added: 0, merged: 0, ideas: 0, habits: 0, countdowns: 0, storageFailed: false };
  const touched = [];
  const writeList = (key, list) => {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch (error) {
      console.error(error);
      summary.storageFailed = true;
    }
  };

  for (const incoming of importedBranches) {
    const existing = incoming.id ? branches.find(branch => branch.id === incoming.id) : null;
    if (existing) {
      // Do not mix another account's local branch with imported data
      if (existing.owner && CLOUD.user && existing.owner !== CLOUD.user.id) continue;
      if (!existing.owner && CLOUD.user) existing.owner = CLOUD.user.id;
      summary.merged++;

      const branchIdeas = existing.id === activeBranchId ? ideas : loadIdeas(existing.id);
      const ideaIds = new Set(branchIdeas.map(idea => idea.id));
      const newIdeas = incoming.ideas.filter(idea => !ideaIds.has(idea.id));
      branchIdeas.push(...newIdeas);
      summary.ideas += newIdeas.length;

      const branchHabits = existing.id === activeBranchId ? habits : loadHabits(existing.id);
      const habitIds = new Set(branchHabits.map(habit => habit.id));
      const newHabits = incoming.habits.filter(habit => !habitIds.has(habit.id));
      branchHabits.push(...newHabits);
      summary.habits += newHabits.length;

      const branchCountdowns = existing.id === activeBranchId ? countdowns : loadCountdowns(existing.id);
      const countdownIds = new Set(branchCountdowns.map(item => item.id));
      const newCountdowns = incoming.countdowns.filter(item => !countdownIds.has(item.id));
      branchCountdowns.push(...newCountdowns);
      summary.countdowns += newCountdowns.length;

      if (existing.id === activeBranchId) {
        ideas = branchIdeas;
        habits = branchHabits;
        countdowns = branchCountdowns;
      } else {
        writeList(ideasKey(existing.id), branchIdeas);
        writeList(habitsKey(existing.id), branchHabits);
        writeList(countdownsKey(existing.id), branchCountdowns);
      }
      touched.push(existing);
    } else {
      const branch = {
        id: incoming.id || makeBranchId(),
        name: incoming.name,
        description: incoming.description,
        owner: CLOUD.user ? CLOUD.user.id : "",
        cloud: false
      };
      branches.push(branch);
      writeList(ideasKey(branch.id), incoming.ideas);
      writeList(habitsKey(branch.id), incoming.habits);
      writeList(countdownsKey(branch.id), incoming.countdowns);
      summary.added++;
      summary.ideas += incoming.ideas.length;
      summary.habits += incoming.habits.length;
      summary.countdowns += incoming.countdowns.length;
      touched.push(branch);
    }
  }

  saveBranchesList(branches);
  saveIdeasLocal();
  saveHabitsLocal();
  saveCountdownsLocal();

  if (CLOUD.user) {
    let importError = null;
    let uploadFailed = false;
    for (const branch of touched) {
      if (branch.owner !== CLOUD.user.id) continue;
      const [list, habitList, countdownList] = listsForBranch(branch.id);
      try {
        await pushBranchData(branch, list, habitList, countdownList);
        branch.cloud = true;
        saveBranchesList(branches);
        pendingSync.delete(branch.id);
        savePendingSync();
        markSynced();
      } catch (error) {
        importError = error;
        uploadFailed = true;
        pendingSync.add(branch.id);
        savePendingSync();
      }
    }
    if (uploadFailed) reportSaveFailure(importError || new Error("Save failed"));
    else if (!pendingSync.size) clearSyncError();
  }
  render();
  renderBranchPanel();
  renderInfo();
  return summary;
}

async function importBackup() {
  const file = $("import-file").files[0];
  if (!file) return;
  try {
    const backup = parseBackup(await file.text());
    if (backup.legacyIdeas) {
      const existing = new Set(ideas.map(idea => idea.id));
      const added = backup.legacyIdeas.filter(idea => !existing.has(idea.id));
      ideas.push(...added);
      update();
      alert(`Ideas imported: ${added.length}. Already here: ${backup.legacyIdeas.length - added.length}.`);
    } else {
      const summary = await importBranches(backup.branches);
      let text = `Backup imported: ${summary.added} new branches, ${summary.merged} updated branches, ${summary.ideas} new videos, ${summary.habits} habits and ${summary.countdowns} countdowns.`;
      if (summary.storageFailed) text += " Some data could not be saved in this browser.";
      alert(text);
    }
  } catch (error) {
    console.error(error);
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
  if (event.key === BRANCH_KEY) {
    branches = loadBranches();
    if (!branches.some(branch => branch.id === activeBranchId)) activeBranchId = branches[0].id;
    ideas = loadIdeas(activeBranchId);
    habits = loadHabits(activeBranchId);
    countdowns = loadCountdowns(activeBranchId);
    render();
    renderBranchPanel();
    renderInfo();
  } else if (event.key === ideasKey(activeBranchId)) {
    ideas = loadIdeas(activeBranchId);
    render();
  } else if (event.key === habitsKey(activeBranchId)) {
    habits = loadHabits(activeBranchId);
    renderHabits();
    renderInsights();
  } else if (event.key === countdownsKey(activeBranchId)) {
    countdowns = loadCountdowns(activeBranchId);
    renderCountdowns();
  }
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

$("sidebar-toggle").addEventListener("click", () => setSidebar($("sidebar").hidden));
$("sidebar-close").addEventListener("click", () => setSidebar(false));
$("sidebar-scrim").addEventListener("click", () => setSidebar(false));
document.querySelectorAll("[data-side]").forEach(button =>
  button.addEventListener("click", () => showSideTab(button.dataset.side)));
$("auth-form").addEventListener("submit", submitAuth);
$("recover-form").addEventListener("submit", submitRecovery);
$("auth-switch").addEventListener("click", () => setAuthMode(authMode === "signin" ? "signup" : "signin"));
$("auth-forgot").addEventListener("click", () => setAuthMode("reset"));
$("sign-out").addEventListener("click", signOut);
$("sync-now").addEventListener("click", () => {
  if (!CLOUD.user || cloudPushing || cloudRefreshing) return;
  refreshCloud({ manual: true }).catch(error => console.error(error));
});
// Save pending changes when the page is hidden, and refresh when it is shown again
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") flushCloud();
  else autoRefreshCloud();
});
window.addEventListener("focus", autoRefreshCloud);
window.addEventListener("offline", () => {
  if (!CLOUD.user) return;
  setSyncError(new Error("Offline"), "offline");
  renderAccountPanel();
  renderInfo();
});
window.addEventListener("online", () => {
  if (!CLOUD.user) return;
  if (syncErrorKind === "offline") clearSyncError();
  cloudRetryDelay = 0;
  renderAccountPanel();
  renderInfo();
  if (pendingSync.size) flushCloud().then(ok => { if (ok) autoRefreshCloud(); });
  else autoRefreshCloud();
});
$("branch-form").addEventListener("submit", async event => {
  event.preventDefault();
  const name = $("branch-name").value.trim();
  if (!name) return;
  const description = $("branch-description").value.trim();
  $("branch-form").reset();
  await createBranch(name, description);
});

$("habit-form").addEventListener("submit", event => {
  event.preventDefault();
  addHabit($("habit-name").value);
  $("habit-name").value = "";
});
document.querySelectorAll("[data-habit]").forEach(button =>
  button.addEventListener("click", () => addHabit(button.dataset.habit)));
$("countdown-form").addEventListener("submit", event => {
  event.preventDefault();
  addCountdown($("countdown-title").value, $("countdown-date").value);
  $("countdown-form").reset();
});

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
  timer = freshTimer(Number(button.dataset.minutes), timer.ideaId, button.dataset.kind);
  saveTimer();
  renderTimer();
}));
$("custom-focus").addEventListener("click", () => {
  const minutes = Number($("custom-minutes").value);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
    toast("Enter a focus length from 1 to 180 minutes");
    $("custom-minutes").focus();
    return;
  }
  timer = freshTimer(minutes, timer.ideaId, "focus");
  saveTimer();
  renderTimer();
  toast(`Focus timer set to ${minutes} minutes`);
});
$("custom-minutes").addEventListener("keydown", event => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  $("custom-focus").click();
});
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
  if (event.key === "Escape" && !$("sidebar").hidden) {
    setSidebar(false);
    return;
  }
  const key = event.key.toLowerCase();
  const search = (event.ctrlKey || event.metaKey) && key === "k";
  if (!search) {
    if (event.target.closest("input, textarea, select")) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
  }

  const tabs = { 1: "videos", 2: "calendar", 3: "focus", 4: "habits", 5: "insights" };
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
showSideTab(sideTab);
render();
renderAccountPanel();
renderBranchPanel();
renderInfo();
tick();
setInterval(tick, 500);
setInterval(() => {
  renderSyncStatus();
  if (!$("sidebar").hidden) renderInfo();
  autoRefreshCloud();
}, 15000);
initCloud();
