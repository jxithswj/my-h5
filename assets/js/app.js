(function () {
  "use strict";

  const data = window.SITE_DATA || { profile: {}, videos: [], decks: [] };
  const profile = data.profile || {};
  const videos = Array.isArray(data.videos) ? data.videos : [];
  const decks = Array.isArray(data.decks) ? data.decks : [];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  /* ===== 个人资料 ===== */
  function renderProfile() {
    document.title = `${profile.name || "个人作品集"} · 视频与演示`;
    $("brandMark").textContent = (profile.name || "作").trim().charAt(0);
    $("brandText").textContent = profile.brand || "个人作品集";
    $("heroEyebrow").textContent = profile.eyebrow || "PORTFOLIO · 个人主页";
    $("heroName").textContent = profile.name || "你的名字";
    $("heroTagline").textContent = profile.tagline || "";
    $("heroBio").textContent = profile.bio || "";
    $("visualCaption").textContent = profile.caption || "VIDEO & DECKS";
    $("aboutName").textContent = profile.name || "关于我";
    $("aboutBio").textContent = profile.aboutBio || "";
    $("footerText").textContent = `© ${new Date().getFullYear()} ${profile.name || "个人作品集"}`;

    const avatar = $("visualAvatar");
    if (profile.avatar) {
      avatar.style.backgroundImage = `url("${esc(profile.avatar)}")`;
      avatar.classList.add("has-image");
    }

    const stats = [
      { value: String(videos.length).padStart(2, "0"), label: "视频作品" },
      { value: String(decks.length).padStart(2, "0"), label: "演示文稿" }
    ];
    $("heroStats").innerHTML = stats.map((s) =>
      `<div><div class="stat-value">${esc(s.value)}</div><div class="stat-label">${esc(s.label)}</div></div>`
    ).join("");

    $("aboutTags").innerHTML = (profile.tags || []).map((t) =>
      `<span class="chip">${esc(t)}</span>`
    ).join("");

    const contact = profile.contact || {};
    const links = [];
    if (contact.email) links.push({ label: "邮箱", value: contact.email, href: `mailto:${contact.email}` });
    if (contact.github) links.push({ label: "GitHub", value: "主页", href: contact.github });
    Object.keys(contact).forEach((k) => {
      if (["email", "github"].includes(k)) return;
      links.push({ label: k, value: "查看", href: contact[k] });
    });
    $("aboutLinks").innerHTML = links.map((l) =>
      `<a class="link-btn" href="${esc(l.href)}" ${/^https?:/.test(l.href) ? 'target="_blank" rel="noopener noreferrer"' : ""}>
        <span>${esc(l.label)}</span><span>${esc(l.value)} ↗</span>
      </a>`
    ).join("");
  }

  /* ===== 视频模块 ===== */
  let activeVideo = 0;

  function renderVideoStage() {
    const v = videos[activeVideo];
    if (!v) {
      $("playerWrap").innerHTML = `<div class="player-placeholder">
        <div class="play-ring"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></div>
        <h4>还没有视频作品</h4><p>在 assets/js/data.js 的 videos 数组中填入作品信息即可。</p>
      </div>`;
      $("videoTitle").textContent = "";
      $("videoDesc").textContent = "";
      $("videoTags").innerHTML = "";
      $("videoSide").innerHTML = "";
      return;
    }

    const hasEmbed = Boolean(v.embed);
    const hasSrc = Boolean(v.src);
    if (hasEmbed) {
      $("playerWrap").innerHTML = `<iframe src="${esc(v.embed)}" title="${esc(v.title)}"
        allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>`;
    } else if (hasSrc) {
      const poster = v.cover ? ` poster="${esc(v.cover)}"` : "";
      $("playerWrap").innerHTML = `<video controls playsinline preload="metadata"${poster}>
        <source src="${esc(v.src)}" type="video/mp4">
        你的浏览器不支持 HTML5 视频播放，请<a href="${esc(v.src)}" download>下载观看</a>。
      </video>`;
    } else {
      $("playerWrap").innerHTML = `<div class="player-placeholder">
        <div class="play-ring"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></div>
        <h4>${esc(v.title)}</h4>
        <p>这是示例占位画面。把视频文件放进 assets/video/，并在 data.js 中填写 src 或 embed 即可播放。</p>
        <code>src: "assets/video/你的视频.mp4"</code>
      </div>`;
    }

    $("videoTags").innerHTML = [v.category, v.hasOwnProperty("date") ? v.date : ""]
      .filter(Boolean).map((t) => `<span class="tag">${esc(t)}</span>`).join("");
    $("videoTitle").textContent = v.title || "";
    $("videoDesc").textContent = v.desc || "";
    $("videoSide").innerHTML = v.duration ? `<strong>${esc(v.duration)}</strong><span>时长</span>` : "";
  }

  function renderVideoList() {
    $("videoCount").textContent = `${videos.length} 部`;
    $("videoList").innerHTML = videos.map((v, i) => {
      const style = v.cover ? `style="background-image:url('${esc(v.cover)}')"` : "";
      return `<button class="video-card${i === activeVideo ? " active" : ""}" type="button" role="listitem" data-index="${i}" aria-pressed="${i === activeVideo}">
        <div class="video-thumb${v.cover ? "" : " no-image"}" ${style}><span class="thumb-index">${String(i + 1).padStart(2, "0")}</span></div>
        <div class="video-card-body">
          <div class="video-card-title">${esc(v.title)}</div>
          <div class="video-card-sub">${esc([v.category, v.duration].filter(Boolean).join(" · "))}</div>
        </div>
      </button>`;
    }).join("");

    $("videoList").querySelectorAll(".video-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeVideo = Number(btn.dataset.index);
        renderVideoList();
        renderVideoStage();
      });
    });
  }

  /* ===== PPT 模块 ===== */
  let activeDeck = 0;
  let activeSlide = 0;

  function deckSource(d) {
    return d.src || (d.images && d.images[0]) || "";
  }

  function renderDeckToolbar() {
    const d = decks[activeDeck];
    const el = $("deckToolbar");
    if (!d) { el.innerHTML = ""; return; }
    const src = deckSource(d);
    const buttons = [];
    if (src) {
      buttons.push(`<a class="deck-btn" href="${esc(src)}" target="_blank" rel="noopener noreferrer">新窗口打开 ↗</a>`);
      const dl = d.download || (d.type === "pdf" ? d.src : "");
      if (dl) buttons.push(`<a class="deck-btn" href="${esc(dl)}" download>下载</a>`);
    }
    el.innerHTML = `<div class="deck-toolbar-title">${esc(d.title)}</div>
      <div class="deck-actions">${buttons.join("")}</div>`;
  }

  function renderDeckViewer() {
    const d = decks[activeDeck];
    const viewer = $("deckViewer");
    const footer = $("deckFooter");
    if (!d) {
      viewer.innerHTML = `<div class="deck-placeholder"><div class="deck-icon">PPT</div>
        <h4>还没有演示文稿</h4><p>在 assets/js/data.js 的 decks 数组中添加即可。</p></div>`;
      footer.textContent = "";
      return;
    }

    if (d.type === "slides" && Array.isArray(d.images) && d.images.length) {
      activeSlide = Math.min(activeSlide, d.images.length - 1);
      viewer.innerHTML = `<div class="slide-viewer">
        <div class="slide-image-wrap"><img src="${esc(d.images[activeSlide])}" alt="${esc(d.title)} 第 ${activeSlide + 1} 页"></div>
        <div class="slide-controls">
          <button type="button" id="slidePrev" ${activeSlide === 0 ? "disabled" : ""}>← 上一页</button>
          <span>${activeSlide + 1} / ${d.images.length}</span>
          <button type="button" id="slideNext" ${activeSlide === d.images.length - 1 ? "disabled" : ""}>下一页 →</button>
        </div>
      </div>`;
      $("slidePrev").addEventListener("click", () => { activeSlide--; renderDeckViewer(); });
      $("slideNext").addEventListener("click", () => { activeSlide++; renderDeckViewer(); });
      footer.textContent = d.desc || "";
      return;
    }

    const src = deckSource(d);
    if (!src) {
      viewer.innerHTML = `<div class="deck-placeholder"><div class="deck-icon">PDF</div>
        <h4>${esc(d.title)}</h4>
        <p>这是示例占位画面。推荐把 PPT 另存为 PDF 放进 assets/ppt/，再在 data.js 中填写 src。</p>
        <code>type: "pdf", src: "assets/ppt/你的文件.pdf"</code>
      </div>`;
      footer.textContent = d.desc || "";
      return;
    }

    const isPdf = d.type === "pdf";
    const iframeSrc = isPdf && !src.includes("#") ? `${src}#toolbar=0&navpanes=0&view=FitH` : src;
    viewer.innerHTML = `<iframe src="${esc(iframeSrc)}" title="${esc(d.title)}" loading="lazy"></iframe>`;
    footer.textContent = isPdf
      ? `${d.desc || ""} 手机上若无法内嵌预览，可点右上角「新窗口打开」。`
      : (d.desc || "若在线文档限制了嵌入，可点「新窗口打开」。");
  }

  function renderDeckList() {
    $("deckCount").textContent = `${decks.length} 份`;
    $("deckList").innerHTML = decks.map((d, i) => {
      const typeLabel = d.type === "pdf" ? "PDF" : d.type === "slides" ? "图片" : "在线文档";
      return `<button class="deck-item${i === activeDeck ? " active" : ""}" type="button" role="listitem" data-index="${i}" aria-pressed="${i === activeDeck}">
        <div class="deck-item-title">${esc(d.title)}</div>
        <div class="deck-item-meta">${esc(typeLabel)}${d.pages ? ` · ${esc(d.pages)} 页` : ""}${d.date ? ` · ${esc(d.date)}` : ""}</div>
      </button>`;
    }).join("");

    $("deckList").querySelectorAll(".deck-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeDeck = Number(btn.dataset.index);
        activeSlide = 0;
        renderDeckList();
        renderDeckToolbar();
        renderDeckViewer();
      });
    });
  }

  /* ===== 主题与滚动 ===== */
  function initTheme() {
    const saved = localStorage.getItem("h5-theme");
    if (saved === "dark" || saved === "light") {
      document.documentElement.dataset.theme = saved;
    }
    $("themeBtn").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("h5-theme", next);
      document.querySelector('meta[name="theme-color"]').setAttribute("content", next === "dark" ? "#111317" : "#f6f4f0");
    });
  }

  function initReveal() {
    const nodes = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      nodes.forEach((n) => n.classList.add("visible"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); }
      });
    }, { threshold: 0.08 });
    nodes.forEach((n) => io.observe(n));
  }

  function initNavHighlight() {
    const links = Array.from(document.querySelectorAll(".nav-link"));
    const sections = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${e.target.id}`));
        }
      });
    }, { rootMargin: "-35% 0px -55% 0px" });
    sections.forEach((s) => io.observe(s));
  }

  renderProfile();
  renderVideoList();
  renderVideoStage();
  renderDeckList();
  renderDeckToolbar();
  renderDeckViewer();
  initTheme();
  initReveal();
  initNavHighlight();
})();
