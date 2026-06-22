// ========================================
// API URL
// ========================================

const API_URL = "https://script.google.com/macros/s/AKfycbwMdwZqL8k-EaFaDadQywJTanu4rELrfatm9IdpzFm3CPvm1Dp9fMhaVje2E-wlPPsjXQ/exec";
// ========================================
// VARIABLES
// ========================================

let tasks = [];

let editId = null;

let deleteId = null;

// ========================================
// ELEMENTS
// ========================================

const taskList = document.getElementById("taskList");

const taskForm = document.getElementById("task-form");

const countTotal = document.getElementById("count-total");

const countCompleted = document.getElementById("count-completed");

const countPending = document.getElementById("count-pending");

const dailyProgress = document.getElementById("daily-progress");

const consistencyProgress = document.getElementById("consistency-progress");

const deleteModal = document.getElementById("delete-modal");



// ========================================
// FETCH TASKS
// ========================================

// GET request: load all tasks from Google Apps Script backend.
// The backend returns JSON data from Google Sheets.
async function fetchTasks() {
  try {
    const response = await fetch(`${API_URL}?action=read`);
    if (!response.ok) {
      throw new Error(`Network response was not ok: ${response.status}`);
    }
    const data = await response.json();

    if (!data) {
      throw new Error("No response from API");
    }

    if (data.success === false) {
      throw new Error(data.message || "API returned failure");
    }

    // Accept both { success, tasks } and direct array responses.
    const list = Array.isArray(data.tasks)
      ? data.tasks
      : Array.isArray(data)
      ? data
      : [];

    tasks = list.map(normalizeTask);

    renderTasks();
    updateDashboard();
    drawPieChart();
  } catch (error) {
    console.error("Fetch Error:", error);
    showToast("Error loading goals from server.");
  }
}

function normalizeTask(item) {
  const reflection = item.reflection ? item.reflection.toString().trim() : "";
  const status = reflection ? "Completed" : "Pending";

  return {
    id: item.id || item.rowId || Date.now().toString(),
    name: item.name || "",
    phase: Number(item.phase) || 0,
    task: item.task || item.title || "",
    reflection,
    date: item.date || "",
    status,
  };
}


// ========================================
// RENDER TASKS
// ========================================

function renderTasks() {

  taskList.innerHTML = tasks.map(task => `

    <div class="task-card glass-card">

      <h3>${task.task}</h3>

      <p><strong>Name:</strong> ${task.name}</p>

      <p><strong>Phase:</strong> Phase ${task.phase}</p>

      <p><strong>Date:</strong> ${task.date}</p>

      <p><strong>Status:</strong> ${task.status}</p>

      <p>${task.reflection}</p>

      <div class="task-actions">

        <button 
          class="btn btn-secondary"
          onclick="editTask('${task.id}')"
        >
          Edit
        </button>

        <button 
          class="btn btn-danger"
          onclick="openDeleteModal('${task.id}')"
        >
          Delete
        </button>

      </div>

    </div>

  `).join("");

}



// ========================================
// SAVE TASK
// ========================================

// POST request: send new or updated goal to the Apps Script backend.
async function saveTask(event) {
  event.preventDefault();

  const name = document.getElementById("task-name").value.trim();
  const phase = Number(document.getElementById("task-phase").value) || 0;
  const taskTitle = document.getElementById("task-title").value.trim();
  const reflection = document.getElementById("task-reflection").value.trim();
  const date = document.getElementById("task-date").value;

  if (!name || !taskTitle || !date) {
    showToast("Please fill name, task title, and date.");
    return;
  }

  const status = reflection ? "Completed" : "Pending";

  const taskData = {
    action: editId ? "update" : "create",
    id: editId || null,
    name,
    phase,
    task: taskTitle,
    reflection,
    date,
    status,
  };

  try {
    console.debug("Saving task, payload:", taskData);
    const params = new URLSearchParams();
    Object.entries(taskData).forEach(([k, v]) => {
      params.append(k, v == null ? "" : String(v));
    });

    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      },
      body: params.toString(),
    });

    const text = await response.text();
    let result;
    try {
      result = JSON.parse(text);
    } catch (err) {
      console.warn("Response is not JSON:", text);
      result = { success: response.ok };
    }

    if (!result || (result.success === false && result.message)) {
      throw new Error(result.message || "Save failed");
    }

    taskForm.reset();
    editId = null;
    await fetchTasks();
    showToast("Goal saved successfully.");
  } catch (error) {
    console.error("Save Error:", error);
    showToast("Unable to save goal. Try again.");
  }
}


// ========================================
// EDIT TASK
// ========================================

function editTask(id) {

  const task = tasks.find(t => t.id == id);

  if (!task) return;



  editId = id;



  document.getElementById("task-name").value = task.name;

  document.getElementById("task-phase").value = task.phase;

  document.getElementById("task-title").value = task.task;

  document.getElementById("task-reflection").value = task.reflection;

  document.getElementById("task-date").value = task.date;

  document.getElementById("task-status").value = task.status;



  document
    .getElementById("task-form-card")
    .classList.remove("hidden");

}



// ========================================
// DELETE TASK
// ========================================

function openDeleteModal(id) {

  deleteId = id;

  deleteModal.classList.remove("hidden");

}



async function deleteTask() {
  if (!deleteId) {
    showToast("No task selected to delete.");
    return;
  }

  try {
    console.debug("Deleting task id:", deleteId);
    const params = new URLSearchParams();
    params.append("action", "delete");
    params.append("id", String(deleteId));

    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      },
      body: params.toString(),
    });

    const text = await response.text();
    let result;
    try {
      result = JSON.parse(text);
    } catch (err) {
      console.warn("Response is not JSON:", text);
      result = { success: response.ok };
    }

    if (!result || (result.success === false && result.message)) {
      throw new Error(result.message || "Delete failed");
    }

    deleteId = null;
    await fetchTasks();
    deleteModal.classList.add("hidden");
    showToast("Goal deleted successfully.");
  } catch (error) {
    console.error("Delete Error:", error);
    showToast("Unable to delete goal. Try again.");
  }
}


// ========================================
// DASHBOARD
// ========================================

function updateDashboard() {

  const total = tasks.length;

  const completed = tasks.filter(
    task => task.status === "Completed"
  ).length;

  const pending = total - completed;

  const progress = Math.round(
    (completed / (total || 1)) * 100
  );



  countTotal.textContent = total;

  countCompleted.textContent = completed;

  countPending.textContent = pending;

  dailyProgress.textContent = progress;

  consistencyProgress.textContent = progress;

}



// ========================================
// PIE CHART
// ========================================

function drawPieChart() {
  const canvas = document.getElementById("pie-chart");
  const ctx = canvas.getContext("2d");

  const completed = tasks.filter(
    task => task.status === "Completed"
  ).length;
  const pending = tasks.length - completed;
  const total = completed + pending;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (total === 0) {
    ctx.beginPath();
    ctx.arc(110, 110, 80, 0, 2 * Math.PI);
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.fill();
    return;
  }

  const completedAngle =
    (completed / total) * 2 * Math.PI;

  ctx.beginPath();
  ctx.moveTo(110, 110);
  ctx.fillStyle = "#22C55E";
  ctx.arc(
    110,
    110,
    80,
    0,
    completedAngle
  );
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(110, 110);
  ctx.fillStyle = "#EF4444";
  ctx.arc(
    110,
    110,
    80,
    completedAngle,
    2 * Math.PI
  );
  ctx.fill();
}



// Open task form directly (login removed)
document.getElementById("open-login").addEventListener("click", () => {
  document.getElementById("task-form-card").classList.remove("hidden");
});

document.getElementById("open-login-2").addEventListener("click", () => {
  document.getElementById("task-form-card").classList.remove("hidden");
});

document.getElementById("hero-create").addEventListener("click", () => {
  document.getElementById("task-form-card").classList.remove("hidden");
});



// ========================================
// CLOSE MODALS
// ========================================

function closeLoginModal() {

}



document
  .getElementById("close-login")
  .addEventListener("click", closeLoginModal);



document
  .getElementById("close-delete")
  .addEventListener("click", () => {

    deleteModal.classList.add("hidden");

});



// ========================================
// DELETE FORM
// ========================================

document
  .getElementById("delete-form")
  .addEventListener("submit", function(event) {

    event.preventDefault();

    deleteTask();

});



// ========================================
// TASK FORM
// ========================================

taskForm.addEventListener("submit", saveTask);



// ========================================
// TOAST
// ========================================

function showToast(message) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerText = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3000);
}

window.editTask = editTask;
window.openDeleteModal = openDeleteModal;

// ========================================
// INITIAL LOAD
// ========================================

fetchTasks();