(function () {
  "use strict";

  var PAGE_FIND_UI = "/pagefind/pagefind-ui.js";
  var PAGE_FIND_CSS = "/pagefind/pagefind-ui.css";
  var pagefindState = "idle"; // idle | loading | ready | missing
  var pagefindCallbacks = [];
  var uiInstance = null;

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  function loadPagefind(callback) {
    if (pagefindState === "ready") {
      callback(true);
      return;
    }
    if (pagefindState === "missing") {
      callback(false);
      return;
    }
    pagefindCallbacks.push(callback);
    if (pagefindState === "loading") return;
    pagefindState = "loading";

    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = PAGE_FIND_CSS;
    document.head.appendChild(link);

    var script = document.createElement("script");
    script.src = PAGE_FIND_UI;
    script.onload = function () {
      if (typeof window.PagefindUI !== "function") {
        finish(false);
        return;
      }
      finish(true);
    };
    script.onerror = function () {
      finish(false);
    };
    document.head.appendChild(script);

    function finish(ok) {
      pagefindState = ok ? "ready" : "missing";
      var callbacks = pagefindCallbacks.slice();
      pagefindCallbacks = [];
      callbacks.forEach(function (cb) {
        cb(ok);
      });
    }
  }

  function createUi() {
    if (uiInstance) return;
    var options = {
      element: "#search",
      showSubResults: true,
      showImages: false,
      autofocus: true,
      translations: {
        placeholder: "搜索文章…",
        clear_search: "清除",
        load_more: "加载更多结果",
        search_label: "搜索本站",
        filters_label: "筛选",
        zero_results: "没有找到与“[SEARCH_TERM]”相关的内容",
        many_results: "找到 [COUNT] 条与“[SEARCH_TERM]”相关的内容",
        one_result: "找到 [COUNT] 条与“[SEARCH_TERM]”相关的内容",
        total_zero_results: "暂无结果",
        total_one_result: "[COUNT] 条结果",
        total_many_results: "[COUNT] 条结果",
        alt_search: "没有找到“[SEARCH_TERM]”，改为显示“[DIFFERENT_TERM]”的结果",
        search_suggestion: "没有找到“[SEARCH_TERM]”，试试以下关键词：",
        searching: "正在搜索“[SEARCH_TERM]”…",
        results_label: "搜索结果",
        keyboard_navigate: "选择",
        keyboard_select: "打开",
        keyboard_clear: "清除",
        keyboard_close: "关闭",
        keyboard_search: "搜索",
        error_search: "搜索失败",
        input_hint: "输入关键词即可搜索",
        loading: "加载中"
      }
    };
    try {
      uiInstance = new window.PagefindUI(options);
    } catch (err) {
      uiInstance = null;
    }
  }

  ready(function () {
    var fab = document.createElement("button");
    fab.type = "button";
    fab.className = "pf-search-fab";
    fab.setAttribute("aria-label", "搜索文章");
    fab.setAttribute("title", "搜索 (Ctrl+K)");
    fab.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M18.031 16.6168L22.3137 20.8995L20.8995 22.3137L16.6168 18.031C15.0769 19.263 13.124 20 11 20C6.032 20 2 15.968 2 11C2 6.032 6.032 2 11 2C15.968 2 20 6.032 20 11C20 13.124 19.263 15.0769 18.031 16.6168ZM16.0247 15.8748C17.2475 14.6146 18 12.8956 18 11C18 7.1325 14.8675 4 11 4C7.1325 4 4 7.1325 4 11C4 14.8675 7.1325 18 11 18C12.8956 18 14.6146 17.2475 15.8748 16.0247L16.0247 15.8748Z"/>' +
      "</svg>";

    var overlay = document.createElement("div");
    overlay.className = "pf-search-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "站内搜索");
    overlay.innerHTML =
      '<div class="pf-search-modal">' +
      '<div id="search"></div>' +
      '<div class="pf-search-empty" hidden>搜索索引尚未生成。<br>本地请先执行 <code>zola build &amp;&amp; pagefind --site public</code>，线上部署时会自动生成。</div>' +
      '<div class="pf-search-tip"><span><kbd>Esc</kbd> 关闭</span><span><kbd>Ctrl</kbd> + <kbd>K</kbd> 打开搜索</span></div>' +
      "</div>";

    document.body.appendChild(fab);
    document.body.appendChild(overlay);

    var searchContainer = overlay.querySelector("#search");
    var emptyHint = overlay.querySelector(".pf-search-empty");

    function openSearch() {
      overlay.classList.add("open");
      loadPagefind(function (ok) {
        if (!ok) {
          searchContainer.hidden = true;
          emptyHint.hidden = false;
          return;
        }
        searchContainer.hidden = false;
        emptyHint.hidden = true;
        createUi();
        window.setTimeout(function () {
          var input = overlay.querySelector(".pagefind-ui__search-input");
          if (input) input.focus();
        }, 30);
      });
    }

    function closeSearch() {
      overlay.classList.remove("open");
      fab.focus();
    }

    fab.addEventListener("click", openSearch);
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closeSearch();
    });
    overlay.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeSearch();
      }
    });
    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        if (overlay.classList.contains("open")) {
          closeSearch();
        } else {
          openSearch();
        }
      } else if (e.key === "Escape" && overlay.classList.contains("open")) {
        closeSearch();
      }
    });
  });
})();
