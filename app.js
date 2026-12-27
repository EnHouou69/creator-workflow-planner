alert("JavaScript is running!");
// ======================================
// CREATOR WORKFLOW PLANNER
// First functional version
// ======================================


// 1. Find the HTML elements we need

const ideaForm = document.getElementById("idea-form");
const ideaTitle = document.getElementById("idea-title");
const ideaStatus = document.getElementById("idea-status");
const publishDate = document.getElementById("publish-date");
const ideaNotes = document.getElementById("idea-notes");

const ideasList = document.getElementById("ideas-list");
const ideaSearch = document.getElementById("idea-search");
const statusFilter = document.getElementById("status-filter");

const totalCount = document.getElementById("total-count");
const productionCount = document.getElementById("production-count");
const publishedCount = document.getElementById("published-count");


// 2. Load previously saved ideas

let ideas = [];

try {
  ideas = JSON.parse(localStorage.getItem("creatorIdeas")) || [];
} catch (error) {
  console.error("Could not load saved ideas:", error);
}


// 3. Save ideas in browser storage

function saveIdeas() {
  localStorage.setItem("creatorIdeas", JSON.stringify(ideas));
}


// 4. Update dashboard numbers

function updateCounts() {
  totalCount.textContent = ideas.length;

  const inProduction = ideas.filter(idea =>
    ["Planning", "Scripting", "Editing", "Ready to publish"]
      .includes(idea.status)
  );

  const published = ideas.filter(idea =>
    idea.status === "Published"
  );

  productionCount.textContent = inProduction.length;
  publishedCount.textContent = published.length;
}


// 5. Display ideas on the dashboard

function displayIdeas() {
  ideasList.replaceChildren();

  const searchText = ideaSearch.value.toLowerCase();
  const selectedStatus = statusFilter.value;

  const filteredIdeas = ideas.filter(idea => {
    const matchesSearch =
      idea.title.toLowerCase().includes(searchText) ||
      idea.notes.toLowerCase().includes(searchText);

    const matchesStatus =
      selectedStatus === "All" ||
      idea.status === selectedStatus;

    return matchesSearch && matchesStatus;
  });

  if (filteredIdeas.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "empty-state";

    const heading = document.createElement("h3");
    heading.textContent = ideas.length === 0
      ? "Your next video starts here."
      : "No matching ideas found.";

    const message = document.createElement("p");
    message.textContent = ideas.length === 0
      ? "Add your first idea using the form."
      : "Try another search or filter.";

    emptyState.append(heading, message);
    ideasList.appendChild(emptyState);

    updateCounts();
    return;
  }

  filteredIdeas.forEach(idea => {
    // Create an individual idea card

    const card = document.createElement("article");
    card.className = "idea-card";

    const title = document.createElement("h3");
    title.textContent = idea.title;

    const status = document.createElement("p");
    status.textContent = "Status: " + idea.status;

    const notes = document.createElement("p");
    notes.textContent = idea.notes || "No notes added.";

    const date = document.createElement("p");
    date.textContent = idea.publishDate
      ? "Target date: " + idea.publishDate
      : "No publishing date set.";

    // Allow the user to change the production status

    const statusSelect = document.createElement("select");

    [
      "Idea",
      "Planning",
      "Scripting",
      "Editing",
      "Ready to publish",
      "Published"
    ].forEach(optionText => {
      const option = document.createElement("option");
      option.value = optionText;
      option.textContent = optionText;
      statusSelect.appendChild(option);
    });

    statusSelect.value = idea.status;

    statusSelect.addEventListener("change", () => {
      idea.status = statusSelect.value;
      saveIdeas();
      displayIdeas();
    });

    // Delete button

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Delete idea";

    deleteButton.addEventListener("click", () => {
      ideas = ideas.filter(item => item.id !== idea.id);
      saveIdeas();
      displayIdeas();
    });

    card.append(
      title,
      status,
      notes,
      date,
      statusSelect,
      deleteButton
    );

    ideasList.appendChild(card);
  });

  updateCounts();
}


// 6. Add a new idea when the form is submitted

ideaForm.addEventListener("submit", function(event) {

  // Prevent the page from refreshing

  event.preventDefault();

  // Create a new idea object

  const newIdea = {
    id: Date.now(),
    title: ideaTitle.value.trim(),
    status: ideaStatus.value,
    publishDate: publishDate.value,
    notes: ideaNotes.value.trim()
  };

  // Don't allow an empty title

  if (!newIdea.title) {
    return;
  }

  // Add the idea to our array

  ideas.push(newIdea);

  // Save and refresh the dashboard

  saveIdeas();
  displayIdeas();

  // Clear the form

  ideaForm.reset();
});


// 7. Search ideas

ideaSearch.addEventListener("input", displayIdeas);


// 8. Filter ideas by status

statusFilter.addEventListener("change", displayIdeas);


// 9. Display saved ideas when the page opens

displayIdeas();
