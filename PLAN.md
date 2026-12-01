# 実行計画・タスクリスト（PLAN.md）

`SPEC.md` に基づく実装・E2E テスト自動化・デプロイの段階的な実行計画です。

## Phase 1: 要件定義・計画レビュー
- [x] 現状コード（`index.html`, `style.css`, `app.js`）の確認
- [x] `SPEC.md`（要件定義書）の作成
- [x] `PLAN.md`（実行計画）の作成
- [x] ユーザーによる `SPEC.md` / `PLAN.md` のレビュー・承認

## Phase 2: アプリ機能拡張の実装
- [x] `index.html` の更新
  - [x] タスク入力フォームに期限日入力（`<input type="date">`）と優先度選択（`<select>`：高/中/低）を追加（ラベル・アクセシビリティ属性含む）
  - [x] ツールバーにキーワード検索欄（`<input type="search">`）を追加
- [x] `style.css` の更新
  - [x] 期限日入力・優先度セレクト・検索欄のレイアウトとレスポンシブ対応（モバイル幅 `<= 480px` / `<= 600px` 含む）
  - [x] 優先度バッジ（高・中・低）および期限日表示・期限切れ警告スタイルの追加
- [x] `app.js` の更新
  - [x] データモデル拡張（`dueDate`, `priority`）および既存 `localStorage` データの後方互換読み込み対応
  - [x] タスク追加・完了切り替え・削除・完了済み一括削除への対応
  - [x] 期限日の表示と期限切れ判定（ローカル日付ベースで当日より前かつ未完了を期限切れとする）
  - [x] ステータスフィルター × キーワード検索（リアルタイム `input` 絞り込み）の複合フィルタリング実装
  - [x] 検索 0 件時の空状態メッセージおよび件数表示の更新

## Phase 3: Playwright E2E テスト環境構築とテスト作成
- [x] `.gitignore` の作成（`node_modules/`, `test-results/`, `playwright-report/` 等を除外）
- [x] `package.json` の作成と `@playwright/test` のインストール
- [x] `playwright.config.mjs` の作成（`webServer` による静的サーバー起動・Chromium 設定・レポート設定）
- [x] E2E テストスイート（`tests/todo.spec.mjs`）の実装
  - [x] タスク追加（期限日・優先度あり/なし）とバッジ・日付表示のテスト
  - [x] 完了切り替えとリロード後の `localStorage` 永続化テスト
  - [x] ステータスフィルター（すべて/未完了/完了）および削除テスト
  - [x] リアルタイムキーワード検索・フィルター併用・クリアのテスト
  - [x] `console` エラーおよび `pageerror` ゼロ件の検証
  - [x] モバイルビューポートでの表示・操作確認テスト

## Phase 4: ローカル検証・テスト実行
- [x] `npx playwright test` を実行し、全 E2E テストケースがパスすることを確認
- [x] 失敗・UI 不具合・コンソールエラーがあれば修正して再テスト

## Phase 5: Git コミット・GitHub Pages 反映・本番確認
- [x] 変更ファイル（`SPEC.md`, `PLAN.md`, `index.html`, `style.css`, `app.js`, テストコード、`.gitignore` 等）をステージング・コミット
- [x] `origin/main` へプッシュ
- [x] GitHub Pages ビルド完了を確認し、`https://david-daisuke.github.io/todo-app/` に対して動作確認（必要に応じて Playwright で本番 URL 確認）

## Phase 6: CI/CD（GitHub Actions E2E 自動実行）
- [x] Node.js 標準モジュールによるクロスプラットフォーム静的サーバー `scripts/serve.mjs` の作成
- [x] `playwright.config.mjs`（`webServer` に `node scripts/serve.mjs`、HTML レポーター・ヘッドレス実行設定）と `package.json`（`test` / `serve` スクリプト）の更新
- [x] `.github/workflows/e2e.yml` の作成（`ubuntu-latest`、`push` / `pull_request` トリガー、失敗時 `playwright-report` アップロード）
- [x] `SPEC.md` と `PLAN.md` への CI/CD 仕様の追記
- [x] ローカル環境での `npm test` 実行および `playwright-report/` 生成確認
- [ ] CI 設定を `main` へプッシュし、GitHub Actions 上での自動実行成功を確認

