#!/usr/bin/env node
/**
 * home-manual 发布脚本：清空目标目录，生成目录页 index.html，并把仓库里的说明书 HTML 复制过去。
 *
 * 用法：
 *   node scripts/deploy.cjs              # 发布到 /Volumes/HOMESSD/web/manual
 *   node scripts/deploy.cjs --dry-run    # 只预览，不改动目标目录
 *   node scripts/deploy.cjs --target /some/dir   # 指定目标目录
 *
 * 仓库里新增说明书：把 xxx.html 放到仓库根目录，重新执行发布即可，目录页会自动生成。
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const DEFAULT_TARGET = "/Volumes/HOMESSD/web/manual";
const WEB_PREFIX = "/web/manual";
const LAN_ORIGIN = "http://192.168.1.2:5201";
const IGNORE_DIRS = new Set([".git", "scripts", "node_modules"]);

const args = process.argv.slice(2);
let dryRun = false;
let target = DEFAULT_TARGET;

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === "--dry-run") {
    dryRun = true;
  } else if (arg === "--target") {
    const value = args[++i];
    if (!value) fail("缺少 --target 目录参数");
    target = path.resolve(value);
  } else if (arg.startsWith("--target=")) {
    target = path.resolve(arg.slice("--target=".length));
  } else if (arg.startsWith("-")) {
    fail("未知参数：" + arg);
  } else {
    fail("不支持的参数：" + arg);
  }
}

function fail(msg) {
  console.error("发布失败：" + msg);
  process.exit(1);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** 递归收集仓库里的说明书 HTML（跳过根目录 index.html 与隐藏/脚本目录） */
function collect(dir = "") {
  const absDir = dir ? path.join(ROOT, dir) : ROOT;
  const out = [];
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || IGNORE_DIRS.has(entry.name)) continue;
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    const abs = path.join(ROOT, rel);
    if (entry.isDirectory()) {
      out.push(...collect(rel));
    } else if (entry.isFile() && /\.html?$/i.test(entry.name)) {
      if (rel === "index.html") continue;
      out.push(rel);
    }
  }
  return out;
}

/** 读取说明书标题（<title>），失败则回退为文件名 */
function readTitle(rel) {
  const html = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = match ? match[1].replace(/\s+/g, " ").trim() : "";
  return title || path.basename(rel, path.extname(rel));
}

function buildIndexHtml(items) {
  const cards = items
    .map((item) => {
      const href = "./" + encodeURI(item.rel).replace(/[?#]/g, (c) => encodeURIComponent(c));
      const name = path.basename(item.rel, path.extname(item.rel));
      const title = item.title === name ? "" : `<p>${escapeHtml(item.title)}</p>`;
      const kw = escapeHtml(`${name} ${item.title} ${item.rel}`);
      return `      <a class="card" href="${escapeHtml(href)}" data-kw="${kw}">
        <span class="emoji">📖</span>
        <div><h2>${escapeHtml(name)}</h2>${title}</div>
        <span class="arrow">›</span>
      </a>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#ffffff">
  <title>物品说明书</title>
  <style>
    :root {
      --bg-1: #f6f8fc;
      --bg-2: #eaf0fb;
      --card: #ffffff;
      --text: #1f2937;
      --text-sub: #667085;
      --border: #dbe4f3;
      --accent: #3b6cf6;
      --accent-deep: #2753d1;
      --shadow: 0 12px 30px rgba(40, 70, 140, .09);
      --shadow-hover: 0 18px 40px rgba(40, 70, 140, .16);
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      color: var(--text);
      background: linear-gradient(160deg, var(--bg-1) 0%, var(--bg-2) 100%);
      -webkit-font-smoothing: antialiased;
    }
    .wrap { max-width: 1080px; margin: 0 auto; padding: 56px 24px 72px; }
    .hero { text-align: center; margin-bottom: 40px; }
    .hero .badge {
      display: inline-block; font-size: 13px; letter-spacing: .08em;
      color: var(--accent-deep); background: rgba(59, 108, 246, .10);
      border: 1px solid rgba(59, 108, 246, .22);
      padding: 6px 14px; border-radius: 999px; margin-bottom: 18px;
    }
    .hero h1 { margin: 0 0 10px; font-size: clamp(28px, 5vw, 42px); letter-spacing: -.02em; }
    .hero p { margin: 0; color: var(--text-sub); font-size: 15px; }
    .searchbar { position: relative; max-width: 420px; margin: 0 auto 36px; }
    .searchbar input {
      width: 100%; height: 48px; padding: 0 18px 0 44px;
      font-size: 16px; color: var(--text);
      background: var(--card); border: 1px solid var(--border);
      border-radius: 14px; outline: none; box-shadow: var(--shadow);
    }
    .searchbar input::placeholder { color: #9aa8c2; }
    .searchbar input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(59, 108, 246, .14); }
    .searchbar .ico {
      position: absolute; left: 16px; top: 50%; transform: translateY(-50%);
      font-size: 18px; pointer-events: none; opacity: .6;
    }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }
    .card {
      display: flex; align-items: flex-start; gap: 16px;
      padding: 24px; text-decoration: none; color: inherit;
      background: var(--card); border: 1px solid var(--border);
      border-radius: 20px; box-shadow: var(--shadow);
      transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
    }
    .card:hover {
      transform: translateY(-4px); box-shadow: var(--shadow-hover);
      border-color: rgba(59, 108, 246, .45);
    }
    .card:active { transform: translateY(-1px); }
    .card .emoji {
      flex: none; width: 52px; height: 52px; border-radius: 15px;
      display: flex; align-items: center; justify-content: center;
      font-size: 27px; background: rgba(59, 108, 246, .09);
    }
    .card h2 { margin: 2px 0 6px; font-size: 17px; font-weight: 600; }
    .card p { margin: 0; font-size: 13px; line-height: 1.6; color: var(--text-sub); }
    .card .arrow {
      margin-left: auto; align-self: center; font-size: 18px;
      color: #a9b8d6; transition: transform .2s ease, color .2s ease;
    }
    .card:hover .arrow { transform: translateX(4px); color: var(--accent); }
    .empty { display: none; text-align: center; color: var(--text-sub); padding: 48px 0; }
    .empty.show { display: block; }
    footer { text-align: center; margin-top: 52px; font-size: 12px; color: #9aa8c2; }
    @media (max-width: 600px) {
      .wrap { padding: 36px 16px 56px; }
      .grid { grid-template-columns: 1fr; gap: 14px; }
      .card { padding: 18px; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <span class="badge">物品说明书</span>
      <h1>说明书目录</h1>
      <p>共 ${items.length} 份说明书，点开即可查看</p>
    </div>
    <div class="searchbar">
      <span class="ico">🔍</span>
      <input id="search" type="search" placeholder="搜索物品说明书…" autocomplete="off">
    </div>
    <div class="grid" id="grid">
${cards}
    </div>
    <div class="empty" id="empty">没有找到匹配的说明书</div>
    <footer>home-manual</footer>
  </div>
  <script>
    (function () {
      var input = document.getElementById("search");
      var cards = Array.prototype.slice.call(document.querySelectorAll(".card"));
      var empty = document.getElementById("empty");
      input.addEventListener("input", function () {
        var kw = input.value.trim().toLowerCase();
        var shown = 0;
        cards.forEach(function (card) {
          var hit = !kw || (card.getAttribute("data-kw") || "").toLowerCase().indexOf(kw) !== -1;
          card.style.display = hit ? "" : "none";
          if (hit) shown++;
        });
        empty.classList.toggle("show", shown === 0);
      });
    })();
  </script>
</body>
</html>
`;
}

const files = collect().sort((a, b) => a.localeCompare(b, "zh-CN"));
if (!files.length) fail("仓库里没有说明书 HTML 文件");

const items = files.map((rel) => ({ rel, title: readTitle(rel) }));
const indexHtml = buildIndexHtml(items);

const resolvedTarget = path.resolve(target);
const allowedRoot = path.resolve("/Volumes/HOMESSD/web");
if (resolvedTarget !== DEFAULT_TARGET && !resolvedTarget.startsWith(allowedRoot + path.sep) && !dryRun) {
  // 允许 --target 指定任意目录用于测试，但不允许误清空根目录/家目录这类危险路径
  const dangerous = ["/", "/Users", "/Volumes", "/Volumes/HOMESSD", allowedRoot, process.env.HOME || ""];
  if (dangerous.includes(resolvedTarget) || resolvedTarget.length < 6) {
    fail("拒绝清空危险目录：" + resolvedTarget);
  }
}

console.log((dryRun ? "[预览] " : "") + "目标目录：" + resolvedTarget);

if (dryRun) {
  console.log("[预览] 将清空目标目录后写入：");
  console.log("  index.html（自动生成的目录页）");
  for (const item of items) console.log("  " + item.rel + "  ←  " + item.title);
} else {
  fs.rmSync(resolvedTarget, { recursive: true, force: true });
  fs.mkdirSync(resolvedTarget, { recursive: true });
  fs.writeFileSync(path.join(resolvedTarget, "index.html"), indexHtml, "utf8");
  console.log("已生成 index.html");

  for (const item of items) {
    const dest = path.join(resolvedTarget, item.rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(ROOT, item.rel), dest);
    console.log("已发布 " + item.rel);
  }
}

console.log("");
console.log((dryRun ? "[预览] " : "") + `共 ${items.length} 份说明书，访问地址：`);
console.log("  " + LAN_ORIGIN + WEB_PREFIX + "/");
for (const item of items) {
  console.log("  " + LAN_ORIGIN + WEB_PREFIX + "/" + encodeURI(item.rel));
}
