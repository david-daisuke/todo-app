import { test, expect } from "@playwright/test";

test.describe("To Do アプリ E2E テスト", () => {
  let consoleErrors = [];
  let pageErrors = [];

  test.beforeEach(async ({ page }) => {
    consoleErrors = [];
    pageErrors = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    page.on("pageerror", (error) => {
      pageErrors.push(String(error));
    });

    await page.goto("/");
  });

  test.afterEach(() => {
    expect(consoleErrors, "コンソールエラーが発生しないこと").toEqual([]);
    expect(pageErrors, "未処理のページ例外が発生しないこと").toEqual([]);
  });

  test("期限日と優先度を指定してタスクを追加・表示できる", async ({ page }) => {
    const titleInput = page.getByPlaceholder("新しいタスクを入力...");
    const dueDateInput = page.getByLabel("期限日");
    const prioritySelect = page.getByLabel("優先度");
    const addButton = page.getByRole("button", { name: "追加" });

    // 期限切れ + 優先度: 高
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

    // フォームがリセットされること
    await expect(titleInput).toHaveValue("");
    await expect(dueDateInput).toHaveValue("");
    await expect(prioritySelect).toHaveValue("medium");

    // 期限日なし + デフォルト優先度: 中
    await titleInput.fill("書類を提出");
    await addButton.click();

    await expect(items).toHaveCount(2);
    const addedSecond = page.locator(".todo-item", { hasText: "書類を提出" });
    await expect(addedSecond).toContainText("優先度: 中");
    await expect(addedSecond.locator("time")).toHaveCount(0);

    // 将来の期限日 + 優先度: 低
    await titleInput.fill("本を読む");
    await dueDateInput.fill("2099-12-31");
    await prioritySelect.selectOption("low");
    await addButton.click();

    const addedThird = page.locator(".todo-item", { hasText: "本を読む" });
    await expect(addedThird).toContainText("優先度: 低");
    await expect(addedThird).toContainText("期限: 2099-12-31");
    await expect(addedThird).not.toContainText("期限切れ");

    // 空白のみは無視されること
    await titleInput.fill("   ");
    await addButton.click();
    await expect(items).toHaveCount(3);
  });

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

    const testCheckbox = page.getByRole("checkbox", { name: /テストを実行する/ });
    await testCheckbox.check();
    await expect(testCheckbox).toBeChecked();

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

  test("ステータスフィルター（すべて/未完了/完了）と削除が動作する", async ({ page }) => {
    const titleInput = page.getByPlaceholder("新しいタスクを入力...");
    const addButton = page.getByRole("button", { name: "追加" });

    await titleInput.fill("未完了タスクA");
    await addButton.click();
    await titleInput.fill("完了タスクB");
    await addButton.click();

    await page.getByRole("checkbox", { name: /完了タスクB/ }).check();

    // 未完了フィルター
    await page.getByRole("button", { name: "未完了", exact: true }).click();
    await expect(page.locator(".todo-item")).toHaveCount(1);
    await expect(page.locator(".todo-item")).toContainText("未完了タスクA");

    // 完了フィルター
    await page.getByRole("button", { name: "完了", exact: true }).click();
    await expect(page.locator(".todo-item")).toHaveCount(1);
    await expect(page.locator(".todo-item")).toContainText("完了タスクB");

    // すべてフィルター
    await page.getByRole("button", { name: "すべて", exact: true }).click();
    await expect(page.locator(".todo-item")).toHaveCount(2);

    // 個別削除
    await page.getByRole("button", { name: "未完了タスクA を削除" }).click();
    await expect(page.locator(".todo-item")).toHaveCount(1);

    // 完了済みを一括削除
    await page.getByRole("button", { name: "完了済みを削除" }).click();
    await expect(page.locator(".todo-item")).toHaveCount(0);
    await expect(page.getByText("タスクがありません。上の入力欄から追加してください。")).toBeVisible();

    await page.reload();
    await expect(page.locator(".todo-item")).toHaveCount(0);
  });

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

    // リアルタイム絞り込み（送信不要）
    await searchInput.fill("会議");
    await expect(page.locator(".todo-item")).toHaveCount(2);
    await expect(page.getByText("会議資料を作成する")).toBeVisible();
    await expect(page.getByText("会議室の予約")).toBeVisible();
    await expect(page.getByText("牛乳を買う")).toBeHidden();

    // ステータスフィルター（未完了）との併用
    await page.getByRole("button", { name: "未完了", exact: true }).click();
    await expect(page.locator(".todo-item")).toHaveCount(1);
    await expect(page.getByText("会議資料を作成する")).toBeVisible();

    // 一致しない検索語
    await searchInput.fill("存在しない語句");
    await expect(page.locator(".todo-item")).toHaveCount(0);
    await expect(page.getByText("「存在しない語句」に一致するタスクはありません。")).toBeVisible();

    // 検索語クリア + すべてフィルターで復元
    await searchInput.fill("");
    await page.getByRole("button", { name: "すべて", exact: true }).click();
    await expect(page.locator(".todo-item")).toHaveCount(3);
  });

  test("旧形式のlocalStorageデータを安全に読み込める", async ({ page }) => {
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

  test("モバイルビューポートでも横スクロールせず操作できる", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    await page.getByPlaceholder("新しいタスクを入力...").fill("モバイル確認");
    await page.getByLabel("期限日").fill("2099-01-15");
    await page.getByLabel("優先度").selectOption("high");
    await page.getByRole("button", { name: "追加" }).click();

    await expect(page.getByText("モバイル確認")).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);
  });
});
