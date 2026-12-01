(() => {
  const STORAGE_KEY = "todo-app-tasks-v1";
  const PRIORITY_LABELS = {
    high: "高",
    medium: "中",
    low: "低",
  };
  const VALID_PRIORITIES = new Set(Object.keys(PRIORITY_LABELS));
  const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

  const form = document.getElementById("todo-form");
  const input = document.getElementById("todo-input");
  const dueDateInput = document.getElementById("todo-due-date");
  const prioritySelect = document.getElementById("todo-priority");
  const searchInput = document.getElementById("todo-search");
  const list = document.getElementById("todo-list");
  const emptyState = document.getElementById("empty-state");
  const emptyMessage = document.getElementById("empty-message");
  const taskCount = document.getElementById("task-count");
  const footer = document.getElementById("todo-footer");
  const clearCompletedBtn = document.getElementById("clear-completed-btn");
  const filterButtons = document.querySelectorAll(".filter-btn");

  let tasks = loadTasks();
  let currentFilter = "all";
  let searchQuery = "";

  function normalizeDueDate(value) {
    return typeof value === "string" && DATE_PATTERN.test(value) ? value : "";
  }

  function normalizePriority(value) {
    return typeof value === "string" && VALID_PRIORITIES.has(value) ? value : "medium";
  }

  function normalizeTask(item) {
    if (
      !item ||
      typeof item.id !== "string" ||
      typeof item.text !== "string" ||
      typeof item.completed !== "boolean"
    ) {
      return null;
    }
    return {
      id: item.id,
      text: item.text,
      completed: item.completed,
      dueDate: normalizeDueDate(item.dueDate),
      priority: normalizePriority(item.priority),
    };
  }

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(normalizeTask).filter(Boolean);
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

  function getTodayLocalDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function isOverdue(task) {
    if (task.completed || !task.dueDate) return false;
    return task.dueDate < getTodayLocalDate();
  }

  function addTask(text, dueDate, priority) {
    const trimmed = text.trim();
    if (!trimmed) return false;
    tasks.unshift({
      id: createId(),
      text: trimmed,
      completed: false,
      dueDate: normalizeDueDate(dueDate),
      priority: normalizePriority(priority),
    });
    saveTasks();
    render();
    return true;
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
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return tasks.filter((task) => {
      if (currentFilter === "active" && task.completed) return false;
      if (currentFilter === "completed" && !task.completed) return false;
      if (normalizedQuery && !task.text.toLowerCase().includes(normalizedQuery)) {
        return false;
      }
      return true;
    });
  }

  function getEmptyMessage() {
    const trimmedQuery = searchQuery.trim();
    if (trimmedQuery) {
      return `「${trimmedQuery}」に一致するタスクはありません。`;
    }
    if (currentFilter === "active") return "未完了のタスクはありません。";
    if (currentFilter === "completed") return "完了済みのタスクはありません。";
    return "タスクがありません。上の入力欄から追加してください。";
  }

  function createTaskElement(task) {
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

    const content = document.createElement("div");
    content.className = "todo-content";

    const label = document.createElement("label");
    label.htmlFor = checkboxId;
    label.className = "todo-label";
    label.textContent = task.text;

    const meta = document.createElement("div");
    meta.className = "todo-meta";

    const priorityBadge = document.createElement("span");
    priorityBadge.className = `priority-badge priority-badge--${task.priority}`;
    priorityBadge.textContent = `優先度: ${PRIORITY_LABELS[task.priority]}`;
    meta.appendChild(priorityBadge);

    if (task.dueDate) {
      const overdue = isOverdue(task);
      const dueEl = document.createElement("time");
      dueEl.dateTime = task.dueDate;
      dueEl.className = `due-date${overdue ? " is-overdue" : ""}`;
      dueEl.textContent = overdue ? `期限: ${task.dueDate}（期限切れ）` : `期限: ${task.dueDate}`;
      meta.appendChild(dueEl);
    }

    content.append(label, meta);

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "削除";
    deleteBtn.setAttribute("aria-label", `${task.text} を削除`);
    deleteBtn.addEventListener("click", () => deleteTask(task.id));

    li.append(checkbox, content, deleteBtn);
    return li;
  }

  function render() {
    const filtered = getFilteredTasks();
    const activeCount = tasks.filter((task) => !task.completed).length;
    const completedCount = tasks.length - activeCount;

    if (searchQuery.trim()) {
      taskCount.textContent = `表示 ${filtered.length} 件（未完了 ${activeCount} 件 / 全 ${tasks.length} 件）`;
    } else {
      taskCount.textContent = `未完了 ${activeCount} 件 / 全 ${tasks.length} 件`;
    }

    list.innerHTML = "";
    filtered.forEach((task) => {
      list.appendChild(createTaskElement(task));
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
    const added = addTask(input.value, dueDateInput.value, prioritySelect.value);
    if (added) {
      input.value = "";
      dueDateInput.value = "";
      prioritySelect.value = "medium";
    } else {
      input.value = "";
    }
    input.focus();
  });

  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value;
    render();
  });

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setFilter(btn.dataset.filter);
    });
  });

  clearCompletedBtn.addEventListener("click", clearCompleted);

  render();
})();
