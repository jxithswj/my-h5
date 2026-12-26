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
  const DEFAULT_DATA = JSON.parse(JSON.stringify(window.SITE_DATA || { profile: {}, videos: [], decks: [] }));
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

  let state = loadJSON(DRAFT_KEY) || clone(DEFAULT_DATA);
  let gh = loadJSON(GH_KEY) || { owner: "", repo: "", branch: "main", path: "assets/js/data.js" };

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
      " * 全站内容配置 —— 由 admin.html 自动生成，也可直接手动编辑。",
      " * 视频 src：assets/video/xxx.mp4 或 https:// 直链；embed：B站/腾讯视频 iframe 地址。",
      " * PPT type：pdf（推荐，放 assets/ppt/）、link（在线文档）、slides（images 图片数组）。",
      " */",
      ""
    ].join("\n");
    return header + "window.SITE_DATA = " + JSON.stringify(obj, null, 2) + ";\n";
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

  /* ===== 表单渲染 ===== */
  function setByPath(obj, path, value) {
    const parts = path.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== "object") cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }
  function getByPath(obj, path) {
    return path.split(".").reduce((o, k) => (o && o[k] != null ? o[k] : ""), obj);
  }

  function fillProfile() {
    const p = state.profile || {};
    document.querySelectorAll("[data-profile]").forEach((el) => {
      const path = el.dataset.profile;
      if (path === "tags") {
        el.value = Array.isArray(p.tags) ? p.tags.join("，") : "";
      } else {
        el.value = getByPath(p, path);
      }
    });
    const extra = Object.entries(p.contact || {}).find(([k]) => !["email", "github"].includes(k));
    if (extra) {
      const labelEl = document.querySelector('[data-profile="contact.extraLabel"]');
      const urlEl = document.querySelector('[data-profile="contact.extraUrl"]');
      if (labelEl && urlEl) { labelEl.value = extra[0]; urlEl.value = extra[1]; }
    }
  }

  const VIDEO_FIELDS = [
    ["title", "标题", "text"], ["category", "分类", "text"], ["date", "日期", "text"],
    ["duration", "时长", "text"], ["desc", "简介", "textarea"], ["cover", "封面路径", "text"],
    ["src", "MP4 路径 / 直链", "text"], ["embed", "平台嵌入 iframe 链接", "text"]
  ];
  const DECK_FIELDS = [
    ["title", "标题", "text"], ["type", "展示方式", "select"], ["date", "日期", "text"],
    ["pages", "页数", "number"], ["desc", "简介", "textarea"], ["src", "PDF / 在线文档地址", "text"],
    ["images", "图片路径（slides 模式，逗号分隔）", "text"], ["download", "下载地址（可选）", "text"]
  ];

  function fieldHTML(prefix, index, key, label, type, value) {
    const attr = `data-${prefix}field="${key}" data-index="${index}"`;
    let control;
    if (type === "textarea") {
      control = `<textarea ${attr} rows="2">${esc(value)}</textarea>`;
    } else if (type === "select") {
      const opts = [["pdf", "PDF 嵌入（推荐）"], ["link", "在线文档链接"], ["slides", "图片逐页翻页"]];
      control = `<select ${attr}>${opts.map(([v, t]) =>
        `<option value="${v}" ${v === value ? "selected" : ""}>${t}</option>`).join("")}</select>`;
    } else {
      control = `<input ${attr} type="${type}" value="${esc(value)}">`;
    }
    return `<label class="field"><span>${esc(label)}</span>${control}</label>`;
  }

  function renderEditors() {
    const videos = state.videos || [];
    $("videoEditor").innerHTML = videos.length ? videos.map((v, i) => `
      <div class="editor-card" data-vindex="${i}">
        <div class="editor-card-head">
          <span class="editor-card-title">视频 ${String(i + 1).padStart(2, "0")} · ${esc(v.title || "未命名")}</span>
          <div class="editor-card-tools">
            <button class="mini-btn" type="button" data-action="v-up" data-index="${i}">↑</button>
            <button class="mini-btn" type="button" data-action="v-down" data-index="${i}">↓</button>
            <button class="mini-btn danger" type="button" data-action="v-del" data-index="${i}">删除</button>
          </div>
        </div>
        <div class="form-grid">${VIDEO_FIELDS.map(([k, l, t]) => fieldHTML("v", i, k, l, t, v[k] || "")).join("")}</div>
      </div>`).join("") : '<div class="editor-empty">还没有视频，点右上角「+ 添加视频」</div>';

    const decks = state.decks || [];
    $("deckEditor").innerHTML = decks.length ? decks.map((d, i) => `
      <div class="editor-card" data-dindex="${i}">
        <div class="editor-card-head">
          <span class="editor-card-title">PPT ${String(i + 1).padStart(2, "0")} · ${esc(d.title || "未命名")}</span>
          <div class="editor-card-tools">
            <button class="mini-btn" type="button" data-action="d-up" data-index="${i}">↑</button>
            <button class="mini-btn" type="button" data-action="d-down" data-index="${i}">↓</button>
            <button class="mini-btn danger" type="button" data-action="d-del" data-index="${i}">删除</button>
          </div>
        </div>
        <div class="form-grid">${DECK_FIELDS.map(([k, l, t]) =>
          fieldHTML("d", i, k, l, t, k === "images" && Array.isArray(d.images) ? d.images.join("，") : (d[k] || ""))).join("")}</div>
      </div>`).join("") : '<div class="editor-empty">还没有 PPT，点右上角「+ 添加 PPT」</div>';
  }

  function fillAll() {
    fillProfile();
    renderEditors();
    $("ghOwner").value = gh.owner || "";
    $("ghRepo").value = gh.repo || "";
    $("ghBranch").value = gh.branch || "main";
    $("ghPath").value = gh.path || "assets/js/data.js";
    $("ghToken").value = gh.token || "";
  }

  /* ===== 从表单收集数据 ===== */
  function collectForm() {
    const out = clone(state);
    out.profile = Object.assign({}, out.profile);
    document.querySelectorAll("[data-profile]").forEach((el) => {
      const path = el.dataset.profile;
      if (path === "tags") {
        out.profile.tags = el.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
      } else {
        setByPath(out.profile, path, el.value.trim());
      }
    });
    const label = (out.profile.contact && out.profile.contact.extraLabel) || "";
    const url = (out.profile.contact && out.profile.contact.extraUrl) || "";
    if (out.profile.contact) {
      delete out.profile.contact.extraLabel;
      delete out.profile.contact.extraUrl;
      if (label && url) out.profile.contact[label] = url;
    }

    const videos = [];
    document.querySelectorAll("[data-vindex]").forEach((card) => {
      const v = {};
      card.querySelectorAll("[data-vfield]").forEach((el) => { v[el.dataset.vfield] = el.value.trim(); });
      videos.push(v);
    });
    out.videos = videos;

    const decks = [];
    document.querySelectorAll("[data-dindex]").forEach((card) => {
      const d = {};
      card.querySelectorAll("[data-dfield]").forEach((el) => {
        const key = el.dataset.dfield;
        const val = el.value.trim();
        if (key === "pages") d.pages = val ? Number(val) : undefined;
        else if (key === "images") d.images = val.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
        else d[key] = val;
      });
      decks.push(d);
    });
    out.decks = decks;
    return out;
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
      const parsed = parseDataJs(decodeBase64Utf8(json.content));
      state = parsed;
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
      const body = {
        message: "update site content via admin page",
        content: content,
        branch: cfg.branch
      };
      if (sha) body.sha = sha;
      const putRes = await fetch(base, {
        method: "PUT",
        headers: ghHeaders(cfg, true),
        body: JSON.stringify(body)
      });
      if (!putRes.ok) throw new Error(ghApiError(putRes));
      status("已提交到 GitHub！Cloudflare Pages 约 1 分钟后自动更新前端页面", "ok");
    } catch (err) {
      status("保存失败：" + err.message, "err");
    }
  }

  /* ===== 导入 / 导出 ===== */
  function exportFile() {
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
      if (e.target.matches("[data-profile], [data-vfield], [data-dfield]")) persistDraft();
    });
    document.addEventListener("change", (e) => {
      if (e.target.matches("[data-profile], [data-vfield], [data-dfield]")) persistDraft();
      if (e.target.id === "ghOwner" || e.target.id === "ghRepo") ghConfig();
    });

    function move(list, from, to) {
      if (to < 0 || to >= list.length) return;
      const [item] = list.splice(from, 1);
      list.splice(to, 0, item);
    }
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      persistDraft();
      const i = Number(btn.dataset.index);
      const action = btn.dataset.action;
      if (action === "v-del") state.videos.splice(i, 1);
      else if (action === "v-up") move(state.videos, i, i - 1);
      else if (action === "v-down") move(state.videos, i, i + 1);
      else if (action === "d-del") state.decks.splice(i, 1);
      else if (action === "d-up") move(state.decks, i, i - 1);
      else if (action === "d-down") move(state.decks, i, i + 1);
      saveJSON(DRAFT_KEY, state);
      renderEditors();
    });

    $("btnAddVideo").addEventListener("click", () => {
      persistDraft();
      state.videos.push({ title: "新视频作品", desc: "", category: "", date: "", duration: "", cover: "", src: "", embed: "" });
      saveJSON(DRAFT_KEY, state);
      renderEditors();
    });
    $("btnAddDeck").addEventListener("click", () => {
      persistDraft();
      state.decks.push({ title: "新演示文稿", desc: "", type: "pdf", date: "", pages: 0, src: "", download: "", cover: "", images: [] });
      saveJSON(DRAFT_KEY, state);
      renderEditors();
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

    $("themeBtn").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("h5-theme", next);
      document.querySelector('meta[name="theme-color"]').setAttribute("content", next === "dark" ? "#111317" : "#f6f4f0");
    });
  }

  function initTheme() {
    const saved = localStorage.getItem("h5-theme");
    if (saved === "dark" || saved === "light") document.documentElement.dataset.theme = saved;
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

  initTheme();
  fillAll();
  bindEvents();
  initAuth();
  status("就绪 · 修改会自动存为本机草稿");
})();
