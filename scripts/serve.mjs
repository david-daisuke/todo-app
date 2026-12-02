// EN: Import Node.js built-in modules for HTTP server, file reading, path handling, and ES module URLs.
// JA: HTTP サーバー構築、ファイル読み込み、パス解決、ES モジュールの URL 変換に必要な Node.js 標準モジュールを読み込みます。
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// EN: Compute the project root directory (one folder above scripts/) because ES modules lack __dirname.
// JA: ES モジュールには __dirname がないため、import.meta.url から 1 つ上のプロジェクトルートフォルダを求めます。
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

// EN: Use PORT / HOST environment variables if provided, otherwise default to 127.0.0.1:4173.
// JA: 環境変数 PORT / HOST があればそれを使い、未指定時はローカル専用アドレス 127.0.0.1 のポート 4173 を使います。
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";

// EN: Map file extensions to Content-Type headers so browsers interpret HTML, CSS, and JS properly.
// JA: ブラウザが HTML・CSS・JS を正しく認識できるよう、拡張子と Content-Type（MIME タイプ）の対応表を定義します。
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

// EN: Create an HTTP server that handles every incoming browser request.
// JA: ブラウザからのリクエストを受け取るたびに実行される HTTP サーバーを作成します。
const server = http.createServer((req, res) => {
  // EN: Strip query parameters (e.g. ?foo=1) and map "/" to "index.html".
  // JA: URL のクエリ文字列（?以降）を取り除き、ルート "/" へのアクセスは "index.html" に変換します。
  const reqPath = (req.url || "/").split("?")[0];
  const relativePath = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
  const filePath = path.resolve(rootDir, relativePath);

  // EN: Security check (prevent path traversal): block requests trying to escape rootDir via "../".
  // JA: セキュリティ対策（パストラバーサル防止）："../" 等でルートフォルダの外にアクセスしようとした場合は 403 で拒否します。
  if (!filePath.startsWith(rootDir + path.sep) && filePath !== rootDir) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  // EN: Read the requested file from disk and send it back to the browser.
  // JA: 対象ファイルをディスクから非同期で読み込み、レスポンスとして返します。
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(err.code === "ENOENT" ? 404 : 500, {
        "Content-Type": "text/plain; charset=utf-8",
      });
      res.end(err.code === "ENOENT" ? "Not Found" : "Internal Server Error");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    });
    res.end(data);
  });
});

// EN: Start listening on the configured host and port.
// JA: 指定したホストとポートで待ち受けを開始します。
server.listen(port, host, () => {
  console.log(`Static server listening at http://${host}:${port}`);
});
