'use strict';

(function () {
  var VIEW_STORAGE_KEY = 'thbs_catalog_view_v1';

  function norm(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function initBackToTop() {
    var backBtn = document.getElementById('back-top');
    if (!backBtn) return;
    function toggleBtn() {
      backBtn.classList.toggle('visible', window.scrollY > 500);
    }
    window.addEventListener('scroll', toggleBtn, { passive: true });
    toggleBtn();
  }

  function initCatalog(root) {
    var searchInputs = Array.prototype.slice.call(document.querySelectorAll('[data-catalog-search]'));
    var clearBtn = root.querySelector('[data-catalog-clear]');
    var quickTermBtns = Array.prototype.slice.call(root.querySelectorAll('[data-quick-query]'));
    var topicBtns = Array.prototype.slice.call(root.querySelectorAll('[data-filter-topic]'));
    var levelBtns = Array.prototype.slice.call(root.querySelectorAll('[data-filter-level]'));
    var viewBtns = Array.prototype.slice.call(root.querySelectorAll('[data-catalog-view]'));
    var items = Array.prototype.slice.call(root.querySelectorAll('[data-catalog-item]'));
    var sections = Array.prototype.slice.call(root.querySelectorAll('[data-catalog-section]'));
    var countEl = root.querySelector('[data-catalog-count]');
    var emptyEl = root.querySelector('[data-catalog-empty]');
    var resetBtn = root.querySelector('[data-catalog-reset]');
    var directoryEl = root.querySelector('#catalog-directory');

    if (!items.length) return;

    var activeTopic = 'all';
    var activeLevel = 'all';
    var currentQuery = '';

    var cache = items.map(function (el) {
      var topics = String(el.getAttribute('data-topics') || '')
        .split(/[\s,]+/)
        .map(function (t) { return t.trim().toLowerCase(); })
        .filter(Boolean);
      var level = String(el.getAttribute('data-level') || '').trim().toLowerCase();
      var hay = norm((el.getAttribute('data-search') || '') + ' ' + (el.textContent || ''));
      return { el: el, topics: topics, level: level, hay: hay };
    });

    function syncSearchInputs(val, sourceEl) {
      currentQuery = val;
      searchInputs.forEach(function (inp) {
        if (inp !== sourceEl && inp.value !== val) {
          inp.value = val;
        }
      });
      if (clearBtn) {
        clearBtn.hidden = !val;
      }
    }

    function setActive(btns, attr, val) {
      btns.forEach(function (b) {
        var on = b.getAttribute(attr) === val;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    function setViewMode(mode) {
      var useList = mode === 'list';
      root.classList.toggle('is-list-view', useList);
      setActive(viewBtns, 'data-catalog-view', useList ? 'list' : 'grid');
      try {
        localStorage.setItem(VIEW_STORAGE_KEY, useList ? 'list' : 'grid');
      } catch (e) {}
    }

    function applyFilter() {
      var q = norm(currentQuery);
      var terms = q ? q.split(' ').filter(Boolean) : [];
      var visibleCount = 0;

      cache.forEach(function (item) {
        var matchTopic = activeTopic === 'all' || item.topics.indexOf(activeTopic) !== -1;
        var matchLevel = activeLevel === 'all' || item.level === activeLevel;
        var matchText = terms.every(function (t) { return item.hay.indexOf(t) !== -1; });
        var show = matchTopic && matchLevel && matchText;
        item.el.hidden = !show;
        if (show) visibleCount += 1;
      });

      sections.forEach(function (sec) {
        var secItems = sec.querySelectorAll('[data-catalog-item]');
        var hasVisible = false;
        for (var i = 0; i < secItems.length; i++) {
          if (!secItems[i].hidden) {
            hasVisible = true;
            break;
          }
        }
        sec.hidden = !hasVisible;
      });

      if (countEl) {
        countEl.textContent = visibleCount + '/' + items.length + ' ứng dụng';
      }
      if (emptyEl) {
        emptyEl.hidden = visibleCount > 0;
      }
    }

    searchInputs.forEach(function (inp) {
      inp.addEventListener('input', function () {
        syncSearchInputs(inp.value, inp);
        applyFilter();
      });
      var parentForm = inp.closest('form');
      if (parentForm) {
        parentForm.addEventListener('submit', function (e) {
          e.preventDefault();
          syncSearchInputs(inp.value, inp);
          applyFilter();
          if (directoryEl) {
            directoryEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      }
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        syncSearchInputs('', null);
        applyFilter();
        var primarySearch = root.querySelector('[data-catalog-search]');
        if (primarySearch) primarySearch.focus();
      });
    }

    quickTermBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var q = btn.getAttribute('data-quick-query') || '';
        syncSearchInputs(q, null);
        applyFilter();
        if (directoryEl) {
          directoryEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

    topicBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeTopic = btn.getAttribute('data-filter-topic') || 'all';
        setActive(topicBtns, 'data-filter-topic', activeTopic);
        applyFilter();
      });
    });

    levelBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeLevel = btn.getAttribute('data-filter-level') || 'all';
        setActive(levelBtns, 'data-filter-level', activeLevel);
        applyFilter();
      });
    });

    viewBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setViewMode(btn.getAttribute('data-catalog-view') || 'grid');
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        activeTopic = 'all';
        activeLevel = 'all';
        syncSearchInputs('', null);
        setActive(topicBtns, 'data-filter-topic', 'all');
        setActive(levelBtns, 'data-filter-level', 'all');
        applyFilter();
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var tag = (document.activeElement && document.activeElement.tagName) || '';
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          var targetSearch = root.querySelector('[data-catalog-search]') || searchInputs[0];
          if (targetSearch) {
            e.preventDefault();
            targetSearch.focus();
            targetSearch.select();
          }
        }
      }
    });

    try {
      var params = new URLSearchParams(window.location.search);
      var urlQ = params.get('q');
      if (urlQ) {
        syncSearchInputs(urlQ, null);
      }
    } catch (e) {}

    try {
      var savedView = localStorage.getItem(VIEW_STORAGE_KEY);
      if (savedView === 'list' && viewBtns.length) {
        setViewMode('list');
      }
    } catch (e) {}

    applyFilter();
  }

  function boot() {
    initBackToTop();
    var roots = document.querySelectorAll('[data-catalog-root]');
    for (var i = 0; i < roots.length; i++) {
      initCatalog(roots[i]);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
