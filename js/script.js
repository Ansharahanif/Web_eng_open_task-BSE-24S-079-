/* =====================================================
   SMIU Student Task Planner
   Lab 08: JavaScript | Lab 09: jQuery | Lab 10: Open Task
   ===================================================== */

/* ===== Task data and shared planner state ===== */
const storageKey = "smiuStudentPlannerTasks";
const priorityOrder = { High: 3, Medium: 2, Low: 1 };
let tasks = [];
let nextId = 1;
let currentFilter = "all";
let currentSort = "newest";

/* ===== JavaScript functions used by the planner ===== */

// Add a task to the array and return the new task object.
function addTask(title, priority, dueDate) {
  const task = {
    id: nextId,
    title: title,
    priority: priority,
    dueDate: dueDate,
    done: false
  };
  nextId += 1;
  tasks.push(task);
  return task;
}

// Return the number of tasks that are still pending.
function countPending(taskList) {
  return taskList.filter(function (task) {
    return !task.done;
  }).length;
}

// Return the number of completed tasks.
function countCompleted(taskList) {
  return taskList.filter(function (task) {
    return task.done;
  }).length;
}

// Return the completion percentage for the progress bar and stats.
function calcProgress(taskList) {
  if (taskList.length === 0) {
    return 0;
  }
  return Math.round((countCompleted(taskList) / taskList.length) * 100);
}

// Return validation messages for the registration form.
function validateForm(name, email, password) {
  const errors = [];
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (name.trim() === "") {
    errors.push("Full name cannot be empty.");
  }
  if (email.trim() === "") {
    errors.push("Email cannot be empty.");
  } else if (!emailPattern.test(email)) {
    errors.push("Please enter a valid email address.");
  }
  if (password === "") {
    errors.push("Password cannot be empty.");
  } else if (password.length < 6) {
    errors.push("Password must be at least 6 characters.");
  }
  return errors;
}

/* ===== jQuery page setup and shared interface helpers ===== */
$(document).ready(function () {
  const taskToast = new bootstrap.Toast(document.getElementById("taskToast"), {
    delay: 3200
  });
  const successModal = bootstrap.Modal.getOrCreateInstance(document.getElementById("successModal"));
  const deleteModal = bootstrap.Modal.getOrCreateInstance(document.getElementById("deleteModal"));
  let pendingDeleteId = null;

  // Show short feedback without using browser alert dialogs.
  function showToast(message, type) {
    let title = "Planner";
    if (type === "success") {
      title = "All set";
    } else if (type === "danger") {
      title = "Something went wrong";
    } else if (type === "warning") {
      title = "Please note";
    }

    $("#toastHeader")
      .removeClass("text-bg-success text-bg-danger text-bg-info text-bg-warning")
      .addClass("text-bg-" + type);
    $("#toastTitle").text(title);
    $("#toastMessage").text(message);
    taskToast.show();
  }

  // Read saved tasks and report invalid or unavailable browser storage.
  function loadTasks() {
    try {
      const savedTasks = localStorage.getItem(storageKey);
      if (savedTasks === null) {
        return [];
      }

      const parsedTasks = JSON.parse(savedTasks);
      if (!Array.isArray(parsedTasks)) {
        throw new Error("Saved task data is not a list.");
      }

      const validTasks = parsedTasks.every(function (task) {
        return task !== null &&
          typeof task.id === "number" &&
          typeof task.title === "string" &&
          (task.priority === "High" || task.priority === "Medium" || task.priority === "Low") &&
          typeof task.done === "boolean" &&
          (typeof task.dueDate === "undefined" || typeof task.dueDate === "string");
      });
      if (!validTasks) {
        throw new Error("Saved task data contains an invalid task.");
      }
      return parsedTasks;
    } catch (error) {
      showToast("Saved tasks could not be loaded. The planner will start with an empty list.", "warning");
      return [];
    }
  }

  // Save the current task array and tell the user if the browser blocks storage.
  function saveTasks() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(tasks));
      return true;
    } catch (error) {
      showToast("Tasks could not be saved in this browser.", "danger");
      return false;
    }
  }

  // Render the visible tasks after changes to search, filter, sort or task state.
  function renderTasks() {
    const keyword = $("#searchBox").val().toLowerCase();
    const visibleTasks = tasks.filter(function (task) {
      if (currentFilter === "pending" && task.done) {
        return false;
      }
      if (currentFilter === "done" && !task.done) {
        return false;
      }
      return task.title.toLowerCase().indexOf(keyword) !== -1;
    });

    if (currentSort === "priority") {
      visibleTasks.sort(function (firstTask, secondTask) {
        return priorityOrder[secondTask.priority] - priorityOrder[firstTask.priority] ||
          secondTask.id - firstTask.id;
      });
    } else {
      visibleTasks.sort(function (firstTask, secondTask) {
        return secondTask.id - firstTask.id;
      });
    }

    const $taskList = $("#taskList").empty();
    if (visibleTasks.length === 0) {
      const emptyMessage = tasks.length === 0
        ? "No tasks yet, add your first task!"
        : "No tasks match your search or filter.";
      const $emptyState = $("<li>")
        .addClass("list-group-item empty-state")
        .text(emptyMessage)
        .hide();
      $taskList.append($emptyState);
      $emptyState.fadeIn(200);
      updateStats();
      return;
    }

    visibleTasks.forEach(function (task) {
      const $item = $("<li>")
        .addClass("list-group-item task-item priority-" + task.priority.toLowerCase())
        .toggleClass("done", task.done)
        .attr("data-id", task.id);

      const $details = $("<div>").addClass("task-details");
      const $title = $("<button>")
        .attr("type", "button")
        .attr("aria-label", task.done ? "Mark " + task.title + " as pending" : "Mark " + task.title + " as completed")
        .addClass("btn btn-link p-0 task-title")
        .text(task.title);
      const $priority = $("<span>")
        .addClass("badge rounded-pill priority-badge priority-" + task.priority.toLowerCase())
        .text(task.priority);
      $details.append($title, $priority);

      if (task.dueDate) {
        const $dueDate = $("<span>")
          .addClass("task-due-date")
          .text("Due: " + task.dueDate);
        $details.append($dueDate);
      }

      const $actions = $("<div>").addClass("task-actions");
      const $deleteButton = $("<button>")
        .attr("type", "button")
        .attr("aria-label", "Delete " + task.title)
        .addClass("btn btn-sm btn-outline-danger delete-btn")
        .text("Delete");
      $actions.append($deleteButton);

      $item.append($details, $actions).hide();
      $taskList.append($item);
      $item.fadeIn(200);
    });
    updateStats();
  }

  // Update the counters and progress bar using the full task array.
  function updateStats() {
    const completed = countCompleted(tasks);
    const completion = calcProgress(tasks);

    $("#totalCount").text(tasks.length);
    $("#pendingCount").text(countPending(tasks));
    $("#completedCount").text(completed);
    $("#completionCount").text(completion + "%");
    $(".planner-progress")
      .attr("aria-valuenow", completion)
      .attr("aria-valuetext", completion + "% complete");
    $("#progressBar")
      .stop(true)
      .attr("aria-valuenow", completion)
      .text(completion + "%")
      .animate({ width: completion + "%" }, 350);
  }

  /* ===== Load saved data and set up initial page details ===== */
  tasks = loadTasks();
  nextId = tasks.reduce(function (largestId, task) {
    return Math.max(largestId, task.id);
  }, 0) + 1;
  $("input[type='email']").attr("inputmode", "email");
  $("h1").hide().fadeIn(800);
  renderTasks();

  /* ===== Registration submit: validate and unlock the planner ===== */
  $("#registerForm").on("submit", function (event) {
    event.preventDefault();
    const name = $("#fullName").val();
    const email = $("#email").val();
    const password = $("#password").val();
    const errors = validateForm(name, email, password);
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const $nameInput = $("#fullName");
    const $emailInput = $("#email");
    const $passwordInput = $("#password");

    $("#registerForm .form-control")
      .removeClass("input-error")
      .attr("aria-invalid", "false");
    if (errors.length > 0) {
      const $errorBox = $("#formErrors").empty();
      errors.forEach(function (message) {
        $errorBox.append($("<div>").text("• " + message));
      });
      $errorBox.fadeIn(180);

      if (name.trim() === "") {
        $nameInput.addClass("input-error").attr("aria-invalid", "true");
      }
      if (email.trim() === "" || !emailPattern.test(email)) {
        $emailInput.addClass("input-error").attr("aria-invalid", "true");
      }
      if (password === "" || password.length < 6) {
        $passwordInput.addClass("input-error").attr("aria-invalid", "true");
      }
      return;
    }

    $("#formErrors").fadeOut(180);
    $("#userName").text(name.trim());
    $("#registrationHint").fadeOut(180);
    $("#registeredBadge").fadeIn(180);
    $("#taskInput, #priority, #dueDate, #addBtn").prop("disabled", false);
    $("#helpLink").attr({ href: "https://getbootstrap.com", target: "_blank" });
    this.reset();
    $("#passwordToggle").text("Show").attr("aria-label", "Show password").attr("aria-pressed", "false");
    $("#password").attr("type", "password");
    successModal.show();
  });

  /* ===== Show or hide the registration password ===== */
  $("#passwordToggle").on("click", function () {
    const isPasswordHidden = $("#password").attr("type") === "password";
    $("#password").attr("type", isPasswordHidden ? "text" : "password");
    $(this)
      .text(isPasswordHidden ? "Hide" : "Show")
      .attr("aria-label", isPasswordHidden ? "Hide password" : "Show password")
      .attr("aria-pressed", isPasswordHidden ? "true" : "false");
  });

  /* ===== Add task submit: create, save and show feedback ===== */
  $("#taskForm").on("submit", function (event) {
    event.preventDefault();
    if ($("#taskInput").prop("disabled")) {
      showToast("Register first to unlock the planner.", "warning");
      return;
    }

    const title = $("#taskInput").val().trim();
    if (title === "") {
      $("#taskInput")
        .addClass("input-error")
        .attr("aria-invalid", "true")
        .attr("placeholder", "Please enter a task name.");
      return;
    }

    $("#taskInput")
      .removeClass("input-error")
      .attr("aria-invalid", "false")
      .attr("placeholder", "What needs to be done?");
    addTask(title, $("#priority").val(), $("#dueDate").val());
    $("#taskInput, #dueDate").val("");
    renderTasks();
    if (saveTasks()) {
      showToast("Task added to your planner.", "success");
    }
  });

  /* ===== Mark a task complete or pending ===== */
  $("#taskList").on("click", ".task-title", function () {
    const taskId = Number($(this).closest(".task-item").attr("data-id"));
    const task = tasks.find(function (item) {
      return item.id === taskId;
    });
    if (task) {
      task.done = !task.done;
      renderTasks();
      saveTasks();
    }
  });

  /* ===== Open a confirmation modal before deleting a task ===== */
  $("#taskList").on("click", ".delete-btn", function () {
    const $taskItem = $(this).closest(".task-item");
    pendingDeleteId = Number($taskItem.attr("data-id"));
    $("#deleteTaskName").text($taskItem.find(".task-title").text());
    deleteModal.show();
  });

  // Remove a task from the array after its list item has faded out.
  function finishDeletingTask(taskId) {
    const originalCount = tasks.length;
    tasks = tasks.filter(function (task) {
      return task.id !== taskId;
    });
    if (tasks.length === originalCount) {
      return;
    }
    renderTasks();
    if (saveTasks()) {
      showToast("Task deleted from your planner.", "success");
    }
  }

  $("#confirmDeleteBtn").on("click", function () {
    if (pendingDeleteId === null) {
      return;
    }

    const taskId = pendingDeleteId;
    pendingDeleteId = null;
    deleteModal.hide();
    const $taskItem = $("#taskList").children(".task-item").filter(function () {
      return Number($(this).attr("data-id")) === taskId;
    });

    if ($taskItem.length === 0) {
      finishDeletingTask(taskId);
      return;
    }
    $taskItem.fadeOut(250, function () {
      $(this).remove();
      finishDeletingTask(taskId);
    });
  });

  /* ===== Clear all completed tasks with a fade-out effect ===== */
  $("#clearCompletedBtn").on("click", function () {
    const completedCount = countCompleted(tasks);
    if (completedCount === 0) {
      showToast("There are no completed tasks to clear.", "info");
      return;
    }

    const $completedItems = $("#taskList").children(".task-item.done");
    $(this).prop("disabled", true);
    $completedItems.fadeOut(250).promise().done(function () {
      tasks = tasks.filter(function (task) {
        return !task.done;
      });
      renderTasks();
      $("#clearCompletedBtn").prop("disabled", false);
      if (saveTasks()) {
        showToast("Completed tasks cleared.", "success");
      }
    });
  });

  /* ===== Existing live search, filters and sorting controls ===== */
  $("#searchBox").on("input", renderTasks);

  $(".filter-btn").on("click", function () {
    currentFilter = $(this).attr("data-filter");
    $(".filter-btn")
      .removeClass("active")
      .attr("aria-pressed", "false");
    $(this).addClass("active").attr("aria-pressed", "true");
    renderTasks();
  });

  $("#sortSelect").on("change", function () {
    currentSort = $(this).val();
    renderTasks();
  });

  /* ===== Existing task hover highlight ===== */
  $("#taskList").on("mouseover", ".task-item", function () {
    $(this).addClass("hovered");
  }).on("mouseout", ".task-item", function () {
    $(this).removeClass("hovered");
  });

  /* ===== Existing tips panel and dark mode controls ===== */
  $("#tipsToggle").on("click", function (event) {
    event.preventDefault();
    $("#tipsPanel").slideToggle();
  });

  $("#darkToggle").on("click", function () {
    const isDark = $("html").attr("data-bs-theme") === "dark";
    $("html").attr("data-bs-theme", isDark ? "light" : "dark");
    $(this).text(isDark ? "🌙 Dark Mode" : "☀️ Light Mode");
  });
});
