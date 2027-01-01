/* Magmanet Apps store — vanilla JS: language, theme, search/filter, carousels, lightbox. */
(function () {
  'use strict';
  if (window.mgMoved) return;   // build.py LANG_SCRIPT is opening this page in the other language
  var doc = document.documentElement;
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function isEn() { return doc.classList.contains('en'); }

  /* ---------- language ---------- */
  // Pages exist once per language (/apps/x/ Hebrew, /en/apps/x/ English) and #langBtn is a link
  // to the other one. Only 404 and duel/ hold both languages and switch in place (applyLang).
  function applyLang(lang) {
    var en = lang === 'en';
    doc.classList.toggle('en', en);
    doc.lang = en ? 'en' : 'he';
    doc.dir = en ? 'ltr' : 'rtl';
    var t = doc.getAttribute(en ? 'data-title-en' : 'data-title-he');
    if (t) document.title = t;
    ['placeholder', 'aria-label', 'alt', 'content'].forEach(function (a) {
      $$('[data-' + a + '-he]').forEach(function (el) {
        var v = el.getAttribute('data-' + a + '-' + (en ? 'en' : 'he'));
        if (v !== null) el.setAttribute(a, v);
      });
    });
    // keep ?lang in internal links so shared links keep the language
    $$('a[href]').forEach(function (a) {
      var h = a.getAttribute('href');
      if (!h || /^(https?:|mailto:|#|data:)/.test(h) || h.indexOf('privacy/') !== -1) return;
      var parts = h.split('#'), base = parts[0], hash = parts[1] ? '#' + parts[1] : '';
      base = base.replace(/([?&])lang=(he|en)&?/, '$1').replace(/[?&]$/, '');
      if (en) base += (base.indexOf('?') === -1 ? '?' : '&') + 'lang=en';
      a.setAttribute('href', base + hash);
    });
    store('mg-lang', lang);
    try { document.dispatchEvent(new Event('mg-lang')); } catch (e) {}
  }
  // Web apps on the VPS (play.magmanet.app, a[data-play]) can't read this site's language: pass it.
  function playLang(e) {
    var a = e.target && e.target.closest && e.target.closest('a[data-play]');
    if (!a) return;
    // The fragment (an invite's code) stays last, after ?lang=.
    var h = a.getAttribute('href').split('#'), hash = h.length > 1 ? '#' + h.slice(1).join('#') : '';
    a.setAttribute('href', h[0].split('?')[0] + '?lang=' + (isEn() ? 'en' : 'he') + hash);
  }
  document.addEventListener('pointerdown', playLang, true);
  document.addEventListener('click', playLang, true);
  // The free-desktop offer (build.py desk_promo / web_play_link): signed-in visitors (the
  // account hint) go straight to their desktop instead of the sign-in page.
  if (store('mg-acct')) $$('[data-desk]').forEach(function (a) {
    a.setAttribute('href', a.getAttribute('data-desk'));
    $$('[data-desk-out]', a).forEach(function (x) { x.hidden = true; });
    $$('[data-desk-in]', a).forEach(function (x) { x.hidden = false; });
  });
  var langBtn = $('#langBtn');
  var twoLang = !langBtn || langBtn.tagName === 'BUTTON';
  if (!twoLang) {
    var choose = function () { store('mg-lang', langBtn.getAttribute('data-lang')); };
    langBtn.addEventListener('pointerdown', choose);   // also middle-click and long press
    langBtn.addEventListener('click', function (e) {
      choose();
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();                              // keep ?cat= and #invite codes
      location.href = langBtn.getAttribute('href') + location.search + location.hash;
    });
  } else if (langBtn) langBtn.addEventListener('click', function () {
    var next = isEn() ? 'he' : 'en';
    applyLang(next);
    try {
      var u = new URL(location.href);
      if (next === 'en') u.searchParams.set('lang', 'en'); else u.searchParams.delete('lang');
      history.replaceState(null, '', u.toString());
    } catch (e) {}
  });
  if (twoLang) applyLang(isEn() ? 'en' : 'he');

  /* ---------- account button (header corner) ---------- */
  // Signed out: "Sign in". Signed in: avatar + name from the hint account/ leaves
  // (assets/account.js), so visitors who never signed in send no account request.
  // With a hint, the session is re-checked at most once an hour.
  // Signed in, the button opens a small menu (my account, sign out).
  var acct = $('#acctBtn'), menu = $('#acctMenu');
  function closeMenu() {
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    $('#acctErr').hidden = true;
    if (acct.classList.contains('on')) acct.setAttribute('aria-expanded', 'false');
  }
  function forgetAcct() {
    store('mg-acct-t', '0');
    try { localStorage.removeItem('mg-acct'); } catch (e) {}
    drawAcct();
  }
  function drawAcct() {
    if (!acct) return;
    var h = null;
    try { h = JSON.parse(store('mg-acct') || 'null'); } catch (e) {}
    var av = acct.querySelector('.acct-av'), txt = acct.querySelector('.acct-txt');
    if (!acct._signin) acct._signin = { av: av.innerHTML, txt: txt.innerHTML };
    acct.classList.toggle('on', !!h);
    // Signed in: no "keep your scores" nudge under "Play now".
    $$('.play-acct').forEach(function (x) { x.hidden = !!h; });
    closeMenu();
    if (h) { acct.setAttribute('aria-haspopup', 'true'); acct.setAttribute('aria-expanded', 'false'); }
    else { acct.removeAttribute('aria-haspopup'); acct.removeAttribute('aria-expanded'); }
    if (!h) {
      av.innerHTML = acct._signin.av; av.style.background = '';
      txt.innerHTML = acct._signin.txt;
      acct.removeAttribute('title');
      return;
    }
    var m = /^([^\s:]{1,16}):(#[0-9A-Fa-f]{6})$/.exec(h.a || ''), name = h.n || (h.h ? '@' + h.h : '');
    av.textContent = m ? m[1] : (name ? Array.from(name.replace(/^@/, ''))[0].toUpperCase() : '🙂');
    av.style.background = m ? m[2] : '';
    if ($('#acctWho')) { $('#acctWho').textContent = name; $('#acctWho').parentNode.hidden = !name; }
    if (name) { txt.textContent = name; acct.title = name; }
    else { txt.innerHTML = '<span class="t-he">החשבון שלי</span><span class="t-en" lang="en">My account</span>'; }
  }
  if (acct) {
    drawAcct();
    document.addEventListener('mg-account', drawAcct);
    window.addEventListener('storage', function (e) { if (e.key === 'mg-acct') drawAcct(); });  // signed in or out in another tab
    var acctApi = acct.getAttribute('data-api'), acctT = +(store('mg-acct-t') || 0);
    if (store('mg-acct') && acctApi && window.fetch && !$('#acctPage') && Date.now() - acctT > 3600e3) {
      fetch(acctApi + '/v1/account/web/me', { credentials: 'include' }).then(function (r) {
        if (r.status === 401) { forgetAcct(); return; }
        if (!r.ok) return;
        return r.json().then(function (a) {
          store('mg-acct', JSON.stringify({ n: a.displayName || '', h: a.handle || '', a: a.avatar || '' }));
          store('mg-acct-t', String(Date.now()));
          drawAcct();
        });
      }).catch(function () {});
    }
    if (menu) {
      acct.addEventListener('click', function (e) {
        if (!acct.classList.contains('on') || e.ctrlKey || e.metaKey || e.shiftKey) return;  // signed out: a plain link
        e.preventDefault();
        if (!menu.hidden) { closeMenu(); return; }
        menu.hidden = false;
        acct.setAttribute('aria-expanded', 'true');
      });
      document.addEventListener('click', function (e) {
        if (!menu.hidden && !menu.contains(e.target) && !acct.contains(e.target)) closeMenu();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !menu.hidden) { closeMenu(); acct.focus(); }
      });
      var out = $('#acctOut');
      out.addEventListener('click', function () {
        out.disabled = true;
        $('#acctErr').hidden = true;
        fetch(acctApi + '/v1/account/web/signout', { method: 'POST', credentials: 'include' }).then(function (r) {
          out.disabled = false;
          if (r.ok || r.status === 401) {
            forgetAcct();
            location.href = ($('.brand') && $('.brand').getAttribute('href')) || '/';  // the guest store home
          } else $('#acctErr').hidden = false;
        }, function () { out.disabled = false; $('#acctErr').hidden = false; });
      });
    }
  }

  /* ---------- theme ---------- */
  var themeBtn = $('#themeBtn');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var cur = doc.getAttribute('data-theme');
    if (!cur) cur = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    var next = cur === 'dark' ? 'light' : 'dark';
    doc.setAttribute('data-theme', next);
    store('mg-theme', next);
  });

  /* ---------- home: search + category filter ---------- */
  // Typing or picking a category turns the home page into a results view: the
  // carousel, category tiles, shelves and install help hide, and the matching apps
  // sit right under the sticky search bar. Entering a category from the all-apps view
  // pushes ONE history entry (?cat=kids), marked in history.state; switching between
  // categories replaces it. So the phone's Back button and "All apps" both return to
  // the all-apps view, and the link can be shared.
  var grid = $('#grid');
  var q = $('#q'), finder = $('#finder'), finderAt = $('#finderAt'), back = $('#backAll'), title = $('#allTitle');
  if (grid && q && finder && finderAt && back && title) {
    var cards = $$('.card', grid), chips = $$('.chip'), empty = $('#empty'), count = $('#count');
    var allTitle = title.innerHTML, heading = $('#all-h');
    var allChip = chips.filter(function (ch) { return !ch.getAttribute('data-cat'); })[0];
    var share = $('#shareCat'), topbar = $('.topbar');
    var cat = '', wasFiltering = false, order = 'orig';
    var FINALS = 'ךםןףץ', PLAIN = 'כמנפצ';
    var norm = function (s) {
      return (s || '').toLowerCase()
        .replace(/[֑-ׇ]/g, '')          // niqqud and cantillation
        .replace(/[׳']/g, '')                 // geresh / apostrophe
        .replace(/[ךםןףץ]/g, function (ch) { return PLAIN.charAt(FINALS.indexOf(ch)); })
        .trim();
    };
    // Until assets/search.json arrives (both languages and the features: {dir: "name | tagline |
    // the rest"}, build.py search_text) the search matches the text on the cards.
    var index = function (c, text) {
      var parts = norm(text).split('|');
      c._q = parts.join(' '); c._n = parts[0] || ''; c._t = parts[1] || '';
    };
    cards.forEach(function (c, i) {
      c._i = i;
      index(c, $('h3', c).textContent + ' | ' + $('.tagline', c).textContent);
    });
    // The page carries only the top apps' cards; the rest (data-more) load for the first search,
    // category or "show all".
    var more = grid.getAttribute('data-more'), total = +grid.getAttribute('data-total') || cards.length;
    var moreAsked = false, showAll = false, showRow = $('#showAllRow'), texts = null;
    var loadMore = function () {
      if (!more || moreAsked || !window.fetch) return;
      moreAsked = true;
      fetch(more).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (html) {
        var box = document.createElement('template');
        box.innerHTML = html;
        $$('.card', box.content).forEach(function (c) {
          c._i = cards.length;
          c._more = true;
          index(c, (texts && texts[c.getAttribute('data-app')]) || $('h3', c).textContent + ' | ' + $('.tagline', c).textContent);
          cards.push(c);
          grid.appendChild(c);
        });
        more = '';
        order = '';                       // the new cards are at the end: sort again
        run(false);
      }).catch(function () {
        moreAsked = false;
        showAll = false;
        // the category's own page lists all its apps
        if (cat && share) location.href = share.getAttribute('data-base') + cat + '/';
      });
    };
    var searchAsked = false;
    var loadSearch = function () {
      if (searchAsked || !window.fetch) return;
      searchAsked = true;
      fetch(grid.getAttribute('data-search')).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (m) {
        texts = m;
        cards.forEach(function (c) { var t = m[c.getAttribute('data-app')]; if (t) index(c, t); });
        if (q.value) run(false);
      }).catch(function () { searchAsked = false; });
    };
    function chipFor(c) { return chips.filter(function (ch) { return ch.getAttribute('data-cat') === c; })[0] || null; }
    function validCat(c) { return c && chipFor(c) ? c : ''; }
    function urlCat() { try { return validCat(new URLSearchParams(location.search).get('cat') || ''); } catch (e) { return ''; } }
    function rank(words, matches) {
      // name matches first, then tagline matches, then the rest (features, category);
      // only the matches move, and only when their order actually changes
      var list = cards, key = 'orig';
      if (words.length) {
        matches.forEach(function (c) {
          var s = 0;
          words.forEach(function (w) { s += c._n.indexOf(w) !== -1 ? 0 : c._t.indexOf(w) !== -1 ? 1 : 2; });
          c._s = s;
        });
        list = matches.slice().sort(function (a, b) { return (a._s - b._s) || (a._i - b._i); });
        key = list.map(function (c) { return c._i; }).join(',');
      }
      if (key === order) return;
      order = key;
      var frag = document.createDocumentFragment();
      list.forEach(function (c) { frag.appendChild(c); });
      grid.appendChild(frag);
    }
    function stickyTop() {
      return parseFloat(getComputedStyle(finder).top) || (topbar ? topbar.offsetHeight : 0);
    }
    function resultsY() {
      // the scroll position that puts the search bar right under the top bar, results under it.
      // Measured from #finderAt (not sticky), because the stuck bar's own rect never moves.
      var mt = parseFloat(getComputedStyle(finder).marginTop) || 0;
      return Math.max(0, Math.round(finderAt.getBoundingClientRect().top + window.pageYOffset + mt - stickyTop()));
    }
    function toResults() {
      var y = resultsY();
      if (Math.abs(window.pageYOffset - y) > 2) window.scrollTo(0, y);
    }
    function padTop() {
      // anchor jumps and focus scrolling must clear the top bar AND the sticky search bar
      doc.style.scrollPaddingTop = Math.round(stickyTop() + finder.offsetHeight + 8) + 'px';
    }
    padTop();
    window.addEventListener('resize', padTop);
    function catUrl(c) {
      var u = new URL(location.href);
      if (c) u.searchParams.set('cat', c); else u.searchParams.delete('cat');
      u.hash = '';
      return u.href;
    }
    function run(scroll) {
      var words = norm(q.value).split(/\s+/).filter(Boolean), matches = [], filtering = !!(cat || words.length);
      if (filtering) loadMore();
      cards.forEach(function (c) {
        var ok = (!cat || c.getAttribute('data-cat') === cat) && words.every(function (w) { return c._q.indexOf(w) !== -1; });
        c.hidden = !ok || (c._more && !filtering && !showAll);
        if (ok) matches.push(c);
      });
      rank(words, matches);
      count.textContent = !more ? matches.length : filtering ? '…' : total;
      if (empty) empty.hidden = matches.length > 0 || !!(more && moreAsked);
      if (showRow) showRow.hidden = filtering || (showAll && !more);
      document.body.classList.toggle('filtering', filtering);
      chips.forEach(function (ch) { var on = ch.getAttribute('data-cat') === cat; ch.classList.toggle('on', on); ch.setAttribute('aria-pressed', on); });
      var chip = cat && chipFor(cat);
      if (chip) {
        var he = $('.t-he', chip), en = $('.t-en', chip);
        title.innerHTML = '';
        title.appendChild(document.createTextNode(chip.getAttribute('data-emoji') + ' '));
        if (he) title.appendChild(he.cloneNode(true));
        if (en) title.appendChild(en.cloneNode(true));
        if (chip.scrollIntoView) chip.scrollIntoView({ block: 'nearest', inline: 'center' });
      } else title.innerHTML = allTitle;
      back.hidden = !cat;
      if (share) share.hidden = !cat;
      if (scroll !== false) {
        // entering results, or refining while scrolled past their top: show the top results.
        // Leaving results: back to the top of the page (the carousel and tiles come back).
        if (filtering && (!wasFiltering || window.pageYOffset > resultsY() + 2)) toResults();
        else if (!filtering && wasFiltering) window.scrollTo(0, 0);
      }
      wasFiltering = filtering;
    }
    function inPushed() { return !!(history.state && history.state.mgCat); }
    function setCat(c) {
      c = validCat(c || '');
      if (c === cat) { if (c) toResults(); return; }
      if (!c && inPushed()) { history.back(); return; }   // popstate shows the all-apps view
      var prev = cat;
      cat = c;
      try {
        var h = catUrl(cat);
        if (cat && !prev && !inPushed()) history.pushState({ mgCat: 1 }, '', h);
        else history.replaceState(history.state, '', h);
      } catch (e) {}
      run();
      if (cat) toResults();
    }
    function focusResults() {
      // the control the user activated may now be hidden; keep focus (and the screen reader) on the results
      if (heading) try { heading.focus({ preventScroll: true }); } catch (e) { heading.focus(); }
    }
    // "Share this category": the /c/<key>/ link, whose preview shows that category.
    if (share) share.addEventListener('click', function () {
      var url = share.getAttribute('data-base') + cat + '/';
      var chip = chipFor(cat);
      var lbl = chip && chip.querySelector(isEn() ? '.t-en' : '.t-he');
      var t = lbl ? lbl.textContent.trim() : '';
      if (navigator.share) { navigator.share({ title: t, url: url }).catch(function () {}); return; }
      var done = function () {
        var old = share.innerHTML;
        share.textContent = share.getAttribute(isEn() ? 'data-copied-en' : 'data-copied-he');
        setTimeout(function () { share.innerHTML = old; }, 1800);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { prompt('', url); });
      else prompt('', url);
    });
    q.addEventListener('input', function () { loadSearch(); run(); });
    q.addEventListener('focus', function () { loadSearch(); if (window.innerWidth < 720) toResults(); });
    q.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); q.blur(); if (document.body.classList.contains('filtering')) toResults(); }
      else if (e.key === 'Escape') { q.value = ''; run(); }
    });
    if (showRow) $('#showAll').addEventListener('click', function () { showAll = true; if (more) loadMore(); else run(false); });
    chips.forEach(function (ch) { ch.addEventListener('click', function () { setCat(ch.getAttribute('data-cat')); }); });
    $$('[data-goto]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        // let Ctrl/Cmd/Shift/middle-click on the tile links open a new tab or window
        if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        setCat(b.getAttribute('data-goto'));
        focusResults();
      });
    });
    back.addEventListener('click', function () {
      if (allChip) try { allChip.focus({ preventScroll: true }); } catch (e) {}
      setCat('');
    });
    // "How to install" links (footer) jump to #install, which the results view hides: leave it first
    $$('a[href*="#install"]').forEach(function (a) {
      a.addEventListener('click', function () {
        if (!document.body.classList.contains('filtering')) return;
        q.value = '';
        cat = '';
        try { history.replaceState(null, '', catUrl('')); } catch (e) {}
        run(false);
      });
    });
    window.addEventListener('popstate', function () {
      var c = urlCat();
      if (c === cat) return;          // e.g. a #fragment jump: nothing to change
      cat = c;
      run(false);                     // the browser restores this entry's own scroll position
    });
    var c0 = urlCat();
    if (c0) { cat = c0; run(false); setTimeout(toResults, 50); }
  }

  /* ---------- home: hero carousel ---------- */
  var hero = $('[data-carousel]');
  if (hero) {
    var heroTrack = $('.hero-track', hero), slides = $$('.slide', hero), dots = $$('.dot', hero), idx = 0, visible = true, paused = false;
    function go(i, smooth) {
      if (!slides.length) return;
      idx = (i + slides.length) % slides.length;
      var s = slides[idx];
      var tr = heroTrack.getBoundingClientRect(), sr = s.getBoundingClientRect();
      var delta = isEn() ? sr.left - tr.left : sr.right - tr.right;
      heroTrack.scrollBy({ left: delta, behavior: smooth === false ? 'auto' : 'smooth' });
    }
    if ('IntersectionObserver' in window) {
      var seen = {};
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { seen[slides.indexOf(e.target)] = e.isIntersecting && e.intersectionRatio >= 0.6; });
        for (var k = 0; k < slides.length; k++) if (seen[k]) { idx = k; break; }
        dots.forEach(function (d, j) { d.classList.toggle('on', j === idx); d.setAttribute('aria-current', j === idx); });
      }, { root: heroTrack, threshold: [0, 0.6, 1] });
      slides.forEach(function (s) { io.observe(s); });
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(hero);
    }
    dots.forEach(function (d, j) { d.addEventListener('click', function () { go(j); }); });
    $('.hero-nav.prev', hero).addEventListener('click', function () { go(idx - 1); });
    $('.hero-nav.next', hero).addEventListener('click', function () { go(idx + 1); });
    hero.addEventListener('mouseenter', function () { paused = true; });
    hero.addEventListener('mouseleave', function () { paused = false; });
    hero.addEventListener('focusin', function () { paused = true; });
    hero.addEventListener('focusout', function () { paused = false; });
    heroTrack.addEventListener('touchstart', function () { paused = true; }, { passive: true });
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce && slides.length > 1) setInterval(function () {
      if (visible && !paused && !document.hidden) {
        var atEnd = Math.abs(heroTrack.scrollLeft) + heroTrack.clientWidth >= heroTrack.scrollWidth - 4;
        go(atEnd ? 0 : idx + 1);
      }
    }, 6000);
    if (dots[0]) dots[0].classList.add('on');
  }

  /* ---------- app page: lightbox ---------- */
  var lb = $('#lb');
  if (lb) {
    var shots = $$('.shot'), img = $('#lbImg'), cnt = $('#lbCount'), cur = 0, lastFocus = null;
    function show(i) {
      cur = (i + shots.length) % shots.length;
      var s = shots[cur], th = $('img', s);
      img.src = s.getAttribute('data-full');
      img.alt = th ? th.alt : '';
      cnt.textContent = (cur + 1) + ' / ' + shots.length;
    }
    function open(i) { lastFocus = document.activeElement; lb.hidden = false; document.body.classList.add('lb-open'); show(i); $('.lb-close', lb).focus(); }
    function close() { lb.hidden = true; document.body.classList.remove('lb-open'); img.src = 'data:,'; if (lastFocus) lastFocus.focus(); }
    shots.forEach(function (s, i) { s.addEventListener('click', function () { open(i); }); });
    $('.lb-close', lb).addEventListener('click', close);
    $('.lb-prev', lb).addEventListener('click', function () { show(cur - 1); });
    $('.lb-next', lb).addEventListener('click', function () { show(cur + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') show(cur + (isEn() ? 1 : -1));
      else if (e.key === 'ArrowLeft') show(cur + (isEn() ? -1 : 1));
      else if (e.key === 'Tab') { // focus trap
        var f = $$('button', lb).filter(function (b) { return b.offsetParent !== null; });
        var i = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    var sx = null, sy = null;
    lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        var forward = dx < 0; // swipe left
        if (!isEn()) forward = !forward;
        show(cur + (forward ? 1 : -1));
      } else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) close();
      sx = sy = null;
    });
  }

  /* ---------- anonymous source stats ---------- */
  // Where visits and downloads come from: one tiny beacon per page view and per
  // outbound click (APK, Google Play, App Store) to the Magmanet API, with the page,
  // the traffic source (?src= / utm_source, else the referrer's category), the device
  // class and the site language (and once a day: new or returning). No cookies, no ids,
  // nothing personal; the server keeps
  // only daily counters. Skipped for Do Not Track / Global Privacy Control and bots, and
  // the site works the same when the beacon fails. See docs/attribution.md.
  var mgMeta = function (n) { var m = $('meta[name="' + n + '"]'); return m ? m.getAttribute('content') : ''; };
  var statsApi = mgMeta('mg-api'), statsPage = mgMeta('mg-page');
  var KNOWN_SRC = /^(direct|search|share|qr|invite|update|whatsapp|telegram|facebook|instagram|tiktok|twitter|youtube|reddit|chatgpt|email|uptodown|apkpure|play|appstore|microsoft|github|home|collection|guide|magmatunes|melodytonotes|referral|other)$/;
  // Common spellings of tagged links -> the canonical source. Same table as the server's
  // site_stats.SOURCE_ALIASES (test_build.py checks they match), applied here so the beacon
  // and the Play install referrer both carry the canonical name.
  var SRC_ALIAS = {
    google: 'search', bing: 'search', duckduckgo: 'search', organic: 'search',
    wa: 'whatsapp', fb: 'facebook', ig: 'instagram', x: 'twitter', tg: 'telegram',
    googleplay: 'play', playstore: 'play', apple: 'appstore', ios: 'appstore',
    mail: 'email', newsletter: 'email', app: 'share', inapp: 'share',
    none: 'direct',
    msstore: 'microsoft', windows: 'microsoft', microsoftstore: 'microsoft',
    chatgptcom: 'chatgpt', openai: 'chatgpt',
    pdf: 'share', booth: 'share', ticket: 'share', deck: 'share'
  };
  // Android apps that open our links send android-app://<package> as the referrer.
  var APP_REFERRERS = {
    'com.google.android.googlequicksearchbox': 'search', 'com.google.android.gm': 'email',
    'com.microsoft.office.outlook': 'email', 'com.whatsapp': 'whatsapp', 'com.whatsapp.w4b': 'whatsapp',
    'org.telegram.messenger': 'telegram', 'com.facebook.katana': 'facebook', 'com.facebook.orca': 'facebook',
    'com.facebook.lite': 'facebook', 'com.instagram.android': 'instagram', 'com.zhiliaoapp.musically': 'tiktok',
    'com.twitter.android': 'twitter', 'com.google.android.youtube': 'youtube', 'com.reddit.frontpage': 'reddit',
    'com.openai.chatgpt': 'chatgpt'
  };
  // Do Not Track / Global Privacy Control: no beacon and no source on Play links.
  var noTrack = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  var statsOff = !statsApi || !statsPage || noTrack || navigator.webdriver === true ||
    /bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit|^whatsapp\//i.test(navigator.userAgent || '');
  function sess(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  var refHost = '', refCamp = '';   // the referring site's host name (never its path) and the link's utm_campaign
  function srcFromReferrer() {
    var h = '', proto = '';
    try {
      var ref = document.referrer, kept = sess('mg-ref');   // set when the language forwarding replaced the page
      if (kept !== null) { ref = kept; sessionStorage.removeItem('mg-ref'); }
      var r = ref ? new URL(ref) : null;
      if (r) { proto = r.protocol; h = r.hostname.toLowerCase().replace(/^www\./, ''); }
    } catch (e) { h = ''; }
    if (!h) return 'direct';
    if (h !== location.hostname) refHost = h.slice(0, 64);
    if (proto === 'android-app:') return APP_REFERRERS[h] || 'referral';
    if (proto !== 'http:' && proto !== 'https:') return 'referral';
    if (h === location.hostname) return ''; // moving around the site: keep the visit's source
    var rules = [
      [/(^|\.)(mail\.google\.com|outlook\.(live|office)\.com|mail\.yahoo\.com)$/, 'email'],
      [/^play\.google\.com$/, 'play'],
      [/(^|\.)(google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})|bing\.com|duckduckgo\.com|yahoo\.com|yandex\.[a-z]+|ecosia\.org|baidu\.com|search\.brave\.com|startpage\.com|qwant\.com)$/, 'search'],
      [/(^|\.)(whatsapp\.com|wa\.me)$/, 'whatsapp'], [/(^|\.)(t\.me|telegram\.org|telegram\.me)$/, 'telegram'],
      [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, 'facebook'], [/(^|\.)instagram\.com$/, 'instagram'],
      [/(^|\.)tiktok\.com$/, 'tiktok'], [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'twitter'],
      [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'], [/(^|\.)reddit\.com$/, 'reddit'],
      [/(^|\.)(chatgpt\.com|chat\.openai\.com)$/, 'chatgpt'],
      [/(^|\.)uptodown\.(com|net)$/, 'uptodown'], [/(^|\.)apkpure\.(com|net)$/, 'apkpure'],
      [/^(apps|itunes)\.apple\.com$/, 'appstore'], [/^(apps\.)?microsoft\.com$/, 'microsoft'], [/(^|\.)github\.com$/, 'github']
    ];
    for (var i = 0; i < rules.length; i++) if (rules[i][0].test(h)) return rules[i][1];
    return 'referral';
  }
  var statsTag = '';   // the link's own tag when we don't know it ("src=somegroup" -> source "other")
  function statsSource() {
    var q = null, s = '', byRef = srcFromReferrer();
    try { q = new URLSearchParams(location.search); } catch (e) { q = null; }
    if (q) s = (q.get('src') || q.get('utm_source') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16);
    if (q) refCamp = (q.get('utm_campaign') || '').slice(0, 40);
    if (s) {
      // Drop the tag from the address bar, so a link copied from here isn't counted
      // under the same source again.
      try {
        ['src', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) { q.delete(k); });
        var rest = q.toString();
        history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
      } catch (e) {}
      if (Object.prototype.hasOwnProperty.call(SRC_ALIAS, s)) s = SRC_ALIAS[s];
      if (!KNOWN_SRC.test(s)) statsTag = s;
      return KNOWN_SRC.test(s) ? s : 'other';
    }
    if (/^#(j|c)=/.test(location.hash)) return 'invite';
    return byRef;
  }
  // The visit's source: the landing page's, kept for the rest of the tab's session
  // (a direct or internal page load keeps it; a new external source replaces it).
  var statsSrc = statsSource(), keptSrc = sess('mg-src');
  if (!statsSrc || (statsSrc === 'direct' && keptSrc)) {
    statsSrc = keptSrc || 'direct';
    refHost = sess('mg-host') || ''; refCamp = sess('mg-camp') || '';
  }
  sess('mg-src', statsSrc); sess('mg-host', refHost); sess('mg-camp', refCamp);
  // The browser's time zone tells the country without anyone looking at the IP address.
  var statsZone = '';
  try { statsZone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  // The tag lives as long as its source: kept for the visit, replaced with it.
  if (statsTag) sess('mg-tag', statsTag);
  else if (statsSrc === 'other') statsTag = sess('mg-tag') || '';
  var ua = navigator.userAgent || '';
  var statsDevice = /Android/i.test(ua) ? 'android'
    : (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) ? 'ios' : 'desktop';
  function track(ev, page) {
    if (statsOff) return;
    try {
      var msg = { p: page || statsPage, e: ev, s: statsSrc, d: statsDevice, l: isEn() ? 'en' : 'he' };
      if (statsSrc === 'other' && statsTag) msg.t = statsTag;
      if (refHost) msg.r = refHost;
      if (refCamp) msg.c = refCamp;
      if (statsZone) msg.z = statsZone;
      var body = JSON.stringify(msg);
      var url = statsApi + '/v1/site/event';
      if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' }))) return;
      if (window.fetch) fetch(url, { method: 'POST', body: body, mode: 'no-cors', keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'text/plain' } }).catch(function () {});
    } catch (e) {}
  }
  // New or returning visitor, once a day per browser: only the day of the last visit
  // is kept (localStorage "mg-visit"), never an id. Same Do Not Track / bot rules.
  (function () {
    if (statsOff) return;
    var today = new Date().toISOString().slice(0, 10), last = store('mg-visit');
    if (last === today) return;
    store('mg-visit', today);
    if (store('mg-visit') !== today) return;   // storage blocked: can't tell, don't count
    track(last ? 'vret' : 'vnew');
  })();
  // Google Play passes this to the app (Play Install Referrer), so Play installs can be
  // counted by source too.
  // With Do Not Track / Global Privacy Control: the plain store link.
  function playUrl(u) {
    if (noTrack) return u;
    if (!/^https:\/\/play\.google\.com\/store\/apps\/details\?/.test(u || '')) return u;
    var base = u.replace(/&referrer=[^&]*/, '');
    var ref = 'utm_source=' + statsSrc + '&utm_medium=site&utm_campaign=' + (statsPage || 'site');
    return base + '&referrer=' + encodeURIComponent(ref);
  }
  $$('a[data-out="play"]').forEach(function (a) { a.setAttribute('href', playUrl(a.getAttribute('href'))); });
  var goStore = $('#goStore');
  if (goStore && goStore.getAttribute('data-play')) goStore.setAttribute('data-play', playUrl(goStore.getAttribute('data-play')));
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('[data-out]') : null;
    if (a) track(a.getAttribute('data-out'), a.getAttribute('data-app'));
  }, true);
  // The store redirect card (phones on app pages in an official store) calls this.
  window.mgGo = function (kind, url) {
    track(kind);
    location.href = kind === 'play' ? playUrl(url) : url;
  };
  track('view');
})();
