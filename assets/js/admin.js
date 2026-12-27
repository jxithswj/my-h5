(function () {
  "use strict";

  // ===== 管理员账号：改成你自己的用户名和密码 =====
  const AUTH = {
    username: "admin",
    password: "123456"
  };
  const SESSION_KEY = "h5-admin-auth";

  const DRAFT_KEY = "h5-admin-draft";
  const GH_KEY = "h5-admin-gh";
  const DEFAULT_DATA = JSON.parse(JSON.stringify(window.SITE_DATA || { site: {}, columns: [], items: [] }));
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function loadJSON(key) {
    try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (_) { return null; }
  }
  function saveJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }

  const savedDraft = loadJSON(DRAFT_KEY);
  let state = (savedDraft && Array.isArray(savedDraft.items) && Array.isArray(savedDraft.columns))
    ? savedDraft : clone(DEFAULT_DATA);
  let gh = loadJSON(GH_KEY) || { owner: "", repo: "", branch: "main", path: "assets/js/data.js" };
  let activeColumn = (state.columns && state.columns[0] && state.columns[0].key) || "renwu";

  const columns = () => (state.columns && state.columns.length ? state.columns : DEFAULT_DATA.columns || []);
  const colName = (key) => { const c = columns().find((x) => x.key === key); return c ? c.name : key; };
  const itemsOf = (key) => (state.items || []).filter((it) => it.column === key);

  function status(msg, pillState) {
    $("statusBar").textContent = msg;
    const pill = $("ghStatus");
    if (pillState === "ok") { pill.textContent = "已连接"; pill.className = "pill ok"; }
    else if (pillState === "err") { pill.textContent = "连接异常"; pill.className = "pill err"; }
    else if (pillState === "idle") { pill.textContent = "未配置"; pill.className = "pill"; }
  }

  /* ===== 解析 / 生成 data.js ===== */
  function parseDataJs(text) {
    const trimmed = String(text || "").trim();
    if (trimmed.startsWith("{")) return JSON.parse(trimmed);
    const sandbox = {};
    new Function("window", trimmed)(sandbox);
    if (!sandbox.SITE_DATA || typeof sandbox.SITE_DATA !== "object") {
      throw new Error("文件里没有找到 window.SITE_DATA 对象");
    }
    return sandbox.SITE_DATA;
  }

  function buildDataJs(obj) {
    const header = [
      "/**",
      " * 红声无界数字平台 · 全站内容配置（由 admin.html 后台生成）",
      " * 存储策略：视频投 B 站只存 bvid；封面存 assets/img/cover/；PDF 存 assets/ppt/（可换 R2 外链）",
      " * 封面 cover：16:9、≤2MB；简介 intro：100 字以内",
      " * 课件 deck：传播专栏的 PDF 路径或在线文档链接；故事本 script：演绎专栏 PDF 路径",
      " */",
      ""
    ].join("\n");
    return header + "window.SITE_DATA = " + JSON.stringify(obj, null, 2) + ";\n";
  }

  // 从 BV 号、B 站视频页链接或嵌入代码中提取纯 BV 号
  function extractBvid(raw) {
    const m = String(raw || "").match(/BV[0-9A-Za-z]{10}/);
    return m ? m[0] : "";
  }

  function encodeBase64Utf8(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  }

  function decodeBase64Utf8(b64) {
    const binary = atob(String(b64).replace(/\s/g, ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  /* ===== 表单字段定义 ===== */
  const BASE_FIELDS = [
    ["title", "标题（必填）", "text", true],
    ["cover", "封面图路径（必填，16:9 ≤2MB）", "text", true],
    ["intro", "文字简介（必填，100 字以内）", "textarea", true]
  ];
  const VIDEO_FIELDS = [
    ["bvid", "B 站 BV 号或视频链接（必填，自动提取 BV 号）", "text", true],
    ["embed", "嵌入地址覆盖（可选，一般留空）", "text", false],
    ["duration", "时长（如 05:00 / 10:00）", "text", false],
    ["date", "发布日期", "text", false]
  ];
  const FIELDS = {
    renwu: BASE_FIELDS.concat(VIDEO_FIELDS),
    gushi: BASE_FIELDS.concat(VIDEO_FIELDS),
    chuanbo: BASE_FIELDS.concat([
      ["bvid", "B 站 BV 号或视频链接（必填，自动提取 BV 号）", "text", true],
      ["embed", "嵌入地址覆盖（可选，一般留空）", "text", false],
      ["duration", "时长（建议 10:00）", "text", false],
      ["deckType", "课件类型", "select", false],
      ["deck", "PPT / PDF 路径（必填，assets/ppt/ 或外链）", "text", true],
      ["deckDownload", "课件下载地址覆盖（可选）", "text", false],
      ["date", "发布日期", "text", false]
    ]),
    yanyi: BASE_FIELDS.concat([
      ["script", "故事本 PDF 路径（必填，约 20000 字）", "text", true],
      ["date", "发布日期", "text", false],
      ["download", "故事本下载地址覆盖（可选）", "text", false]
    ])
  };

  const PLACEHOLDERS = {
    bvid: "BV1xx411c7mD 或 https://www.bilibili.com/video/BV...",
    cover: "assets/img/cover/xxx.jpg",
    deck: "assets/ppt/xxx.pdf",
    script: "assets/ppt/xxx.pdf"
  };

  function fieldHTML(key, label, type, value, required) {
    const attr = `data-ifield="${key}"`;
    let control;
    if (type === "textarea") {
      control = `<textarea ${attr} rows="2" maxlength="100" placeholder="100 字以内">${esc(value)}</textarea>`;
    } else if (type === "select") {
      const opts = [["pdf", "PDF 文件（推荐）"], ["link", "在线文档链接"]];
      control = `<select ${attr}>${opts.map(([v, t]) =>
        `<option value="${v}" ${v === value ? "selected" : ""}>${t}</option>`).join("")}</select>`;
    } else {
      const ph = PLACEHOLDERS[key] ? ` placeholder="${esc(PLACEHOLDERS[key])}"` : "";
      control = `<input ${attr} type="text" value="${esc(value)}"${ph}>`;
    }
    return `<label class="field"><span>${esc(label)}${required ? ' <span class="required-mark">*</span>' : ""}</span>${control}</label>`;
  }

  function renderTabs() {
    $("columnTabs").innerHTML = columns().map((c) => {
      const n = itemsOf(c.key).length;
      return `<button class="tab-btn${c.key === activeColumn ? " active" : ""}" type="button" data-tab="${esc(c.key)}" role="tab" aria-selected="${c.key === activeColumn}">【${esc(c.name)}】${n} 期</button>`;
    }).join("");
  }

  function renderItems() {
    const list = itemsOf(activeColumn);
    const fields = FIELDS[activeColumn] || BASE_FIELDS;
    $("itemEditor").innerHTML = list.length ? list.map((it, i) => `
      <div class="editor-card" data-item-id="${esc(it.id)}">
        <div class="editor-card-head">
          <span class="editor-card-title">【${esc(colName(activeColumn))}】第 ${String(i + 1).padStart(2, "0")} 期 · ${esc(it.title || "未命名")}</span>
          <div class="editor-card-tools">
            <button class="mini-btn" type="button" data-action="up" data-id="${esc(it.id)}">↑</button>
            <button class="mini-btn" type="button" data-action="down" data-id="${esc(it.id)}">↓</button>
            <button class="mini-btn danger" type="button" data-action="del" data-id="${esc(it.id)}">删除</button>
          </div>
        </div>
        <div class="form-grid">${fields.map(([k, l, t, req]) => fieldHTML(k, l, t, it[k] || "", req)).join("")}</div>
      </div>`).join("")
      : `<div class="editor-empty">【${esc(colName(activeColumn))}】暂无内容，点右上角「+ 添加本期内容」</div>`;
  }

  function fillAll() {
    const s = state.site || {};
    document.querySelectorAll("[data-site]").forEach((el) => { el.value = s[el.dataset.site] || ""; });
    renderTabs();
    renderItems();
    $("ghOwner").value = gh.owner || "";
    $("ghRepo").value = gh.repo || "";
    $("ghBranch").value = gh.branch || "main";
    $("ghPath").value = gh.path || "assets/js/data.js";
    $("ghToken").value = gh.token || "";
  }

  /* ===== 从表单收集数据 & 必填校验 ===== */
  function collectForm() {
    const out = clone(state);
    out.site = Object.assign({}, out.site);
    document.querySelectorAll("[data-site]").forEach((el) => { out.site[el.dataset.site] = el.value.trim(); });

    const map = {};
    (state.items || []).forEach((it) => { map[it.id] = it; });
    document.querySelectorAll("[data-item-id]").forEach((card) => {
      const id = card.dataset.itemId;
      const target = Object.assign({}, map[id] || {});
      card.querySelectorAll("[data-ifield]").forEach((el) => { target[el.dataset.ifield] = el.value.trim(); });
      if (Object.prototype.hasOwnProperty.call(target, "bvid")) {
        const b = extractBvid(target.bvid);
        if (b) target.bvid = b;
      }
      map[id] = target;
    });
    out.items = (state.items || []).map((it) => map[it.id] || it);
    return out;
  }

  function validate() {
    const s = collectForm();
    const missing = [];
    ["title", "fullName", "logo", "background", "footer"].forEach((k) => {
      if (!(s.site || {})[k]) missing.push("平台设置：" + k);
    });
    (s.items || []).forEach((it, i) => {
      const label = `【${colName(it.column)}】${it.title || `第 ${i + 1} 期`}`;
      if (!it.title) missing.push(label + "：标题");
      if (!it.cover) missing.push(label + "：封面图");
      if (!it.intro) missing.push(label + "：文字简介");
      else if (it.intro.length > 100) missing.push(label + "：简介超过 100 字");
      if (["renwu", "gushi", "chuanbo"].includes(it.column) && !extractBvid(it.bvid) && !it.video && !it.embed) {
        missing.push(label + "：B 站 BV 号");
      }
      if (it.column === "chuanbo" && !it.deck) missing.push(label + "：课件 PPT/PDF");
      if (it.column === "yanyi" && !it.script) missing.push(label + "：故事本 PDF");
    });
    return missing;
  }

  function persistDraft() {
    state = collectForm();
    saveJSON(DRAFT_KEY, state);
    status("已自动存为本机草稿 · " + new Date().toLocaleTimeString("zh-CN"));
  }

  /* ===== GitHub API ===== */
  function ghConfig() {
    const cfg = {
      owner: $("ghOwner").value.trim(),
      repo: $("ghRepo").value.trim(),
      branch: $("ghBranch").value.trim() || "main",
      path: $("ghPath").value.trim() || "assets/js/data.js",
      token: $("ghToken").value.trim()
    };
    gh = Object.assign({}, cfg);
    if ($("ghRemember").checked) saveJSON(GH_KEY, gh);
    else saveJSON(GH_KEY, { owner: cfg.owner, repo: cfg.repo, branch: cfg.branch, path: cfg.path });
    return cfg;
  }

  function ghHeaders(cfg, withJson) {
    const h = {
      Authorization: "Bearer " + cfg.token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
    if (withJson) h["Content-Type"] = "application/json";
    return h;
  }

  function ghApiError(res) {
    if (res.status === 401) return "Token 无效或已过期，请重新生成并填入";
    if (res.status === 403) return "权限不足或触发速率限制，请检查 Token 是否勾选 Contents: Read and write";
    if (res.status === 404) return "仓库或文件不存在，请核对用户名、仓库名与分支";
    if (res.status === 422) return "提交被拒绝（可能是 sha 冲突），请点「从 GitHub 读取」后再保存";
    return "GitHub 返回错误 " + res.status;
  }

  async function loadFromGithub() {
    const cfg = ghConfig();
    if (!cfg.owner || !cfg.repo || !cfg.token) {
      status("请先填写用户名、仓库名和 Token", "err");
      return;
    }
    status("正在从 GitHub 读取 data.js ...");
    try {
      const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${cfg.path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(cfg.branch)}`;
      const res = await fetch(url, { headers: ghHeaders(cfg, false) });
      if (!res.ok) throw new Error(ghApiError(res));
      const json = await res.json();
      state = parseDataJs(decodeBase64Utf8(json.content));
      saveJSON(DRAFT_KEY, state);
      fillAll();
      status("读取成功，已载入 GitHub 上的最新配置", "ok");
    } catch (err) {
      status("读取失败：" + err.message, "err");
    }
  }

  async function saveToGithub() {
    const cfg = ghConfig();
    if (!cfg.owner || !cfg.repo || !cfg.token) {
      status("请先填写用户名、仓库名和 Token", "err");
      return;
    }
    const missing = validate();
    if (missing.length) {
      status(`必填项未填全（${missing.length} 处），例如：${missing.slice(0, 2).join("；")}`, "err");
      return;
    }
    persistDraft();
    const content = encodeBase64Utf8(buildDataJs(state));
    const apiPath = cfg.path.split("/").map(encodeURIComponent).join("/");
    const base = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${apiPath}`;
    status("正在提交到 GitHub ...");
    try {
      const getRes = await fetch(`${base}?ref=${encodeURIComponent(cfg.branch)}`, { headers: ghHeaders(cfg, false) });
      let sha;
      if (getRes.ok) {
        sha = (await getRes.json()).sha;
      } else if (getRes.status !== 404) {
        throw new Error(ghApiError(getRes));
      }
      const body = { message: "update hongsz content via admin page", content, branch: cfg.branch };
      if (sha) body.sha = sha;
      const putRes = await fetch(base, { method: "PUT", headers: ghHeaders(cfg, true), body: JSON.stringify(body) });
      if (!putRes.ok) throw new Error(ghApiError(putRes));
      status("已提交到 GitHub！Cloudflare 约 1 分钟后自动更新前端页面", "ok");
    } catch (err) {
      status("保存失败：" + err.message, "err");
    }
  }

  /* ===== 导入 / 导出 ===== */
  function exportFile() {
    const missing = validate();
    if (missing.length) {
      status(`必填项未填全（${missing.length} 处），例如：${missing.slice(0, 2).join("；")}`, "err");
      return;
    }
    persistDraft();
    const blob = new Blob([buildDataJs(state)], { type: "text/javascript;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "data.js";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    status("已导出 data.js，请上传到仓库的 assets/js/ 目录覆盖原文件");
  }

  /* ===== 事件绑定 ===== */
  function bindEvents() {
    document.addEventListener("input", (e) => {
      if (e.target.matches("[data-site], [data-ifield]")) persistDraft();
    });
    document.addEventListener("change", (e) => {
      if (e.target.matches("[data-site], [data-ifield]")) persistDraft();
      if (e.target.id === "ghOwner" || e.target.id === "ghRepo") ghConfig();
    });

    $("columnTabs").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tab]");
      if (!btn) return;
      persistDraft();
      activeColumn = btn.dataset.tab;
      renderTabs();
      renderItems();
    });

    $("itemEditor").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      persistDraft();
      const id = btn.dataset.id;
      const idx = state.items.findIndex((it) => it.id === id);
      if (idx < 0) return;
      const inColumn = state.items.map((it, i) => it.column === activeColumn ? i : -1).filter((i) => i >= 0);
      const pos = inColumn.indexOf(idx);
      if (btn.dataset.action === "del") state.items.splice(idx, 1);
      else if (btn.dataset.action === "up" && pos > 0) {
        const a = inColumn[pos - 1], b = inColumn[pos];
        [state.items[a], state.items[b]] = [state.items[b], state.items[a]];
      } else if (btn.dataset.action === "down" && pos < inColumn.length - 1) {
        const a = inColumn[pos], b = inColumn[pos + 1];
        [state.items[a], state.items[b]] = [state.items[b], state.items[a]];
      }
      saveJSON(DRAFT_KEY, state);
      renderTabs();
      renderItems();
    });

    $("btnAddItem").addEventListener("click", () => {
      persistDraft();
      const prefixes = { renwu: "rw", gushi: "gs", chuanbo: "cb", yanyi: "yy" };
      const id = `${prefixes[activeColumn] || "it"}-${Date.now().toString(36)}`;
      const item = { id, column: activeColumn, title: "", cover: "", intro: "", date: "" };
      if (["renwu", "gushi", "chuanbo"].includes(activeColumn)) {
        Object.assign(item, { bvid: "", embed: "", duration: activeColumn === "chuanbo" ? "10:00" : "05:00" });
      }
      if (activeColumn === "chuanbo") Object.assign(item, { deckType: "pdf", deck: "", deckDownload: "" });
      if (activeColumn === "yanyi") item.script = "";
      state.items.push(item);
      saveJSON(DRAFT_KEY, state);
      renderTabs();
      renderItems();
    });

    $("btnLoad").addEventListener("click", loadFromGithub);
    $("btnSaveGithub").addEventListener("click", saveToGithub);
    $("btnSaveGithubBar").addEventListener("click", saveToGithub);
    $("btnExport").addEventListener("click", exportFile);
    $("btnImport").addEventListener("click", () => $("fileImport").click());
    $("fileImport").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          state = parseDataJs(reader.result);
          saveJSON(DRAFT_KEY, state);
          fillAll();
          status("导入成功，已载入 " + file.name);
        } catch (err) {
          status("导入失败：" + err.message, "err");
        }
      };
      reader.readAsText(file, "utf-8");
      e.target.value = "";
    });
    $("btnReset").addEventListener("click", () => {
      if (!confirm("确定恢复为初始示例内容？当前草稿会被清空。")) return;
      state = clone(DEFAULT_DATA);
      saveJSON(DRAFT_KEY, state);
      fillAll();
      status("已恢复初始示例内容");
    });
  }

  function initAuth() {
    if (sessionStorage.getItem(SESSION_KEY) === "1") {
      document.body.classList.add("authenticated");
    }
    $("loginForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const u = $("loginUser").value.trim();
      const p = $("loginPass").value;
      if (u === AUTH.username && p === AUTH.password) {
        sessionStorage.setItem(SESSION_KEY, "1");
        document.body.classList.add("authenticated");
        $("loginError").textContent = "";
        $("loginPass").value = "";
      } else {
        $("loginError").textContent = "用户名或密码错误，请重试";
        $("loginPass").focus();
        $("loginPass").select();
      }
    });
    $("btnLogout").addEventListener("click", () => {
      sessionStorage.removeItem(SESSION_KEY);
      document.body.classList.remove("authenticated");
      $("loginPass").value = "";
      $("loginError").textContent = "";
      $("loginUser").focus();
    });
  }

  fillAll();
  bindEvents();
  initAuth();
  status("就绪 · 修改会自动存为本机草稿");
})();
