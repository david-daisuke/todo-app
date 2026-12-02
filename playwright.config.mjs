// EN: Import defineConfig for typed configuration and devices for built-in browser/device presets.
// JA: 設定用の defineConfig と、主要ブラウザの標準設定が入った devices をインポートします。
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  // EN: Directory where Playwright looks for *.spec.* test files.
  // JA: テストファイル（*.spec.*）を探すフォルダを指定します。
  testDir: "./tests",

  // EN: Run tests in parallel across worker processes to finish faster.
  // JA: テストを並列実行して全体の所要時間を短縮します。
  fullyParallel: true,

  // EN: Fail the CI build if test.only() was accidentally left in the code.
  // JA: CI 環境では test.only() の消し忘れを検知してエラーにします。
  forbidOnly: !!process.env.CI,

  // EN: Retry failed tests up to 2 times in CI to reduce flakiness; 0 retries locally.
  // JA: CI 上では一時的な不安定対策として最大 2 回リトライし、ローカルではリトライしません。
  retries: process.env.CI ? 2 : 0,

  // EN: Use 1 worker on CI for predictable resource usage; auto-detect CPU cores locally.
  // JA: CI では安定性のためワーカー数を 1 に制限し、ローカルでは CPU 数に応じて自動調整します。
  workers: process.env.CI ? 1 : undefined,

  // EN: Output concise progress to terminal ("list") and generate an HTML report in playwright-report/ without opening a browser.
  // JA: ターミナルに結果一覧（list）を出しつつ、HTML レポート（playwright-report/）をブラウザ自動起動なしで生成します。
  reporter: [
    ["list"],
    ["html", { open: "never" }],
  ],

  use: {
    // EN: Base URL so tests can simply call page.goto("/") instead of typing the full URL.
    // JA: page.goto("/") のような短い指定だけでアクセスできるよう基準 URL を設定します。
    baseURL: "http://127.0.0.1:4173",

    // EN: Run browser without a visible GUI window (required on CI servers like ubuntu-latest).
    // JA: 画面を表示せずバックグラウンドで実行するヘッドレスモードを有効にします（CI 環境で必須です）。
    headless: true,

    // EN: Record a Playwright trace (screenshots + network + DOM snapshots) on the first retry of a failed test.
    // JA: テスト失敗後の初回リトライ時に、原因調査用のトレース情報を記録します。
    trace: "on-first-retry",
  },

  // EN: Test project configuration using Desktop Chrome (Chromium).
  // JA: デスクトップ版 Chrome（Chromium）を模したテストプロジェクト定義です。
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],

  // EN: Automatically launch our local static server before tests start, and stop it when tests finish.
  // JA: テスト開始前にローカル HTTP サーバーを自動起動し、テスト終了後に自動停止させます。
  webServer: {
    command: "node scripts/serve.mjs",
    url: "http://127.0.0.1:4173",
    // EN: Locally reuse an already-running server on 4173; on CI always start a fresh server.
    // JA: ローカルでは起動済みサーバーがあれば再利用し、CI では毎回クリーンに起動します。
    reuseExistingServer: !process.env.CI,
  },
});
