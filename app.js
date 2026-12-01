(() => {
  const STORAGE_KEY = "todo-app-tasks-v1";

  const form = document.getElementById("todo-form");
  const input = document.getElementById("todo-input");
  const list = document.getElementById("todo-list");
  const emptyState = document.getElementById("empty-state");
  const emptyMessage = document.getElementById("empty-message");
  const taskCount = document.getElementById("task-count");
  const footer = document.getElementById("todo-footer");
  const clearCompletedBtn = document.getElementById("clear-completed-btn");
  const filterButtons = document.querySelectorAll(".filter-btn");

  let tasks = loadTasks();
  let currentFilter = "all";

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          typeof item.text === "string" &&
          typeof item.completed === "boolean"
      );
    } catch {
      return [];
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }

  function createId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function addTask(text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    tasks.unshift({
      id: createId(),
      text: trimmed,
      completed: false,
    });
    saveTasks();
    render();
  }

  function toggleTask(id) {
    tasks = tasks.map((task) =>
      task.id === id ? { ...task, completed: !task.completed } : task
    );
    saveTasks();
    render();
  }

  function deleteTask(id) {
    tasks = tasks.filter((task) => task.id !== id);
    saveTasks();
    render();
  }

  function clearCompleted() {
    tasks = tasks.filter((task) => !task.completed);
    saveTasks();
    render();
  }

  function setFilter(filter) {
    currentFilter = filter;
    filterButtons.forEach((btn) => {
      const isActive = btn.dataset.filter === filter;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });
    render();
  }

  function getFilteredTasks() {
    if (currentFilter === "active") {
      return tasks.filter((task) => !task.completed);
    }
    if (currentFilter === "completed") {
      return tasks.filter((task) => task.completed);
    }
    return tasks;
  }

  function getEmptyMessage() {
    if (currentFilter === "active") return "未完了のタスクはありません。";
    if (currentFilter === "completed") return "完了済みのタスクはありません。";
    return "タスクがありません。上の入力欄から追加してください。";
  }

  function render() {
    const filtered = getFilteredTasks();
    const activeCount = tasks.filter((task) => !task.completed).length;
    const completedCount = tasks.length - activeCount;

    taskCount.textContent = `未完了 ${activeCount} 件 / 全 ${tasks.length} 件`;

    list.innerHTML = "";
    filtered.forEach((task) => {
      const li = document.createElement("li");
      li.className = `todo-item${task.completed ? " is-completed" : ""}`;

      const checkboxId = `todo-${task.id}`;
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.id = checkboxId;
      checkbox.className = "todo-checkbox";
      checkbox.checked = task.completed;
      checkbox.setAttribute("aria-label", `${task.text} を${task.completed ? "未完了" : "完了"}にする`);
      checkbox.addEventListener("change", () => toggleTask(task.id));

      const label = document.createElement("label");
      label.htmlFor = checkboxId;
      label.className = "todo-label";
      label.textContent = task.text;

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "delete-btn";
      deleteBtn.textContent = "削除";
      deleteBtn.setAttribute("aria-label", `${task.text} を削除`);
      deleteBtn.addEventListener("click", () => deleteTask(task.id));

      li.append(checkbox, label, deleteBtn);
      list.appendChild(li);
    });

    if (filtered.length === 0) {
      emptyMessage.textContent = getEmptyMessage();
      emptyState.hidden = false;
    } else {
      emptyState.hidden = true;
    }

    footer.hidden = completedCount === 0;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    addTask(input.value);
    input.value = "";
    input.focus();
  });

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setFilter(btn.dataset.filter);
    });
  });

  clearCompletedBtn.addEventListener("click", clearCompleted);

  render();
})();
