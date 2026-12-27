(function () {
  "use strict";

  const data = window.SITE_DATA || { site: {}, columns: [], items: [] };
  const site = data.site || {};
  const columns = Array.isArray(data.columns) ? data.columns : [];
  const items = Array.isArray(data.items) ? data.items : [];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
  const brief = (s, n) => {
    const t = String(s || "").trim();
    return t.length > (n || 20) ? t.slice(0, n || 20) + "…" : t;
  };
  const colOf = (key) => columns.find((c) => c.key === key) || { key, name: key };
  const itemsOf = (key) => items.filter((it) => it.column === key);
  const itemOf = (id) => items.find((it) => it.id === id);
  const linkOf = (it) => it.column === "yanyi" ? `#/script/${encodeURIComponent(it.id)}` : `#/detail/${encodeURIComponent(it.id)}`;
  const coverStyle = (cover) => cover ? `style="background-image:url('${esc(cover)}')"` : "";
  const isWeChat = () => /MicroMessenger/i.test(navigator.userAgent || "");

  // 从 BV 号、B 站视频页链接或嵌入代码中提取纯 BV 号
  function parseBvid(raw) {
    const m = String(raw || "").match(/BV[0-9A-Za-z]{10}/);
    return m ? m[0] : "";
  }
  // B 站官方播放器模板，BV 号作为变量；全程 https 避免混合内容
  function bilibiliEmbed(bvid) {
    return `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(bvid)}&page=1&high_quality=1&danmaku=0&autoplay=0`;
  }

  /* ===== 顶栏与页脚 ===== */
  function renderShell() {
    document.title = site.fullName || "红声无界数字平台";
    if (site.logo) $("brandLogo").src = site.logo;
    $("brandTitle").textContent = site.title || "红声无界";
    $("footerText").textContent = `${site.footer || "红声无界数字平台"} · © ${new Date().getFullYear()}`;
    $("mainNav").innerHTML = columns.map((c) =>
      `<a class="nav-link" href="#/column/${encodeURIComponent(c.key)}" data-col="${esc(c.key)}">${esc(c.name)}</a>`
    ).join("");
  }

  function highlightNav(key) {
    document.querySelectorAll(".nav-link").forEach((a) => {
      a.classList.toggle("active", a.dataset.col === key);
    });
  }

  /* ===== 首页 ===== */
  function renderHome() {
    highlightNav("");
    const bg = site.background ? `<div class="hero-bg" style="background-image:url('${esc(site.background)}')"></div>` : '<div class="hero-bg"></div>';
    const cards = columns.map((c) => {
      const list = itemsOf(c.key);
      const latest = list[0];
      return `<a class="column-card" href="#/column/${encodeURIComponent(c.key)}">
        <div class="column-card-top">
          <div class="column-card-info">
            <h2 class="column-name">【${esc(c.name)}】</h2>
            <p class="column-subtitle">${esc(c.subtitle || "")}</p>
          </div>
        </div>
        <div class="column-latest">
          <div class="column-thumb" ${coverStyle(latest && latest.cover)}>${latest && latest.cover ? "" : esc(c.name)}</div>
          <div class="column-latest-text">
            <div class="column-latest-label">最新一期</div>
            <div class="column-latest-title">${esc(latest ? brief(latest.title, 20) : "暂无内容")}</div>
            <div class="column-latest-intro">${esc(latest ? brief(latest.intro, 20) : (c.desc || ""))}</div>
          </div>
        </div>
        <div class="column-card-footer"><span>${esc(c.desc || "")}</span><span>共 ${list.length} 期 →</span></div>
      </a>`;
    }).join("");

    $("app").innerHTML = `
      <section class="home-hero">${bg}<div class="hero-mask"></div>
        <div class="container hero-inner">
          <p class="eyebrow">RED VOICE · BOUNDLESS</p>
          <h1 class="hero-title">${esc(site.title || "红声无界")}</h1>
          <p class="hero-subtitle">${esc(site.fullName || "红声无界数字平台")}</p>
          <p class="hero-desc">以人物、故事、传播、演绎四个专栏，让红色记忆看得见、听得见、传得开。</p>
          <div class="hero-meta"><span><strong>${columns.length}</strong>个专栏</span><span><strong>${items.length}</strong>期内容</span></div>
        </div>
      </section>
      <section class="home-columns"><div class="container"><div class="column-grid">${cards}</div></div></section>`;
  }

  /* ===== 专栏瀑布流列表 ===== */
  function masonryCard(it, badge) {
    return `<a class="masonry-item" href="${linkOf(it)}">
      <div class="masonry-cover" ${coverStyle(it.cover)}>${it.cover ? "" : esc(colOf(it.column).name)}
        <span class="masonry-badge">${esc(badge || colOf(it.column).name)}</span>
      </div>
      <div class="masonry-body">
        <div class="masonry-title">${esc(it.title)}</div>
        <p class="masonry-intro">${esc(brief(it.intro, 20))}</p>
        <div class="masonry-meta"><span>${esc(it.date || "")}</span><span>${esc(it.duration || (it.column === "yanyi" ? "故事本 PDF" : ""))}</span></div>
      </div>
    </a>`;
  }

  function renderColumn(key) {
    const c = colOf(key);
    highlightNav(key);
    const list = itemsOf(key);
    $("app").innerHTML = `<section class="page"><div class="container">
      <div class="page-head">
        <div><p class="page-kicker">COLUMN / ${esc(c.name)}</p><h1 class="page-title">【${esc(c.name)}】</h1>
          <p class="page-desc">${esc(c.subtitle || "")} · ${esc(c.desc || "")}</p></div>
        <span class="page-count">${list.length} 期</span>
      </div>
      ${list.length ? `<div class="masonry">${list.map((it) => masonryCard(it)).join("")}</div>`
        : '<div class="empty-state">该专栏暂无内容，管理员可在后台发布。</div>'}
    </div></section>`;
  }

  /* ===== 搜索结果 ===== */
  function renderSearch(q) {
    highlightNav("");
    const kw = String(q || "").trim().toLowerCase();
    const hits = kw ? items.filter((it) => String(it.title || "").toLowerCase().includes(kw)) : [];
    $("app").innerHTML = `<section class="page"><div class="container">
      <div class="breadcrumb"><a href="#/">首页</a> / 全局搜索</div>
      <div class="page-head">
        <div><p class="page-kicker">SEARCH</p><h1 class="page-title">搜索「${esc(q || "")}」</h1>
          <p class="page-desc">在所有专栏的内容标题中检索</p></div>
        <span class="page-count">${hits.length} 条结果</span>
      </div>
      ${hits.length ? `<div class="masonry">${hits.map((it) => masonryCard(it, colOf(it.column).name)).join("")}</div>`
        : '<div class="empty-state">没有搜到匹配的内容标题，换个关键词试试。</div>'}
    </div></section>`;
  }

  /* ===== 内容页（人物 / 故事 / 传播） ===== */
  function videoHTML(it) {
    const bvid = parseBvid(it.bvid) || (it.embed ? parseBvid(it.embed) : "");
    if (bvid) {
      return `<iframe src="${esc(bilibiliEmbed(bvid))}" title="${esc(it.title)}" scrolling="no" border="0" frameborder="no" framespacing="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen="true"></iframe>`;
    }
    if (it.embed) {
      return `<iframe src="${esc(it.embed)}" title="${esc(it.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    }
    if (it.video) {
      const poster = it.cover ? ` poster="${esc(it.cover)}"` : "";
      return `<video controls playsinline preload="metadata"${poster}><source src="${esc(it.video)}" type="video/mp4">浏览器不支持播放，请下载观看。</video>`;
    }
    return `<div class="player-placeholder"><div class="play-ring">▶</div>
      <h4>视频待登记</h4><p>管理员在后台填写 B 站 BV 号后即可播放</p></div>`;
  }

  function deckHTML(it) {
    const src = it.deck || "";
    if (!src) {
      return `<div class="player-placeholder"><h4>课件待上传</h4><p>可上传 PDF 或在线文档链接</p></div>`;
    }
    const iframeSrc = it.deckType === "pdf" && !src.includes("#") ? `${src}#toolbar=0&navpanes=0&view=FitH` : src;
    return `<iframe src="${esc(iframeSrc)}" title="${esc(it.title)} 课件" loading="lazy"></iframe>`;
  }

  function downloadBtn(label, src) {
    if (!src) return `<button class="btn btn-outline btn-sm" type="button" disabled>${esc(label)}（待上传）</button>`;
    return `<a class="btn btn-ghost btn-sm" href="${esc(src)}" download>↓ ${esc(label)}</a>`;
  }

  function externalBtn(label, href) {
    return `<a class="btn btn-ghost btn-sm" href="${esc(href)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label)}</a>`;
  }

  function renderDetail(id) {
    const it = itemOf(id);
    if (!it) { renderNotFound(); return; }
    const c = colOf(it.column);
    highlightNav(it.column);
    const bvid = parseBvid(it.bvid) || (it.embed ? parseBvid(it.embed) : "");
    const videoSrc = it.download || it.video;
    const deckSrc = it.deckDownload || it.deck;
    const canShare = it.column !== "yanyi";

    const downloadActions = [];
    if (it.column === "renwu" || it.column === "gushi" || it.column === "chuanbo") {
      if (bvid) {
        downloadActions.push(externalBtn("在 B 站观看", `https://www.bilibili.com/video/${bvid}`));
      } else if (videoSrc) {
        downloadActions.push(downloadBtn("下载视频", videoSrc));
      } else {
        downloadActions.push('<button class="btn btn-outline btn-sm" type="button" disabled>视频待登记</button>');
      }
    }
    if (it.column === "chuanbo") {
      downloadActions.push(downloadBtn("下载 PPT / PDF", deckSrc));
    }
    const wechatTip = isWeChat() && bvid
      ? '<div class="wechat-tip">微信内若播放器无法加载，请点右上角 ··· → 在浏览器中打开</div>'
      : "";

    $("app").innerHTML = `<section class="page"><div class="container">
      <div class="breadcrumb"><a href="#/">首页</a> / <a href="#/column/${encodeURIComponent(it.column)}">【${esc(c.name)}】</a> / 内容页</div>
      <div class="detail-layout">
        <div class="detail-main">
          <div class="player-wrap">${videoHTML(it)}${wechatTip}</div>
          <div class="detail-body">
            <div class="detail-tags"><span class="tag">【${esc(c.name)}】</span>${it.duration ? `<span class="tag">${esc(it.duration)}</span>` : ""}${it.date ? `<span class="tag">${esc(it.date)}</span>` : ""}</div>
            <h1 class="detail-title">${esc(it.title)}</h1>
            <p class="detail-intro">${esc(it.intro || "")}</p>
            <div class="detail-actions">
              ${downloadActions.join("")}
              ${canShare ? '<button class="btn btn-primary btn-sm" type="button" data-share>↗ 转发至微信</button>' : ""}
            </div>
            ${it.column === "chuanbo" ? `<div class="deck-box"><div class="deck-box-title">配套课件（PPT / PDF）</div><div class="deck-frame">${deckHTML(it)}</div></div>` : ""}
          </div>
        </div>
        <aside class="comment-section">
          <h2 class="comment-title">评论与回复</h2>
          ${commentHTML(it.id)}
        </aside>
      </div>
    </div></section>`;
    bindComments(it.id);
  }

  /* ===== 故事本详情页（演绎） ===== */
  function renderScript(id) {
    const it = itemOf(id);
    if (!it) { renderNotFound(); return; }
    highlightNav("yanyi");
    const src = it.script || "";
    const iframeSrc = src && !src.includes("#") ? `${src}#toolbar=0&navpanes=0&view=FitH` : src;
    $("app").innerHTML = `<section class="page"><div class="container">
      <div class="breadcrumb"><a href="#/">首页</a> / <a href="#/column/yanyi">【演绎】</a> / 故事本详情页</div>
      <div class="page-head">
        <div><p class="page-kicker">SCRIPT / 演绎故事本</p><h1 class="page-title">${esc(it.title)}</h1>
          <p class="page-desc">${esc(it.intro || "")}</p></div>
        ${it.date ? `<span class="page-count">${esc(it.date)}</span>` : ""}
      </div>
      <div class="detail-layout">
        <div class="detail-main">
          <div class="detail-body">
            <div class="detail-actions" style="margin-top:0;padding-top:0;border-top:0">
              ${downloadBtn("下载故事本 PDF", it.download || it.script)}
            </div>
            <div class="deck-box"><div class="deck-box-title">故事本全文（PDF）</div>
              <div class="script-frame">${src ? `<iframe src="${esc(iframeSrc)}" title="${esc(it.title)} 故事本" loading="lazy"></iframe>`
                : '<div class="player-placeholder"><h4>故事本待上传</h4><p>管理员上传约 20000 字 PDF 后可在线阅读</p></div>'}</div>
            </div>
          </div>
        </div>
        <aside class="comment-section">
          <h2 class="comment-title">评论与回复</h2>
          ${commentHTML(it.id)}
        </aside>
      </div>
    </div></section>`;
    bindComments(it.id);
  }

  function renderNotFound() {
    highlightNav("");
    $("app").innerHTML = `<section class="page"><div class="container"><div class="empty-state">内容不存在或已删除。<br><a href="#/" class="btn btn-primary btn-sm" style="margin-top:14px">返回首页</a></div></div></section>`;
  }

  /* ===== 评论、回复、删除（本机存储演示） ===== */
  const commentKey = (id) => `hongsz-comments-${id}`;
  function readComments(id) {
    try { return JSON.parse(localStorage.getItem(commentKey(id)) || "[]"); } catch (_) { return []; }
  }
  function writeComments(id, list) {
    try { localStorage.setItem(commentKey(id), JSON.stringify(list)); } catch (_) {}
  }
  function commentHTML(id) {
    const list = readComments(id);
    return `<form class="comment-form" data-comment-form>
        <textarea name="text" placeholder="写下你的评论…" required maxlength="500"></textarea>
        <div class="comment-form-row"><button class="btn btn-primary btn-sm" type="submit">发表评论</button></div>
      </form>
      <div class="comment-list" data-comment-list></div>
      <p class="modal-tip" style="text-align:left;margin-top:12px">评论保存在当前浏览器，跨设备同步需接入数据库。</p>`;
  }
  function renderCommentList(root, id, list) {
    const box = root.querySelector("[data-comment-list]");
    if (!list.length) { box.innerHTML = '<p style="font-size:13px;color:var(--text-3)">还没有评论，来说第一句吧。</p>'; return; }
    box.innerHTML = list.map((c) => `
      <div class="comment-item${c.replyTo ? " reply" : ""}" data-id="${esc(c.id)}">
        <div class="comment-head"><span class="comment-author">${esc(c.author || "访客")}${c.replyTo ? " · 回复" : ""}</span><span>${esc(c.time || "")}</span></div>
        <p class="comment-text">${esc(c.text)}</p>
        <div class="comment-ops">
          <button type="button" data-reply="${esc(c.id)}">回复</button>
          <button type="button" data-del="${esc(c.id)}">删除评论</button>
        </div>
        <form class="reply-form" data-reply-form="${esc(c.id)}">
          <input type="text" placeholder="回复 ${esc(c.author || "访客")}…" required maxlength="300">
          <button class="btn btn-primary btn-sm" type="submit">发送</button>
        </form>
      </div>`).join("");
  }
  function bindComments(id) {
    const root = $("app");
    const list = readComments(id);
    renderCommentList(root, id, list);
    const form = root.querySelector("[data-comment-form]");
    if (form) form.addEventListener("submit", (e) => {
      e.preventDefault();
      const ta = form.querySelector("textarea");
      const text = ta.value.trim();
      if (!text) return;
      list.unshift({ id: "c" + Date.now(), author: "访客", text, time: new Date().toLocaleString("zh-CN"), replyTo: "" });
      writeComments(id, list);
      ta.value = "";
      renderCommentList(root, id, list);
    });
    root.querySelectorAll("[data-reply]").forEach((btn) => btn.addEventListener("click", () => {
      const f = root.querySelector(`[data-reply-form="${btn.dataset.reply}"]`);
      if (f) { f.classList.toggle("open"); f.querySelector("input").focus(); }
    }));
    root.querySelectorAll("[data-reply-form]").forEach((f) => f.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = f.querySelector("input");
      const text = input.value.trim();
      if (!text) return;
      const parent = list.find((c) => c.id === f.dataset.replyForm);
      list.unshift({ id: "c" + Date.now(), author: "访客", text, time: new Date().toLocaleString("zh-CN"), replyTo: parent ? (parent.author || "访客") : "" });
      writeComments(id, list);
      renderCommentList(root, id, list);
    }));
    root.querySelectorAll("[data-del]").forEach((btn) => btn.addEventListener("click", () => {
      const next = readComments(id).filter((c) => c.id !== btn.dataset.del);
      writeComments(id, next);
      renderCommentList(root, id, next);
    }));
  }

  /* ===== 路由 ===== */
  function renderRoute() {
    const hash = decodeURIComponent(location.hash || "#/");
    const parts = hash.replace(/^#\/?/, "").split("/");
    if (!parts[0]) renderHome();
    else if (parts[0] === "column" && parts[1]) renderColumn(parts[1]);
    else if (parts[0] === "detail" && parts[1]) renderDetail(parts[1]);
    else if (parts[0] === "script" && parts[1]) renderScript(parts[1]);
    else if (parts[0] === "search") renderSearch(parts.slice(1).join("/"));
    else renderHome();
    window.scrollTo(0, 0);
  }

  function initShare() {
    $("searchForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const q = $("searchInput").value.trim();
      location.hash = q ? `#/search/${encodeURIComponent(q)}` : "#/";
    });
    $("btnCloseShare").addEventListener("click", () => { $("shareModal").hidden = true; });
    $("shareModal").addEventListener("click", (e) => { if (e.target.id === "shareModal") $("shareModal").hidden = true; });
    $("btnCopyLink").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        $("copyTip").textContent = "链接已复制，可粘贴发送给好友";
      } catch (_) {
        $("copyTip").textContent = "请手动复制地址栏链接转发";
      }
    });
    $("app").addEventListener("click", (e) => {
      if (e.target.closest("[data-share]")) {
        $("copyTip").textContent = "";
        $("shareModal").hidden = false;
      }
    });
  }

  renderShell();
  initShare();
  renderRoute();
  window.addEventListener("hashchange", renderRoute);
})();
