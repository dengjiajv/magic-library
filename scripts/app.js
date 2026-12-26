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
    modalDownloadPdf: document.getElementById("modalDownloadPdf"),
    modalReleaseLink: document.getElementById("modalReleaseLink"),
    modalCloseBtn: document.getElementById("modalCloseBtn"),
    modalTabs: document.querySelectorAll(".modal-tabs .tab-btn"),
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
      const featured = (state.data?.books || []).find((b) => b.featured) || state.data?.books?.[0];
      if (featured) openBookModal(featured, "overview");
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
    const totalPhotos = books.reduce((sum, b) => sum + (b.photos || 0), 0);

    els.statBooks.textContent = `${books.length} 部`;
    els.statPages.textContent = `${totalPages} 页`;
    els.statPhotos.textContent = `${totalPhotos} 幅`;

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
    if (category !== "all" && !(book.categories || []).includes(category)) {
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
        const propsHtml = (book.props || [])
          .slice(0, 6)
          .map((p) => `<span class="prop-pill">${escapeHtml(p)}</span>`)
          .join("");

        return `
          <article class="book-card ${book.featured ? "is-featured" : ""}" data-book-id="${escapeHtml(book.id)}">
            <div class="book-cover-col">
              <div class="book-cover-frame" data-open-book="${escapeHtml(book.id)}" role="button" tabindex="0" aria-label="查看《${escapeHtml(book.titleZh)}》详情">
                <span class="cover-ribbon">${escapeHtml(book.archiveNo)}</span>
                <img class="book-cover-img" src="${escapeHtml(book.cover)}" alt="${escapeHtml(book.titleZh)} 封面" loading="lazy" />
              </div>
            </div>

            <div class="book-info-col">
              <div>
                <div class="book-meta-top">
                  <span class="edition-badge">${escapeHtml(book.primarySuit || "♠")} ${escapeHtml(book.edition)}</span>
                  ${propsHtml}
                </div>
                <h3 class="book-title-zh" data-open-book="${escapeHtml(book.id)}">${escapeHtml(book.titleZh)}</h3>
                <p class="book-title-en">${escapeHtml(book.titleEn)}</p>
                <p class="book-author">${escapeHtml(book.author)} · 收录日期 ${escapeHtml(book.updatedAt)}</p>
                <p class="book-summary">${escapeHtml(book.summary)}</p>
              </div>

              <div>
                <div class="book-specs">
                  <div class="spec-cell">
                    <span class="spec-label">中英对照</span>
                    <span class="spec-val">${escapeHtml(book.pages)} 页</span>
                  </div>
                  <div class="spec-cell">
                    <span class="spec-label">章节篇目</span>
                    <span class="spec-val">序 + ${escapeHtml(book.chaptersCount)} 章</span>
                  </div>
                  <div class="spec-cell">
                    <span class="spec-label">分解实拍</span>
                    <span class="spec-val">${escapeHtml(book.photos)} 幅</span>
                  </div>
                  <div class="spec-cell">
                    <span class="spec-label">PDF 体积</span>
                    <span class="spec-val">${escapeHtml(book.fileSize)}</span>
                  </div>
                </div>

                <div class="book-actions">
                  <button type="button" class="btn btn-primary" data-open-book="${escapeHtml(book.id)}">
                    <span>目录 · 术语 · 试读</span>
                  </button>
                  <a class="btn btn-secondary" href="${escapeHtml(book.pdfUrl)}" target="_blank" rel="noopener">
                    <span>下载完整 PDF</span>
                  </a>
                  ${
                    book.releaseUrl
                      ? `<a class="btn btn-ghost" href="${escapeHtml(book.releaseUrl)}" target="_blank" rel="noopener"><span>Release 源页</span></a>`
                      : ""
                  }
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
    const terms = (state.data.books || [])
      .flatMap((b) => b.glossary || [])
      .slice(0, 6);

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
    els.modalDownloadPdf.href = book.pdfUrl;
    if (book.releaseUrl) {
      els.modalReleaseLink.href = book.releaseUrl;
      els.modalReleaseLink.hidden = false;
    } else {
      els.modalReleaseLink.hidden = true;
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
      els.modalBody.innerHTML = `
        <div class="overview-grid">
          <img class="overview-cover" src="${escapeHtml(book.cover)}" alt="${escapeHtml(book.titleZh)} 封面" />
          <div>
            <div class="detail-block">
              <h3>内容提要</h3>
              <p>${escapeHtml(book.summary)}</p>
            </div>
            <div class="detail-block">
              <h3>对照阅读与排印说明</h3>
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
        .map(
          (ch) => `
          <div class="toc-row">
            <div class="toc-no">${escapeHtml(ch.no)}</div>
            <div class="toc-titles">
              <div class="toc-zh">${escapeHtml(ch.zh)}</div>
              <div class="toc-en">${escapeHtml(ch.en)}</div>
            </div>
            <span class="toc-tag">${escapeHtml(ch.tag)}</span>
            <div class="toc-pages">原书 p.${escapeHtml(ch.origPage)} · <strong>本版 p.${escapeHtml(ch.bookPage)}</strong></div>
          </div>
        `
        )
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
      const paras = (ex?.paragraphs || [])
        .map(
          (p) => `
          <div class="bilingual-row">
            <p class="para-zh">${escapeHtml(p.zh)}</p>
            <p class="para-en">${escapeHtml(p.en)}</p>
          </div>
        `
        )
        .join("");

      els.modalBody.innerHTML = `
        <div class="excerpt-toolbar">
          <div class="excerpt-header">
            <h3>${escapeHtml(ex?.titleZh || "正文试读")}</h3>
            <p>${escapeHtml(ex?.titleEn || "")} · ${escapeHtml(ex?.pageNote || "")}</p>
          </div>
          <div class="lang-switch" role="group" aria-label="试读语言模式">
            <button type="button" class="lang-btn ${state.excerptLang === "both" ? "is-active" : ""}" data-lang-mode="both">中英对照</button>
            <button type="button" class="lang-btn ${state.excerptLang === "zh" ? "is-active" : ""}" data-lang-mode="zh">仅中文</button>
            <button type="button" class="lang-btn ${state.excerptLang === "en" ? "is-active" : ""}" data-lang-mode="en">English</button>
          </div>
        </div>
        <div class="bilingual-list" id="bilingualList" data-lang="${escapeHtml(state.excerptLang)}">
          ${paras}
        </div>
        <div class="excerpt-footer">
          <p>以上为《序言》节选；完整 ${escapeHtml(book.pages)} 页与 ${escapeHtml(book.photos)} 幅分解实拍图请下载原版 PDF。</p>
          <a class="btn btn-primary btn-sm" href="${escapeHtml(book.pdfUrl)}" target="_blank" rel="noopener">下载完整 PDF（${escapeHtml(book.fileSize)}）</a>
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
