// EN: Wrap all code in an Immediately Invoked Function Expression (IIFE) to avoid polluting global variables.
// JA: 即時実行関数（IIFE）で全体を囲み、変数や関数名がグローバル空間（window）で衝突するのを防ぎます。
(() => {
  // EN: Key name used to store and retrieve the task array in browser localStorage.
  // JA: ブラウザの localStorage にタスク配列を保存・読み込みする際に使うキー名です。
  const STORAGE_KEY = "todo-app-tasks-v1";

  // EN: Mapping from internal priority values ("high"/"medium"/"low") to Japanese display labels.
  // JA: 内部で扱う優先度の値（"high"/"medium"/"low"）を、画面表示用の日本語ラベルに変換する対応表です。
  const PRIORITY_LABELS = {
    high: "高",
    medium: "中",
    low: "低",
  };

  // EN: Set of allowed priority keys for fast validation when loading saved data.
  // JA: 保存データ読み込み時に不正な優先度が混ざっていないか素早く検証するための Set です。
  const VALID_PRIORITIES = new Set(Object.keys(PRIORITY_LABELS));

  // EN: Regular expression checking that a due date string strictly matches YYYY-MM-DD.
  // JA: 期限日の文字列が「YYYY-MM-DD」（4桁-2桁-2桁）の形式に一致するか判定する正規表現です。
  const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

  // EN: Cache references to HTML DOM elements once at startup for cleaner and faster access.
  // JA: HTML 内の各要素（フォーム、入力欄、リスト等）を最初に取得して変数に保持しておきます。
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

  // EN: Application state: task list loaded from localStorage, active status filter, and search text.
  // JA: アプリの現在状態（保存済みタスク一覧、選択中のフィルター種別、検索キーワード）。
  let tasks = loadTasks();
  let currentFilter = "all";
  let searchQuery = "";

  // EN: Return a valid YYYY-MM-DD string, or "" if empty/invalid.
  // JA: 正しい YYYY-MM-DD 形式の日付であればそのまま返し、空や不正値の場合は "" を返します。
  function normalizeDueDate(value) {
    return typeof value === "string" && DATE_PATTERN.test(value) ? value : "";
  }

  // EN: Return a valid priority key, falling back to "medium" for legacy or invalid values.
  // JA: 有効な優先度キーを返します。旧データや不正値の場合はデフォルトの "medium"（中）に補完します。
  function normalizePriority(value) {
    return typeof value === "string" && VALID_PRIORITIES.has(value) ? value : "medium";
  }

  // EN: Validate and sanitize a single task object (ensures backward compatibility with older saved tasks).
  // JA: 1件のタスクデータを検証・整形します（期限日や優先度がない旧バージョンの保存データにも対応します）。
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

  // EN: Load and parse tasks from localStorage; try/catch protects against corrupted JSON or blocked storage.
  // JA: localStorage からタスク配列を読み込みます。JSON が壊れていてもエラーで止まらないよう try/catch で保護します。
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

  // EN: Save the current tasks array into localStorage as a JSON string.
  // JA: 現在のタスク配列を JSON 文字列に変換して localStorage に保存します。
  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // EN: Ignore storage quota or private browsing errors so the UI keeps working.
      // JA: 容量上限やプライベートブラウズ制限で保存できない場合も、画面操作が止まらないよう無視します。
    }
  }

  // EN: Generate a unique ID using Web Crypto API (with a timestamp+random fallback for older environments).
  // JA: タスクごとに重複しない一意な ID を生成します（crypto.randomUUID が使えない環境向けの予備処理付き）。
  function createId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  // EN: Build today's date in local time as YYYY-MM-DD (avoids UTC date-shift bugs near midnight).
  // JA: 端末のローカル時刻をもとに本日の日付（YYYY-MM-DD）を組み立てます（UTC との時差による日付ズレを防ぎます）。
  function getTodayLocalDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  // EN: A task is overdue if it is not completed, has a due date, and that date is earlier than today.
  // JA: 「未完了」かつ「期限日が設定済み」で、「期限日が今日より前」の場合に期限切れ（true）と判定します。
  function isOverdue(task) {
    if (task.completed || !task.dueDate) return false;
    return task.dueDate < getTodayLocalDate();
  }

  // EN: Add a new task to the top of the list (unshift), persist it, and re-render the UI.
  // JA: 空白を除去したうえで新しいタスクを先頭に追加（unshift）し、保存と再描画を行います。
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

  // EN: Toggle the completed boolean of the task matching "id", then save and re-render.
  // JA: 指定された id に一致するタスクの完了状態（true/false）を反転させ、保存して再描画します。
  function toggleTask(id) {
    tasks = tasks.map((task) =>
      task.id === id ? { ...task, completed: !task.completed } : task
    );
    saveTasks();
    render();
  }

  // EN: Remove the task matching "id" using Array.prototype.filter, then save and re-render.
  // JA: 指定された id 以外のタスクだけを残す（filter）ことで削除し、保存して再描画します。
  function deleteTask(id) {
    tasks = tasks.filter((task) => task.id !== id);
    saveTasks();
    render();
  }

  // EN: Delete all tasks marked as completed, then save and re-render.
  // JA: 完了済み（completed === true）のタスクをすべて削除し、保存して再描画します。
  function clearCompleted() {
    tasks = tasks.filter((task) => !task.completed);
    saveTasks();
    render();
  }

  // EN: Update the active status filter, sync button styles/aria-pressed attributes, and re-render.
  // JA: 選択されたフィルター（all/active/completed）を切り替え、ボタンの見た目と aria-pressed を更新して再描画します。
  function setFilter(filter) {
    currentFilter = filter;
    filterButtons.forEach((btn) => {
      const isActive = btn.dataset.filter === filter;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });
    render();
  }

  // EN: Return tasks matching BOTH the status filter and the keyword search (case-insensitive).
  // JA: ステータスフィルター（すべて/未完了/完了）とキーワード検索（大文字・小文字を区別しない部分一致）の両方を満たすタスクを返します。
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

  // EN: Choose an appropriate empty-state message depending on search query and status filter.
  // JA: 検索中か、またはどのフィルターが選ばれているかに応じて 0 件時のメッセージを切り替えます。
  function getEmptyMessage() {
    const trimmedQuery = searchQuery.trim();
    if (trimmedQuery) {
      return `「${trimmedQuery}」に一致するタスクはありません。`;
    }
    if (currentFilter === "active") return "未完了のタスクはありません。";
    if (currentFilter === "completed") return "完了済みのタスクはありません。";
    return "タスクがありません。上の入力欄から追加してください。";
  }

  // EN: Build the DOM tree for one <li> task item using safe textContent (prevents XSS).
  // JA: 1件分のタスク表示用 <li> 要素を DOM API で組み立てます（innerHTML ではなく textContent を使うことで XSS を防ぎます）。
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

    // EN: Only create the <time> badge if the task has a due date set.
    // JA: 期限日が設定されているタスクのみ、<time> 要素を作成して期限日バッジを表示します。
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

  // EN: Re-render the task list, counters, empty state, and footer whenever state changes.
  // JA: タスク一覧・件数表示・0 件メッセージ・フッター表示を最新状態に合わせて画面へ再描画します。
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

  // EN: Handle form submission: prevent page reload, add task, and reset inputs.
  // JA: フォーム送信イベントを処理します。preventDefault() でページ再読み込みを止め、タスク追加後に入力欄を初期化します。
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

  // EN: Filter tasks immediately on every keystroke ("input" event) in the search box.
  // JA: 検索欄の文字が変化するたび（input イベント）にリアルタイムで絞り込みを再描画します。
  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value;
    render();
  });

  // EN: Attach click handlers to all filter buttons ("すべて", "未完了", "完了").
  // JA: すべてのフィルターボタンにクリックイベントを登録します。
  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setFilter(btn.dataset.filter);
    });
  });

  // EN: Attach click handler for bulk deleting completed tasks.
  // JA: 「完了済みを削除」ボタンのクリックイベントを登録します。
  clearCompletedBtn.addEventListener("click", clearCompleted);

  // EN: Initial render when the page first loads.
  // JA: ページ読み込み直後に保存済みタスクを画面へ初期描画します。
  render();
})();
