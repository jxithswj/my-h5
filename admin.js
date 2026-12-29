(function () {
  "use strict";

  // ===== 管理员账号：改成你自己的用户名和密码 =====
  const AUTH = {
    username: "admin",
    password: "123456"
  };
  const SESSION_KEY = "h5-admin-auth";

  // ===== GitHub 仓库固定配置（只填写 Token，其余默认） =====
  const GH_DEFAULT = {
    owner: "jxithswj",
    repo: "my-h5",
    branch: "main",
    path: "assets/js/data.js"
  };
  const UPLOAD_LIMITS = {
    image: 2 * 1024 * 1024,   // 封面图/Logo/背景 ≤2MB（超出自动压缩到 800px）
    pdf: 25 * 1024 * 1024     // 课件/故事本 PDF ≤25MB
  };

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
  let gh = Object.assign({}, GH_DEFAULT, loadJSON(GH_KEY) || {});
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
      " * 视频：只填 B 站 BV 号或视频链接（后台自动提取 BV 号），站内 iframe 播放",
      " * 图片：assets/img/cover/、assets/img/（后台可直接上传）；课件/故事本 PDF：assets/ppt/",
      " * 评论：Cloudflare D1 数据库，通过 /api/comments 读写",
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

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
      reader.onerror = () => reject(new Error("读取文件失败"));
      reader.readAsDataURL(blob);
    });
  }

  /* ===== 表单字段定义（第 5 项为上传类型） ===== */
  const BASE_FIELDS = [
    ["title", "标题（必填）", "text", true],
    ["cover", "封面图路径（必填，16:9 ≤2MB）", "text", true, "image"],
    ["intro", "文字简介（必填，100 字以内）", "textarea", true]
  ];
  const VIDEO_FIELDS = [
    ["bvid", "B 站 BV 号或视频链接（必填，自动提取 BV 号）", "text", true],
    ["duration", "时长（如 05:00 / 10:00）", "text", false],
    ["date", "发布日期", "text", false]
  ];
  const FIELDS = {
    renwu: BASE_FIELDS.concat(VIDEO_FIELDS),
    gushi: BASE_FIELDS.concat(VIDEO_FIELDS),
    chuanbo: BASE_FIELDS.concat([
      ["bvid", "B 站 BV 号或视频链接（必填，自动提取 BV 号）", "text", true],
      ["duration", "时长（建议 10:00）", "text", false],
      ["deckType", "课件类型", "select", false],
      ["deck", "PPT / PDF 路径（必填，assets/ppt/ 或点右侧上传）", "text", true, "pdf"],
      ["deckDownload", "课件下载地址覆盖（可选）", "text", false],
      ["date", "发布日期", "text", false]
    ]),
    yanyi: BASE_FIELDS.concat([
      ["script", "故事本 PDF 路径（必填，约 20000 字）", "text", true, "pdf"],
      ["date", "发布日期", "text", false],
      ["download", "故事本下载地址覆盖（可选）", "text", false]
    ])
  };

  const PLACEHOLDERS = {
    cover: "assets/img/cover/xxx.jpg（或点右侧上传）",
    bvid: "BV1xx411c7mD 或 https://www.bilibili.com/video/BV...",
    deck: "assets/ppt/xxx.pdf（或点右侧上传）",
    script: "assets/ppt/xxx.pdf（或点右侧上传）"
  };
  const ACCEPT = { image: "image/*", pdf: "application/pdf,.pdf" };

  function fieldHTML(key, label, type, value, required, uploadKind, itemId) {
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
    if (uploadKind) {
      control = `<div class="field-upload">${control}
        <button class="upload-btn" type="button" data-upload="${key}" data-upload-kind="${uploadKind}" data-item="${esc(itemId)}">↑ 上传</button>
        <input type="file" accept="${ACCEPT[uploadKind]}" hidden data-upload-input="${key}" data-upload-kind="${uploadKind}" data-item="${esc(itemId)}">
      </div>`;
    }
    return `<label class="field"><span>${esc(label)}${required ? ' <span class="required-mark">*</span>' : ""}</span>${control}</label>`;
  }

  // 给平台设置里的 Logo / 背景图也加上直接上传按钮
  function decorateSiteUploads() {
    ["logo", "background"].forEach((key) => {
      const input = document.querySelector(`[data-site="${key}"]`);
      if (!input || input.closest(".field-upload")) return;
      const wrap = document.createElement("div");
      wrap.className = "field-upload";
      input.parentNode.insertBefore(wrap, input);
      wrap.appendChild(input);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "upload-btn";
      btn.textContent = "↑ 上传";
      btn.dataset.upload = key;
      btn.dataset.uploadKind = "image";
      btn.dataset.siteUpload = key;
      wrap.appendChild(btn);
      const fi = document.createElement("input");
      fi.type = "file";
      fi.accept = "image/*";
      fi.hidden = true;
      fi.dataset.uploadInput = key;
      fi.dataset.uploadKind = "image";
      fi.dataset.siteUpload = key;
      wrap.appendChild(fi);
    });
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
        <div class="form-grid">${fields.map(([k, l, t, req, kind]) => fieldHTML(k, l, t, it[k] || "", req, kind, it.id)).join("")}</div>
      </div>`).join("")
      : `<div class="editor-empty">【${esc(colName(activeColumn))}】暂无内容，点右上角「+ 添加本期内容」手动新增</div>`;
  }

  function fillAll() {
    const s = state.site || {};
    document.querySelectorAll("[data-site]").forEach((el) => { el.value = s[el.dataset.site] || ""; });
    decorateSiteUploads();
    renderTabs();
    renderItems();
    $("ghOwner").value = GH_DEFAULT.owner;
    $("ghRepo").value = GH_DEFAULT.repo;
    $("ghBranch").value = GH_DEFAULT.branch;
    $("ghPath").value = GH_DEFAULT.path;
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
      if (["renwu", "gushi", "chuanbo"].includes(it.column) && !extractBvid(it.bvid)) {
        missing.push(label + "：B 站 BV 号或视频链接");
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
    const cfg = Object.assign({}, GH_DEFAULT, { token: $("ghToken").value.trim() });
    gh = Object.assign({}, cfg);
    if ($("ghRemember").checked) saveJSON(GH_KEY, gh);
    else saveJSON(GH_KEY, Object.assign({}, GH_DEFAULT));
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

  /* ===== 本地文件直传到 GitHub 仓库 ===== */
  async function compressImage(file) {
    if (file.size <= UPLOAD_LIMITS.image) {
      return { blob: file, ext: (file.name.split(".").pop() || "jpg").toLowerCase() };
    }
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 800 / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    return { blob, ext: "jpg" };
  }

  async function uploadAsset(file, kind, itemId, siteKey, targetInput) {
    const cfg = ghConfig();
    if (!cfg.token) {
      status("请先在上方填入 Personal Access Token，再上传文件", "err");
      return;
    }
    const labels = { image: "图片", pdf: "PDF" };
    if (kind === "pdf" && file.size > UPLOAD_LIMITS.pdf) {
      status(`PDF 超过 25MB（当前 ${(file.size / 1048576).toFixed(1)}MB），请先在电脑上压缩`, "err");
      return;
    }
    status(`正在上传${labels[kind]}「${file.name}」到 GitHub ...`);
    try {
      let blob = file, ext = (file.name.split(".").pop() || "bin").toLowerCase();
      if (kind === "image") {
        const r = await compressImage(file);
        blob = r.blob; ext = r.ext;
      }
      if (blob.size > UPLOAD_LIMITS[kind]) {
        status(`${labels[kind]}压缩后仍超过上限，请缩小文件后重试`, "err");
        return;
      }
      const safeId = String(itemId || siteKey || "site").replace(/[^a-zA-Z0-9_-]/g, "");
      const filename = `${safeId}-${Date.now().toString(36)}.${ext}`;
      const folder = kind === "image" ? (siteKey ? "assets/img" : "assets/img/cover") : "assets/ppt";
      const repoPath = `${folder}/${filename}`;
      const apiPath = repoPath.split("/").map(encodeURIComponent).join("/");
      const base = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${apiPath}`;
      const body = {
        message: `upload ${labels[kind]} via admin: ${filename}`,
        content: await blobToBase64(blob),
        branch: cfg.branch
      };
      const res = await fetch(base, { method: "PUT", headers: ghHeaders(cfg, true), body: JSON.stringify(body) });
      if (!res.ok) throw new Error(ghApiError(res));
      targetInput.value = repoPath;
      persistDraft();
      status(`已上传 ${repoPath}，Cloudflare 约 1 分钟后生效`, "ok");
    } catch (err) {
      status("上传失败：" + err.message, "err");
    }
  }

  async function loadFromGithub() {
    const cfg = ghConfig();
    if (!cfg.token) {
      status("请先填写 Personal Access Token", "err");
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

  async function putGithubText(cfg, repoPath, text, message) {
    const apiPath = repoPath.split("/").map(encodeURIComponent).join("/");
    const base = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${apiPath}`;
    const getRes = await fetch(`${base}?ref=${encodeURIComponent(cfg.branch)}`, { headers: ghHeaders(cfg, false) });
    let sha;
    if (getRes.ok) {
      sha = (await getRes.json()).sha;
    } else if (getRes.status !== 404) {
      throw new Error(ghApiError(getRes));
    }
    const body = { message, content: encodeBase64Utf8(text), branch: cfg.branch };
    if (sha) body.sha = sha;
    const putRes = await fetch(base, { method: "PUT", headers: ghHeaders(cfg, true), body: JSON.stringify(body) });
    if (!putRes.ok) throw new Error(ghApiError(putRes));
  }

  async function saveToGithub() {
    const cfg = ghConfig();
    if (!cfg.token) {
      status("请先填写 Personal Access Token", "err");
      return;
    }
    const missing = validate();
    if (missing.length) {
      status(`必填项未填全（${missing.length} 处），例如：${missing.slice(0, 2).join("；")}`, "err");
      return;
    }
    persistDraft();
    status("正在提交到 GitHub ...");
    try {
      await putGithubText(cfg, cfg.path, buildDataJs(state), "update hongsz content via admin page");
      // 同步一份标准 JSON，供换平台或重构 HTML 时直接对接，字段与 data.js 完全一致
      try {
        await putGithubText(cfg, "content.json", JSON.stringify(state, null, 2) + "\n", "sync content.json via admin page");
      } catch (err) {
        status("data.js 已保存，但 content.json 同步失败：" + err.message, "err");
        return;
      }
      status("已提交到 GitHub（data.js + content.json）！Cloudflare 约 1 分钟后自动更新前端页面", "ok");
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
      if (e.target.matches("[data-upload-input]")) {
        const file = e.target.files && e.target.files[0];
        const key = e.target.dataset.uploadInput;
        const kind = e.target.dataset.uploadKind;
        const itemId = e.target.dataset.item;
        const siteKey = e.target.dataset.siteUpload;
        const card = e.target.closest("[data-item-id]");
        const target = siteKey ? document.querySelector(`[data-site="${key}"]`)
          : (card && card.querySelector(`[data-ifield="${key}"]`));
        if (file && target) uploadAsset(file, kind, itemId, siteKey, target);
        e.target.value = "";
      }
    });
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-upload]");
      if (!btn) return;
      const wrap = btn.closest(".field-upload");
      const fi = wrap && wrap.querySelector("[data-upload-input]");
      if (fi) fi.click();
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
        Object.assign(item, { bvid: "", duration: activeColumn === "chuanbo" ? "10:00" : "05:00" });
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
      if (!confirm("确定恢复为默认空配置？当前草稿会被清空。")) return;
      state = clone(DEFAULT_DATA);
      saveJSON(DRAFT_KEY, state);
      fillAll();
      status("已恢复默认配置（内容为空，点「+ 添加本期内容」开始新增）");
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
  status("就绪 · 仓库配置已默认填好，只需填写 Token");
})();
