/* ==========================================================================
   方寸译馆 · The Sleight Archive — App Controller
   Data-driven static catalog, coin-flip quote oracle, and reading folio modal
   ========================================================================== */

(function () {
  "use strict";

  const state = {
    data: null,
    activeCategory: "all",
    searchQuery: "",
    quoteIndex: 0,
    coinFlipped: false,
    activeBook: null,
    activeTab: "overview",
    excerptLang: "both"
  };

  const els = {
    themeToggle: document.getElementById("themeToggle"),
    themeLabel: document.getElementById("themeLabel"),
    heroOpenFeatured: document.getElementById("heroOpenFeatured"),
    statBooks: document.getElementById("statBooks"),
    statPages: document.getElementById("statPages"),
    statPhotos: document.getElementById("statPhotos"),
    silverCoin: document.getElementById("silverCoin"),
    quoteBox: document.querySelector(".table-quote"),
    quoteZh: document.getElementById("quoteZh"),
    quoteEn: document.getElementById("quoteEn"),
    quoteSource: document.getElementById("quoteSource"),
    filterBar: document.getElementById("filterBar"),
    searchInput: document.getElementById("searchInput"),
    bookGrid: document.getElementById("bookGrid"),
    emptyState: document.getElementById("emptyState"),
    resetFilterBtn: document.getElementById("resetFilterBtn"),
    lexiconGrid: document.getElementById("lexiconGrid"),
    siteNotice: document.getElementById("siteNotice"),
    modal: document.getElementById("bookModal"),
    modalArchiveNo: document.getElementById("modalArchiveNo"),
    modalTitle: document.getElementById("modalTitle"),
    modalSubtitle: document.getElementById("modalSubtitle"),
    modalReadPdf: document.getElementById("modalReadPdf"),
    modalDownloadPdf: document.getElementById("modalDownloadPdf"),
    modalCloseBtn: document.getElementById("modalCloseBtn"),
    modalTabs: document.querySelectorAll(".modal-tabs .tab-btn"),
    tabGlossaryBtn: document.getElementById("tabGlossaryBtn"),
    modalBody: document.getElementById("modalBody"),
    toast: document.getElementById("toast")
  };

  let toastTimer = null;

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2400);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ------------------------------------------------------------------------
     Theme Switcher (Baize Dark <-> Archival Ivory Light)
     ------------------------------------------------------------------------ */
  function initTheme() {
    const saved = localStorage.getItem("sleight-archive-theme");
    const theme = saved === "ivory" ? "ivory" : "baize";
    applyTheme(theme);

    els.themeToggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const next = current === "ivory" ? "baize" : "ivory";
      applyTheme(next);
      localStorage.setItem("sleight-archive-theme", next);
    });
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    els.themeLabel.textContent = theme === "ivory" ? "绒桌暗色" : "象牙纸本";
  }

  /* ------------------------------------------------------------------------
     Interactive Silver Coin & Playing Card Fan
     ------------------------------------------------------------------------ */
  function initStageInteractions() {
    els.silverCoin.addEventListener("click", () => {
      state.coinFlipped = !state.coinFlipped;
      els.silverCoin.classList.toggle("is-flipped", state.coinFlipped);

      const quotes = state.data?.quotes || [];
      if (quotes.length > 1) {
        state.quoteIndex = (state.quoteIndex + 1) % quotes.length;
        renderQuote(quotes[state.quoteIndex]);
      }
    });

    document.querySelectorAll("[data-filter-jump]").forEach((cardBtn) => {
      cardBtn.addEventListener("click", () => {
        const targetCat = cardBtn.getAttribute("data-filter-jump");
        state.activeCategory = targetCat;
        renderFilters();
        renderBooks();
        document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
      });
    });

    els.heroOpenFeatured.addEventListener("click", () => {
      const books = state.data?.books || [];
      if (!books.length) return;
      const pick = books[Math.floor(Math.random() * books.length)];
      openBookModal(pick, "overview");
      showToast(`已为你抽中：${pick.archiveNo}《${pick.titleZh}》`);
    });
  }

  function renderQuote(quote) {
    if (!quote) return;
    els.quoteBox.classList.add("is-fading");
    setTimeout(() => {
      els.quoteZh.textContent = `“${quote.zh}”`;
      els.quoteEn.textContent = quote.en;
      els.quoteSource.textContent = quote.source;
      els.quoteBox.classList.remove("is-fading");
    }, 180);
  }

  /* ------------------------------------------------------------------------
     Stats, Filters, and Book Shelf Rendering
     ------------------------------------------------------------------------ */
  function renderStats() {
    const books = state.data.books || [];
    const totalPages = books.reduce((sum, b) => sum + (b.pages || 0), 0);
    const totalChapters = books.reduce((sum, b) => sum + ((b.chapters || []).length || b.chaptersCount || 0), 0);

    els.statBooks.textContent = `${books.length} 部`;
    els.statPages.textContent = `${totalPages.toLocaleString("en-US")} 页`;
    els.statPhotos.textContent = `${totalChapters} 条`;

    if (state.data.site?.notice) {
      els.siteNotice.textContent = state.data.site.notice;
    }
  }

  function renderFilters() {
    const categories = state.data.categories || [];
    els.filterBar.innerHTML = categories
      .map((cat) => {
        const active = state.activeCategory === cat.id ? "is-active" : "";
        return `
          <button
            type="button"
            class="filter-chip ${active}"
            role="tab"
            aria-selected="${state.activeCategory === cat.id}"
            data-category="${escapeHtml(cat.id)}"
          >
            <span class="chip-suit" aria-hidden="true">${escapeHtml(cat.suit)}</span>
            <span>${escapeHtml(cat.label)}</span>
          </button>
        `;
      })
      .join("");

    els.filterBar.querySelectorAll(".filter-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeCategory = btn.getAttribute("data-category");
        renderFilters();
        renderBooks();
      });
    });
  }

  function matchesBook(book, query, category) {
    if (category === "revised_only") {
      if (book.qualityTier !== "revised" && book.qualityTier !== "curated") return false;
    } else if (category !== "all" && !(book.categories || []).includes(category)) {
      return false;
    }
    if (!query) return true;
    const q = query.toLowerCase();
    const haystack = [
      book.titleZh,
      book.titleEn,
      book.author,
      book.master,
      book.edition,
      book.summary,
      ...(book.props || []),
      ...(book.chapters || []).flatMap((c) => [c.zh, c.en, c.tag]),
      ...(book.glossary || []).flatMap((g) => [g.zh, g.en, g.desc])
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  }

  function renderBooks() {
    const books = (state.data.books || []).filter((b) =>
      matchesBook(b, state.searchQuery, state.activeCategory)
    );

    els.bookGrid.classList.toggle("is-multi", books.length > 1);

    if (books.length === 0) {
      els.bookGrid.innerHTML = "";
      els.emptyState.hidden = false;
      return;
    }

    els.emptyState.hidden = true;

    const cardsHtml = books
      .map((book) => {
        const isFeaturedCard = Boolean(book.featured && state.activeCategory === "all" && !state.searchQuery);
        const tierClass = book.qualityTier ? `tier-${book.qualityTier}` : "tier-curated";
        const propsHtml = (book.props || [])
          .slice(0, isFeaturedCard ? 6 : 3)
          .map((p) => `<span class="prop-pill">${escapeHtml(p)}</span>`)
          .join("");
        const chCount = (book.chapters || []).length || book.chaptersCount || 0;

        const specsHtml = isFeaturedCard
          ? `
            <div class="spec-cell">
              <span class="spec-label">中英对照</span>
              <span class="spec-val">${escapeHtml(book.pages)} 页</span>
            </div>
            <div class="spec-cell">
              <span class="spec-label">章节书签</span>
              <span class="spec-val">${escapeHtml(chCount)} 篇</span>
            </div>
            <div class="spec-cell">
              <span class="spec-label">分解实拍</span>
              <span class="spec-val">${escapeHtml(book.photos || "双栏原图")} ${book.photos ? "幅" : ""}</span>
            </div>
            <div class="spec-cell">
              <span class="spec-label">PDF 体积</span>
              <span class="spec-val">${escapeHtml(book.fileSize)}</span>
            </div>
          `
          : `
            <div class="spec-cell">
              <span class="spec-label">总页数</span>
              <span class="spec-val">${escapeHtml(book.pages)} 页</span>
            </div>
            <div class="spec-cell">
              <span class="spec-label">书签目录</span>
              <span class="spec-val">${escapeHtml(chCount)} 条</span>
            </div>
            <div class="spec-cell">
              <span class="spec-label">PDF 体积</span>
              <span class="spec-val">${escapeHtml(book.fileSize)}</span>
            </div>
          `;

        const actionsHtml =
          book.volumes && book.volumes.length >= 2
            ? `
              <button type="button" class="btn btn-primary" data-open-book="${escapeHtml(book.id)}">
                <span>${isFeaturedCard ? "目录 · 术语 · 试读" : "目录与详情"}</span>
              </button>
              <a class="btn btn-secondary" href="${escapeHtml(book.volumes[0].pdfUrl)}" target="_blank" rel="noopener">
                <span>在线读${escapeHtml(book.volumes[0].shortLabel)}</span>
              </a>
              <a class="btn btn-ghost" href="${escapeHtml(book.volumes[1].pdfUrl)}" target="_blank" rel="noopener">
                <span>在线读${escapeHtml(book.volumes[1].shortLabel)}</span>
              </a>
            `
            : `
              <button type="button" class="btn btn-primary" data-open-book="${escapeHtml(book.id)}">
                <span>${isFeaturedCard ? "目录 · 术语 · 试读" : "目录与详情"}</span>
              </button>
              <a class="btn btn-secondary" href="${escapeHtml(book.pdfUrl)}" target="_blank" rel="noopener">
                <span>在线阅读</span>
              </a>
              <a class="btn btn-ghost" href="${escapeHtml(book.pdfUrl)}" download="${escapeHtml(book.downloadName)}">
                <span>下载</span>
              </a>
            `;

        return `
          <article class="book-card ${isFeaturedCard ? "is-featured" : ""}" data-book-id="${escapeHtml(book.id)}">
            <div class="book-cover-col">
              <div class="book-cover-frame" data-open-book="${escapeHtml(book.id)}" role="button" tabindex="0" aria-label="查看《${escapeHtml(book.titleZh)}》详情">
                <span class="cover-ribbon">${escapeHtml(book.archiveNo)}</span>
                <img class="book-cover-img" src="${escapeHtml(book.cover)}" alt="${escapeHtml(book.titleZh)} 封面" loading="lazy" />
              </div>
            </div>

            <div class="book-info-col">
              <div>
                <div class="book-meta-top">
                  <span class="edition-badge ${escapeHtml(tierClass)}">${escapeHtml(book.primarySuit || "♠")} ${escapeHtml(book.edition)}</span>
                  ${propsHtml}
                </div>
                <h3 class="book-title-zh" data-open-book="${escapeHtml(book.id)}">${escapeHtml(book.titleZh)}</h3>
                <p class="book-title-en">${escapeHtml(book.titleEn)}</p>
                <p class="book-author">${escapeHtml(book.author)}</p>
                <p class="book-summary">${escapeHtml(book.summary)}</p>
              </div>

              <div>
                <div class="book-specs">
                  ${specsHtml}
                </div>

                <div class="book-actions">
                  ${actionsHtml}
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    const upcomingHtml =
      books.length === 1 && !state.searchQuery && state.activeCategory === "all"
        ? `
          <div class="archive-upcoming">
            <div class="upcoming-left">
              <div class="card-back-mini" aria-hidden="true">♦</div>
              <div>
                <p class="upcoming-title">下一部经典译本筹备中</p>
                <p class="upcoming-desc">牌桌已备好，后续纸牌、硬币与理论译作将陆续编目上架。</p>
              </div>
            </div>
            <span class="upcoming-tag">ARCHIVE NO. 02 · COMING SOON</span>
          </div>
        `
        : "";

    els.bookGrid.innerHTML = cardsHtml + upcomingHtml;

    els.bookGrid.querySelectorAll("[data-open-book]").forEach((el) => {
      const handler = () => {
        const id = el.getAttribute("data-open-book");
        const book = (state.data.books || []).find((b) => b.id === id);
        if (book) openBookModal(book, "overview");
      };
      el.addEventListener("click", handler);
      if (el.getAttribute("role") === "button") {
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handler();
          }
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     Homepage Lexicon Cards (First 6 Core Terms)
     ------------------------------------------------------------------------ */
  function renderLexicon() {
    const terms =
      state.data.lexicon && state.data.lexicon.length
        ? state.data.lexicon
        : (state.data.books || []).flatMap((b) => b.glossary || []).slice(0, 12);

    els.lexiconGrid.innerHTML = terms
      .map((term) => {
        const isRed = term.suit === "♦" || term.suit === "♥";
        return `
          <article class="lexicon-card">
            <div class="lexicon-head">
              <h3 class="lexicon-zh">${escapeHtml(term.zh)}</h3>
              <span class="lexicon-suit ${isRed ? "is-red" : ""}" aria-hidden="true">${escapeHtml(term.suit || "♣")}</span>
            </div>
            <p class="lexicon-en">${escapeHtml(term.en)}</p>
            <p class="lexicon-desc">${escapeHtml(term.desc)}</p>
          </article>
        `;
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     Book Detail & Reading Folio Modal
     ------------------------------------------------------------------------ */
  function openBookModal(book, tab = "overview") {
    state.activeBook = book;
    state.activeTab = tab;

    els.modalArchiveNo.textContent = book.archiveNo || "ARCHIVE";
    els.modalTitle.textContent = book.titleZh;
    els.modalSubtitle.textContent = book.titleEn;
    if (book.volumes && book.volumes.length >= 2) {
      els.modalReadPdf.href = book.volumes[0].pdfUrl;
      els.modalReadPdf.textContent = `阅读${book.volumes[0].shortLabel}`;
      els.modalDownloadPdf.href = book.volumes[1].pdfUrl;
      els.modalDownloadPdf.removeAttribute("download");
      els.modalDownloadPdf.setAttribute("target", "_blank");
      els.modalDownloadPdf.setAttribute("rel", "noopener");
      els.modalDownloadPdf.textContent = `阅读${book.volumes[1].shortLabel}`;
    } else {
      els.modalReadPdf.href = book.pdfUrl;
      els.modalReadPdf.textContent = "在线阅读 PDF";
      els.modalDownloadPdf.href = book.pdfUrl;
      els.modalDownloadPdf.removeAttribute("target");
      els.modalDownloadPdf.removeAttribute("rel");
      els.modalDownloadPdf.setAttribute("download", book.downloadName || `${book.titleZh}.pdf`);
      els.modalDownloadPdf.textContent = "下载 PDF";
    }

    if (els.tabGlossaryBtn) {
      els.tabGlossaryBtn.hidden = !(book.glossary && book.glossary.length > 0);
    }

    els.modal.hidden = false;
    document.body.style.overflow = "hidden";

    if (window.location.hash !== `#book/${book.id}`) {
      history.replaceState(null, "", `#book/${book.id}`);
    }

    switchModalTab(tab);
  }

  function closeBookModal() {
    els.modal.hidden = true;
    document.body.style.overflow = "";
    state.activeBook = null;
    if (window.location.hash.startsWith("#book/")) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }

  function switchModalTab(tabName) {
    state.activeTab = tabName;
    els.modalTabs.forEach((btn) => {
      const active = btn.getAttribute("data-tab") === tabName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    renderModalTab();
  }

  function renderModalTab() {
    const book = state.activeBook;
    if (!book) return;

    if (state.activeTab === "overview") {
      const rev = book.revisionStats;
      const revHtml = rev
        ? `
          <div class="detail-block">
            <h3>校订覆盖范围（共 ${escapeHtml(book.pages)} 页 · ${escapeHtml(rev.bookmarks)} 条书签）</h3>
            <div class="revision-grid">
              <div class="rev-pill"><span>本轮原文复校</span><strong>${escapeHtml(rev.manual)} 页</strong></div>
              <div class="rev-pill"><span>沿用前版修订</span><strong>${escapeHtml(rev.prev)} 页</strong></div>
              <div class="rev-pill"><span>机辅校订</span><strong>${escapeHtml(rev.assisted)} 页</strong></div>
              <div class="rev-pill"><span>原图 / 留白</span><strong>${escapeHtml(rev.plates)} 页</strong></div>
            </div>
          </div>
        `
        : "";

      const volumesHtml =
        book.volumes && book.volumes.length
          ? `
            <div class="detail-block">
              <h3>分册阅读与下载（无损拆册，全面兼容全球与国内镜像 CDN）</h3>
              <div class="volume-list">
                ${book.volumes
                  .map(
                    (v) => `
                    <div class="volume-card">
                      <div class="volume-head">
                        <span class="volume-title">${escapeHtml(v.label)}</span>
                        <span class="volume-size">${escapeHtml(v.fileSize)}</span>
                      </div>
                      <div class="volume-actions">
                        <a class="btn btn-primary btn-sm" href="${escapeHtml(v.pdfUrl)}" target="_blank" rel="noopener">在线阅读</a>
                        <a class="btn btn-secondary btn-sm" href="${escapeHtml(v.pdfUrl)}" download="${escapeHtml(v.downloadName)}">下载 PDF</a>
                      </div>
                    </div>
                  `
                  )
                  .join("")}
              </div>
            </div>
          `
          : "";

      els.modalBody.innerHTML = `
        <div class="overview-grid">
          <img class="overview-cover" src="${escapeHtml(book.cover)}" alt="${escapeHtml(book.titleZh)} 封面" />
          <div>
            <div class="detail-block">
              <h3>内容提要</h3>
              <p>${escapeHtml(book.summary)}</p>
            </div>
            ${volumesHtml}
            ${revHtml}
            <div class="detail-block">
              <h3>对照阅读与校订说明</h3>
              <p>${escapeHtml(book.editionNotes)}</p>
            </div>
            <div class="detail-block">
              <h3>原版源流</h3>
              <p>${escapeHtml(book.provenance)}</p>
            </div>
            <div class="detail-block">
              <h3>版权与使用提示</h3>
              <p>${escapeHtml(book.copyrightNote)}</p>
            </div>
            <div class="checksum-box">
              <div class="checksum-meta">
                <span class="checksum-label">PDF 校验指纹（SHA-256 · ${escapeHtml(book.fileSize)} · ${escapeHtml(book.pages)} 页）</span>
                <span class="checksum-value">${escapeHtml(book.sha256 || "—")}</span>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" id="copyHashBtn">复制指纹</button>
            </div>
          </div>
        </div>
      `;

      const copyBtn = document.getElementById("copyHashBtn");
      if (copyBtn && book.sha256) {
        copyBtn.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(book.sha256);
            showToast("已复制 SHA-256 校验指纹");
          } catch {
            showToast("浏览器未允许剪贴板访问");
          }
        });
      }
      return;
    }

    if (state.activeTab === "toc") {
      const rows = (book.chapters || [])
        .map((ch) => {
          let pageHref = `${book.pdfUrl}#page=${encodeURIComponent(ch.bookPage || 1)}`;
          let pageText = ch.origPage
            ? `原书 p.${escapeHtml(ch.origPage)} · <strong>本版 p.${escapeHtml(ch.bookPage)}</strong>`
            : `<strong>PDF p.${escapeHtml(ch.bookPage)} ↗</strong>`;

          if (book.volumes && book.volumes.length) {
            const p = Number(ch.bookPage || 1);
            const vol =
              book.volumes.find((v) => p >= v.startPage && p <= v.endPage) || book.volumes[0];
            const localPage = p - vol.startPage + 1;
            pageHref = `${vol.pdfUrl}#page=${encodeURIComponent(localPage)}`;
            pageText = `<strong>${escapeHtml(vol.shortLabel)} p.${escapeHtml(localPage)} ↗</strong>`;
          }

          return `
            <a class="toc-row toc-row-link" href="${escapeHtml(pageHref)}" target="_blank" rel="noopener">
              <div class="toc-no">${escapeHtml(ch.no)}</div>
              <div class="toc-titles">
                <div class="toc-zh">${escapeHtml(ch.zh)}</div>
                ${ch.en ? `<div class="toc-en">${escapeHtml(ch.en)}</div>` : ""}
              </div>
              <span class="toc-tag">${escapeHtml(ch.tag)}</span>
              <div class="toc-pages">${pageText}</div>
            </a>
          `;
        })
        .join("");

      els.modalBody.innerHTML = `<div class="toc-list">${rows}</div>`;
      return;
    }

    if (state.activeTab === "glossary") {
      const cards = (book.glossary || [])
        .map((g) => {
          const isRed = g.suit === "♦" || g.suit === "♥";
          return `
            <article class="lexicon-card">
              <div class="lexicon-head">
                <h3 class="lexicon-zh">${escapeHtml(g.zh)}</h3>
                <span class="lexicon-suit ${isRed ? "is-red" : ""}">${escapeHtml(g.suit || "♣")}</span>
              </div>
              <p class="lexicon-en">${escapeHtml(g.en)}</p>
              <p class="lexicon-desc">${escapeHtml(g.desc)}</p>
            </article>
          `;
        })
        .join("");

      els.modalBody.innerHTML = `<div class="modal-glossary-grid">${cards}</div>`;
      return;
    }

    if (state.activeTab === "excerpt") {
      const ex = book.excerpt;
      const hasEnglish = (ex?.paragraphs || []).some((p) => p.en && p.en.trim().length > 0);
      const effectiveMode = hasEnglish ? state.excerptLang : "zh-only";
      const paras = (ex?.paragraphs || [])
        .map(
          (p) => `
          <div class="bilingual-row">
            <p class="para-zh">${escapeHtml(p.zh)}</p>
            ${p.en ? `<p class="para-en">${escapeHtml(p.en)}</p>` : ""}
          </div>
        `
        )
        .join("");

      const langSwitchHtml = hasEnglish
        ? `
          <div class="lang-switch" role="group" aria-label="试读语言模式">
            <button type="button" class="lang-btn ${state.excerptLang === "both" ? "is-active" : ""}" data-lang-mode="both">中英对照</button>
            <button type="button" class="lang-btn ${state.excerptLang === "zh" ? "is-active" : ""}" data-lang-mode="zh">仅中文</button>
            <button type="button" class="lang-btn ${state.excerptLang === "en" ? "is-active" : ""}" data-lang-mode="en">English</button>
          </div>
        `
        : "";

      els.modalBody.innerHTML = `
        <div class="excerpt-toolbar">
          <div class="excerpt-header">
            <h3>${escapeHtml(ex?.titleZh || "正文试读")}</h3>
            <p>${escapeHtml(ex?.titleEn || "")} · ${escapeHtml(ex?.pageNote || "")}</p>
          </div>
          ${langSwitchHtml}
        </div>
        <div class="bilingual-list" id="bilingualList" data-lang="${escapeHtml(effectiveMode)}">
          ${paras}
        </div>
        <div class="excerpt-footer">
          <p>以上为开篇节选；完整 ${escapeHtml(book.pages)} 页中英双栏对照与原版插图请在线阅读或下载 PDF。</p>
          <a class="btn btn-primary btn-sm" href="${escapeHtml(book.pdfUrl)}" target="_blank" rel="noopener">在线阅读完整 PDF（${escapeHtml(book.fileSize)}）</a>
        </div>
      `;

      els.modalBody.querySelectorAll("[data-lang-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.excerptLang = btn.getAttribute("data-lang-mode");
          document.getElementById("bilingualList").setAttribute("data-lang", state.excerptLang);
          els.modalBody.querySelectorAll("[data-lang-mode]").forEach((b) => {
            b.classList.toggle("is-active", b === btn);
          });
        });
      });
    }
  }

  function initModalEvents() {
    els.modalCloseBtn.addEventListener("click", closeBookModal);
    els.modal.addEventListener("click", (e) => {
      if (e.target === els.modal) closeBookModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !els.modal.hidden) closeBookModal();
    });
    els.modalTabs.forEach((btn) => {
      btn.addEventListener("click", () => switchModalTab(btn.getAttribute("data-tab")));
    });
  }

  function initSearch() {
    els.searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value.trim();
      renderBooks();
    });

    els.resetFilterBtn.addEventListener("click", () => {
      state.activeCategory = "all";
      state.searchQuery = "";
      els.searchInput.value = "";
      renderFilters();
      renderBooks();
    });
  }

  function checkDeepLink() {
    const hash = window.location.hash;
    if (hash.startsWith("#book/")) {
      const id = decodeURIComponent(hash.slice("#book/".length));
      const book = (state.data?.books || []).find((b) => b.id === id);
      if (book) openBookModal(book, "overview");
    }
  }

  async function bootstrap() {
    initTheme();
    initModalEvents();
    initSearch();

    try {
      const res = await fetch("./data/books.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = await res.json();

      renderStats();
      renderFilters();
      renderBooks();
      renderLexicon();
      initStageInteractions();
      if (state.data.quotes?.length) {
        renderQuote(state.data.quotes[0]);
      }
      checkDeepLink();
    } catch (err) {
      els.bookGrid.innerHTML = `
        <div class="empty-state">
          <p class="empty-suit">♣</p>
          <p class="empty-title">馆藏数据加载失败</p>
          <p class="empty-desc">如通过本地文件双击打开，请使用本地 HTTP 服务或部署到 GitHub Pages 后访问。（${escapeHtml(err.message)}）</p>
        </div>
      `;
    }
  }

  bootstrap();
})();
