// EN: Import Playwright's test runner ("test") and assertion library ("expect").
// JA: Playwright のテスト定義関数（test）と検証用関数（expect）を読み込みます。
import { test, expect } from "@playwright/test";

// EN: Group all To Do app E2E tests into one test suite.
// JA: To Do アプリの E2E テスト一式を 1 つのグループ（describe）にまとめます。
test.describe("To Do アプリ E2E テスト", () => {
  // EN: Arrays to collect any JavaScript console errors or uncaught exceptions during each test.
  // JA: 各テスト実行中に発生したブラウザのコンソールエラーや未処理例外を記録するための配列です。
  let consoleErrors = [];
  let pageErrors = [];

  // EN: Runs automatically before every test; Playwright provides a fresh, isolated "page" (no shared localStorage).
  // JA: 各テストの開始前に毎回実行されます。Playwright がテストごとに独立した page（空の localStorage）を用意します。
  test.beforeEach(async ({ page }) => {
    consoleErrors = [];
    pageErrors = [];

    // EN: Listen for console.error(...) messages in the browser.
    // JA: ブラウザ内で console.error(...) が出力されたら配列に記録します。
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    // EN: Listen for uncaught runtime exceptions (e.g. ReferenceError, TypeError).
    // JA: プログラムの未処理エラー（ReferenceError や TypeError 等）が発生したら記録します。
    page.on("pageerror", (error) => {
      pageErrors.push(String(error));
    });

    // EN: Open the app root URL (uses baseURL from playwright.config.mjs).
    // JA: playwright.config.mjs の baseURL を使ってアプリのトップページを開きます。
    await page.goto("/");
  });

  // EN: Runs after every test to assert that zero console or page errors occurred.
  // JA: 各テスト終了後に毎回実行し、エラーが 1 件も発生していないことを保証します。
  test.afterEach(() => {
    expect(consoleErrors, "コンソールエラーが発生しないこと").toEqual([]);
    expect(pageErrors, "未処理のページ例外が発生しないこと").toEqual([]);
  });

  // EN: Test 1: Adding tasks with due dates (including overdue) and priority badges, plus blank-input guard.
  // JA: テスト1：期限日（期限切れ含む）と優先度を指定したタスク追加、および空白入力の無視を確認します。
  test("期限日と優先度を指定してタスクを追加・表示できる", async ({ page }) => {
    // EN: Locate form controls by user-facing placeholder, label, and ARIA role (Playwright best practice).
    // JA: ユーザーから見えるプレースホルダー・ラベル・ロールを使って要素を取得します（Playwright の推奨手法）。
    const titleInput = page.getByPlaceholder("新しいタスクを入力...");
    const dueDateInput = page.getByLabel("期限日");
    const prioritySelect = page.getByLabel("優先度");
    const addButton = page.getByRole("button", { name: "追加" });

    // EN: Add a task with a past date (2020-01-01) and "high" priority.
    // JA: 過去の日付（期限切れ）と優先度「高」を指定してタスクを追加します。
    await titleInput.fill("牛乳を買う");
    await dueDateInput.fill("2020-01-01");
    await prioritySelect.selectOption("high");
    await addButton.click();

    const items = page.locator(".todo-item");
    await expect(items).toHaveCount(1);
    const firstItem = items.first();
    await expect(firstItem).toContainText("牛乳を買う");
    await expect(firstItem).toContainText("優先度: 高");
    await expect(firstItem).toContainText("期限: 2020-01-01（期限切れ）");

    // EN: Verify the form resets to its initial values after adding a task.
    // JA: タスク追加後、入力欄と期限日が空になり、優先度が初期値「中（medium）」に戻ることを確認します。
    await expect(titleInput).toHaveValue("");
    await expect(dueDateInput).toHaveValue("");
    await expect(prioritySelect).toHaveValue("medium");

    // EN: Add a second task without a due date using the default "medium" priority.
    // JA: 期限日未指定・デフォルト優先度「中」のまま 2 件目のタスクを追加します。
    await titleInput.fill("書類を提出");
    await addButton.click();

    await expect(items).toHaveCount(2);
    const addedSecond = page.locator(".todo-item", { hasText: "書類を提出" });
    await expect(addedSecond).toContainText("優先度: 中");
    await expect(addedSecond.locator("time")).toHaveCount(0);

    // EN: Add a third task with a future date and "low" priority (must NOT show overdue warning).
    // JA: 将来の日付と優先度「低」で 3 件目を追加し、「期限切れ」表示が出ないことを確認します。
    await titleInput.fill("本を読む");
    await dueDateInput.fill("2099-12-31");
    await prioritySelect.selectOption("low");
    await addButton.click();

    const addedThird = page.locator(".todo-item", { hasText: "本を読む" });
    await expect(addedThird).toContainText("優先度: 低");
    await expect(addedThird).toContainText("期限: 2099-12-31");
    await expect(addedThird).not.toContainText("期限切れ");

    // EN: Ensure whitespace-only input is ignored and does not create a task.
    // JA: スペースのみの入力は無視され、タスク数が増えないことを確認します。
    await titleInput.fill("   ");
    await addButton.click();
    await expect(items).toHaveCount(3);
  });

  // EN: Test 2: Verify tasks, completion state, due date, and priority survive a browser reload via localStorage.
  // JA: テスト2：ページをリロードしても、完了状態・期限日・優先度が localStorage から復元されることを確認します。
  test("完了状態・期限日・優先度がリロード後もlocalStorageに保持される", async ({ page }) => {
    const titleInput = page.getByPlaceholder("新しいタスクを入力...");
    const dueDateInput = page.getByLabel("期限日");
    const prioritySelect = page.getByLabel("優先度");
    const addButton = page.getByRole("button", { name: "追加" });

    await titleInput.fill("テストを実行する");
    await dueDateInput.fill("2099-05-01");
    await prioritySelect.selectOption("high");
    await addButton.click();

    await titleInput.fill("デプロイを確認する");
    await prioritySelect.selectOption("low");
    await addButton.click();

    // EN: Mark the first task as completed using its checkbox.
    // JA: 1 件目のチェックボックスをオンにして完了状態にします。
    const testCheckbox = page.getByRole("checkbox", { name: /テストを実行する/ });
    await testCheckbox.check();
    await expect(testCheckbox).toBeChecked();

    // EN: Reload the page to confirm data is read back from localStorage.
    // JA: ページを再読み込み（リロード）して localStorage からの復元をテストします。
    await page.reload();

    await expect(page.locator(".todo-item")).toHaveCount(2);
    await expect(page.getByRole("checkbox", { name: /テストを実行する/ })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: /デプロイを確認する/ })).not.toBeChecked();

    const reloadedFirst = page.locator(".todo-item", { hasText: "テストを実行する" });
    await expect(reloadedFirst).toContainText("優先度: 高");
    await expect(reloadedFirst).toContainText("期限: 2099-05-01");

    const reloadedSecond = page.locator(".todo-item", { hasText: "デプロイを確認する" });
    await expect(reloadedSecond).toContainText("優先度: 低");
    await expect(page.locator("#task-count")).toHaveText("未完了 1 件 / 全 2 件");
  });

  // EN: Test 3: Verify status filter buttons ("すべて", "未完了", "完了") and individual/bulk deletion.
  // JA: テスト3：ステータスフィルター（すべて/未完了/完了）の切り替え、個別削除、一括削除を確認します。
  test("ステータスフィルター（すべて/未完了/完了）と削除が動作する", async ({ page }) => {
    const titleInput = page.getByPlaceholder("新しいタスクを入力...");
    const addButton = page.getByRole("button", { name: "追加" });

    await titleInput.fill("未完了タスクA");
    await addButton.click();
    await titleInput.fill("完了タスクB");
    await addButton.click();

    await page.getByRole("checkbox", { name: /完了タスクB/ }).check();

    // EN: Switch to "Active" ("未完了") filter.
    // JA: 「未完了」フィルターに切り替え、未完了タスクのみ表示されることを確認します。
    await page.getByRole("button", { name: "未完了", exact: true }).click();
    await expect(page.locator(".todo-item")).toHaveCount(1);
    await expect(page.locator(".todo-item")).toContainText("未完了タスクA");

    // EN: Switch to "Completed" ("完了") filter.
    // JA: 「完了」フィルターに切り替え、完了済みタスクのみ表示されることを確認します。
    await page.getByRole("button", { name: "完了", exact: true }).click();
    await expect(page.locator(".todo-item")).toHaveCount(1);
    await expect(page.locator(".todo-item")).toContainText("完了タスクB");

    // EN: Switch back to "All" ("すべて") filter.
    // JA: 「すべて」フィルターに戻し、2 件とも表示されることを確認します。
    await page.getByRole("button", { name: "すべて", exact: true }).click();
    await expect(page.locator(".todo-item")).toHaveCount(2);

    // EN: Delete a single task, then bulk delete completed tasks.
    // JA: 個別削除ボタンで 1 件削除し、さらに「完了済みを削除」で残りを一括削除します。
    await page.getByRole("button", { name: "未完了タスクA を削除" }).click();
    await expect(page.locator(".todo-item")).toHaveCount(1);

    await page.getByRole("button", { name: "完了済みを削除" }).click();
    await expect(page.locator(".todo-item")).toHaveCount(0);
    await expect(page.getByText("タスクがありません。上の入力欄から追加してください。")).toBeVisible();

    await page.reload();
    await expect(page.locator(".todo-item")).toHaveCount(0);
  });

  // EN: Test 4: Verify real-time keyword search, combining search with status filters, and clearing search.
  // JA: テスト4：キーワード検索のリアルタイム絞り込み、フィルターとの併用、検索クリアを確認します。
  test("キーワード検索でリアルタイム絞り込みとフィルター併用ができる", async ({ page }) => {
    const titleInput = page.getByPlaceholder("新しいタスクを入力...");
    const addButton = page.getByRole("button", { name: "追加" });
    const searchInput = page.getByPlaceholder("キーワードで検索...");

    await titleInput.fill("会議資料を作成する");
    await addButton.click();
    await titleInput.fill("会議室の予約");
    await addButton.click();
    await titleInput.fill("牛乳を買う");
    await addButton.click();

    await page.getByRole("checkbox", { name: /会議室の予約/ }).check();

    // EN: Typing into the search input immediately narrows the list without pressing Enter.
    // JA: Enter キーを押さず入力した瞬間にリアルタイムで一覧が絞り込まれることを確認します。
    await searchInput.fill("会議");
    await expect(page.locator(".todo-item")).toHaveCount(2);
    await expect(page.getByText("会議資料を作成する")).toBeVisible();
    await expect(page.getByText("会議室の予約")).toBeVisible();
    await expect(page.getByText("牛乳を買う")).toBeHidden();

    // EN: Combine search query with the "未完了" filter (AND condition).
    // JA: 検索語と「未完了」フィルターを併用し、両方の条件を満たすタスクだけ残ることを確認します。
    await page.getByRole("button", { name: "未完了", exact: true }).click();
    await expect(page.locator(".todo-item")).toHaveCount(1);
    await expect(page.getByText("会議資料を作成する")).toBeVisible();

    // EN: Verify empty search result message when nothing matches.
    // JA: 一致するタスクがない場合は専用のメッセージが表示されることを確認します。
    await searchInput.fill("存在しない語句");
    await expect(page.locator(".todo-item")).toHaveCount(0);
    await expect(page.getByText("「存在しない語句」に一致するタスクはありません。")).toBeVisible();

    // EN: Clear search and reset filter to restore all 3 tasks.
    // JA: 検索欄を空にして「すべて」に戻すと全 3 件が再表示されることを確認します。
    await searchInput.fill("");
    await page.getByRole("button", { name: "すべて", exact: true }).click();
    await expect(page.locator(".todo-item")).toHaveCount(3);
  });

  // EN: Test 5: Ensure legacy localStorage records without dueDate/priority still load cleanly.
  // JA: テスト5：期限日や優先度が存在しない旧バージョンの localStorage データも壊れず読み込めることを確認します。
  test("旧形式のlocalStorageデータを安全に読み込める", async ({ page }) => {
    // EN: page.evaluate runs JavaScript directly inside the browser page context.
    // JA: page.evaluate を使うと、テスト側からブラウザ内の JavaScript（localStorage など）を直接操作できます。
    await page.evaluate(() => {
      localStorage.setItem(
        "todo-app-tasks-v1",
        JSON.stringify([{ id: "legacy-1", text: "旧形式タスク", completed: false }])
      );
    });

    await page.reload();

    const item = page.locator(".todo-item", { hasText: "旧形式タスク" });
    await expect(item).toBeVisible();
    await expect(item).toContainText("優先度: 中");
  });

  // EN: Test 6: Verify mobile viewport layout (375x667) works without horizontal scrolling.
  // JA: テスト6：スマホ相当の画面幅（375x667）でも横スクロールが発生せず操作できることを確認します。
  test("モバイルビューポートでも横スクロールせず操作できる", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    await page.getByPlaceholder("新しいタスクを入力...").fill("モバイル確認");
    await page.getByLabel("期限日").fill("2099-01-15");
    await page.getByLabel("優先度").selectOption("high");
    await page.getByRole("button", { name: "追加" }).click();

    await expect(page.getByText("モバイル確認")).toBeVisible();

    // EN: Check that document scrollWidth does not exceed the visible window width.
    // JA: ページ全体の横幅（scrollWidth）が画面表示幅（innerWidth）を超えていないか検証します。
    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);
  });
});
