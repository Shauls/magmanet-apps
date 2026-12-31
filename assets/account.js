/* Magmanet account pages (account/, u/ and /@handle via 404.html): sign in with Google,
   Apple, Facebook or an email link, the account page and public profiles. Loaded only on those
   pages; the rest of the site reads nothing but the local "mg-acct-hint" (app.js).

   How it signs in: the account host's /v1/account/web/* (server app/routers/account_web.py)
   with credentials: one HttpOnly session cookie on that host, never readable here. Calls
   are written as the app routes (/v1/account/..., /v1/messages/...) and route() maps them
   to their /web/ twins. The only thing kept in localStorage is a hint for the header
   button ("mg-acct": name, handle, avatar; app.js draws it). See server/API.md. */
(function () {
  'use strict';
  var doc = document.documentElement;
  function $(id) { return document.getElementById(id); }
  function meta(n) { var m = document.querySelector('meta[name="' + n + '"]'); return m ? m.getAttribute('content') || '' : ''; }
  var API = meta('mg-api');
  var CFG = { google: meta('mg-google'), apple: meta('mg-apple'), facebook: meta('mg-facebook') };
  var K = { hint: 'mg-acct', hintT: 'mg-acct-t', link: 'mg-acct-link' };

  function get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function isEn() { return doc.classList.contains('en'); }

  /* Text in both languages (CSS shows the page's one, so the language switch just works). */
  function B(he, en) {
    var f = document.createDocumentFragment();
    if (he === en) { f.appendChild(document.createTextNode(he)); return f; }
    var a = document.createElement('span'); a.className = 't-he'; a.textContent = he;
    var b = document.createElement('span'); b.className = 't-en'; b.lang = 'en'; b.textContent = en;
    f.appendChild(a); f.appendChild(b);
    return f;
  }
  function say(el, he, en, kind) {
    if (!el) return;
    el.textContent = '';
    el.className = 'acct-note' + (kind ? ' ' + kind : '');
    if (he) el.appendChild(B(he, en));
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------------------------------------------------------------- API */
  /* The app routes' cookie twins on the account host (account_web.py mounts them). */
  function route(p) {
    if (p.indexOf('/v1/messages') === 0) return '/v1/account/web/messages' + p.slice(12);
    if (p === '/v1/account' || p.charAt(11) === '?') return '/v1/account/web/me' + p.slice(11);
    if (p.indexOf('/v1/account/') === 0 && p.indexOf('/v1/account/web/') !== 0) return '/v1/account/web/' + p.slice(12);
    return p;
  }
  function api(method, path, body) {
    var h = { 'Accept': 'application/json' };
    if (body) h['Content-Type'] = 'application/json';
    return fetch(API + route(path), { method: method, headers: h, body: body ? JSON.stringify(body) : undefined, credentials: 'include' })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.status === 401 && j && j.error === 'not_signed_in') hint(null);
          return { ok: r.ok, status: r.status, body: j || {} };
        });
      }, function () { return { ok: false, status: 0, body: { error: 'offline' } }; });
  }
  function device() {
    var ua = navigator.userAgent || '';
    return /Android/i.test(ua) ? 'android' : (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) ? 'ios' : 'desktop';
  }
  // A sign-in started from the MagmaOS desktop (its buttons link account/#next=magmaos) counts as source
  // "magmaos" in the sign-up stats; otherwise the visit's traffic source.
  function source() {
    if (/(^|[#&])next=magmaos(&|$)/.test(location.hash || '')) return 'magmaos';
    try { return sessionStorage.getItem('mg-src') || ''; } catch (e) { return ''; }
  }
  /* The header button's hint (app.js draws it, and re-checks it at most hourly). */
  function hint(acc) {
    if (acc) { set(K.hint, { n: acc.displayName || '', h: acc.handle || '', a: acc.avatar || '' }); set(K.hintT, Date.now()); }
    else { del(K.hint); del(K.hintT); }
    document.dispatchEvent(new Event('mg-account'));
  }

  /* ---------------------------------------------------------------- errors */
  var ERR = {
    offline: ['אין חיבור לשרת. נסו שוב בעוד רגע.', 'Can’t reach the server. Try again in a moment.'],
    too_young: ['החשבון מיועד לגיל 13 ומעלה.', 'Accounts are for ages 13 and up.'],
    wrong_password: ['האימייל או הסיסמה לא נכונים.', 'Wrong email or password.'],
    invalid_email: ['כתובת האימייל לא נראית תקינה.', 'That email address doesn’t look right.'],
    invalid_email_token: ['הקישור כבר נוצל או שפג תוקפו. שלחו קישור חדש.', 'This link was already used or has expired. Send a new one.'],
    provider_disabled: ['שיטת הכניסה הזו עוד לא פעילה.', 'This sign-in method isn’t on yet.'],
    account_suspended: ['החשבון הושעה. כתבו לנו אם זו טעות.', 'This account is suspended. Write to us if it’s a mistake.'],
    signup_rate_limited: ['יותר מדי הרשמות מהרשת הזו. נסו שוב מאוחר יותר.', 'Too many sign-ups from this network. Try again later.'],
    rate_limited: ['רגע, יותר מדי ניסיונות. נסו שוב עוד מעט.', 'Too many tries. Try again in a little while.'],
    handle_taken: ['הכינוי הזה תפוס.', 'That handle is taken.'],
    handle_short: ['כינוי של 8 תווים ומטה שמור. בחרו 9 תווים לפחות.', 'Handles of 8 characters or fewer are reserved. Pick at least 9.'],
    handle_reserved: ['הכינוי הזה שמור.', 'That handle is reserved.'],
    handle_offensive: ['הכינוי הזה לא מתאים.', 'That handle isn’t allowed.'],
    handle_invalid: ['אותיות לטיניות, ספרות, _ ו־. בלבד, ומתחילים באות.', 'Latin letters, digits, _ and . only, starting with a letter.'],
    handle_change_too_soon: ['אפשר להחליף כינוי פעם ב־30 יום.', 'You can change your handle once every 30 days.'],
    invalid_link_code: ['הקישור הזה לא תקף. התחילו שוב מהאפליקציה.', 'This link isn’t valid. Start again from the app.'],
    link_expired: ['הקישור פג. התחילו שוב מהאפליקציה.', 'This link expired. Start again from the app.'],
    identity_taken: ['שיטת הכניסה הזו שייכת לחשבון אחר.', 'That sign-in belongs to another account.'],
  };
  function fail(note, r) {
    var code = (r && r.body && r.body.error) || 'offline';
    var m = ERR[code] || (code.indexOf('rate') >= 0 ? ERR.rate_limited : null);
    if (m) say(note, m[0], m[1], 'bad');
    else say(note, 'משהו השתבש (' + code + ').', 'Something went wrong (' + code + ').', 'bad');
  }

  /* ---------------------------------------------------------------- account page */
  var pending = null;   // a sign-in waiting for the birth year: {provider, payload}

  function zone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return undefined; }
  }

  function signin(provider, payload) {
    var note = $('acctNote');
    say(note, 'נכנסים…', 'Signing in…');
    var by = parseInt(($('acctBirth') || {}).value, 10);
    var body = { device: device() };
    var src = source();
    if (src) body.src = src;
    for (var k in payload) body[k] = payload[k];
    if (by) body.birthYear = by;
    return api('POST', '/v1/account/signin/' + provider, body).then(function (r) {
      if (r.ok) {
        pending = null;
        if (!pendingLink()) { try { sessionStorage.setItem('mg-next', 'magmaos'); } catch (e) {} }
        $('acctAge').hidden = true;
        say(note, r.body.created ? 'ברוכים הבאים! נשאר רק לבחור כינוי.' : 'נכנסתם. טוב לראות אתכם שוב.',
          r.body.created ? 'Welcome! Just pick a handle.' : 'Signed in. Good to see you again.', 'ok');
        showAccount(r.body.account, r.body.created);
        return true;
      }
      if (r.body.error === 'birth_year_required') {
        pending = { provider: provider, payload: payload };
        $('acctAge').hidden = false;
        say(note, 'כמעט סיימנו: באיזו שנה נולדתם? (פעם אחת, לחשבון חדש)', 'Almost there: what year were you born? (once, for a new account)');
        $('acctBirth').focus();
        return false;
      }
      fail(note, r);
      return false;
    }, function (r) { fail(note, r); return false; });
  }

  function loadAccount() {
    return api('GET', '/v1/account').then(function (r) {
      if (r.ok) showAccount(r.body);
      else showSignedOut();
    });
  }

  /* ---------------------------------------------------------------- connect an app
   * The app opens account/#link=<code>. The code waits in localStorage (10 minutes)
   * so it survives signing in with an email link in a new tab; it never leaves this
   * browser except to /v1/account/link/*. */
  function linkFromHash() {
    var m = (location.hash || '').match(/[#&]link=([A-Za-z0-9_-]{20,64})/);
    if (!m) return;
    set(K.link, { code: m[1], exp: Date.now() + 10 * 60 * 1000 });
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }
  function pendingLink() {
    var l = get(K.link);
    if (!l || !l.code || !(l.exp > Date.now())) { del(K.link); return null; }
    return l.code;
  }
  var appNames = null;
  function appName(id) {
    var root = ($('acctPage').getAttribute('data-root')) || '../';
    var p = appNames ? Promise.resolve(appNames) : fetch(root + 'assets/app-names.json').then(function (r) { return r.ok ? r.json() : {}; }, function () { return {}; });
    return p.then(function (n) { appNames = n || {}; var x = appNames[id]; return x ? (isEn() ? x[1] : x[0]) : id; });
  }
  function showConnect(signedIn) {
    var code = pendingLink(), box = $('acctConnect');
    if (!code) { box.hidden = true; return; }
    if (!signedIn) {
      say($('acctNote'), 'כדי לחבר את האפליקציה, היכנסו קודם לחשבון (או צרו חשבון).', 'To connect your app, sign in first (or create an account).');
      return;
    }
    api('GET', '/v1/account/link/info?code=' + encodeURIComponent(code)).then(function (r) {
      if (!r.ok) { del(K.link); fail($('acctNote'), r); return; }
      return appName(r.body.appId).then(function (name) {
        box.hidden = false;
        $('acctConnectTitle').textContent = '';
        $('acctConnectTitle').appendChild(B('לחבר את ' + name + ' לחשבון?', 'Connect ' + name + ' to your account?'));
        $('acctConnectCheck').textContent = '';
        var c = el('b', 'acct-code', r.body.check);
        c.dir = 'ltr';
        $('acctConnectCheck').appendChild(B('בדקו שהאפליקציה מציגה את הקוד ', 'Check that the app shows the code '));
        $('acctConnectCheck').appendChild(c);
        if (r.body.linked) done(name);
        $('acctConnectGo').onclick = function () {
          $('acctConnectGo').disabled = true;
          api('POST', '/v1/account/link/confirm', { code: code }).then(function (x) {
            $('acctConnectGo').disabled = false;
            if (x.ok) done(name);
            else { del(K.link); fail($('acctConnectNote'), x); }
          });
        };
        $('acctConnectNo').onclick = function () { del(K.link); box.hidden = true; };
        box.scrollIntoView({ block: 'center' });
      });
    });
    function done(name) {
      del(K.link);
      $('acctConnectGo').hidden = true;
      $('acctConnectNo').hidden = true;
      say($('acctConnectNote'), name + ' מחוברת. אפשר לחזור לאפליקציה.', name + ' is connected. You can go back to the app.', 'ok');
    }
  }

  function showSignedOut() {
    hint(null);
    showConnect(false);
    $('acctGuest').hidden = false;
    $('acctIn').hidden = true;
  }

  function profileUrl(h) { return location.origin + '/@' + h; }

  function showAccount(acc, fresh) {
    hint(acc);
    /* Just signed in here, or came from MagmaOS (#next=magmaos): to the desktop once the
       account has its handle (a new account picks one first). */
    var next = null;
    try { next = sessionStorage.getItem('mg-next'); } catch (e) {}
    if (next === 'magmaos' && acc.handle) {
      try { sessionStorage.removeItem('mg-next'); } catch (e) {}
      location.href = ($('acctPage').getAttribute('data-root') || '../') + 'magmaos/';
      return;
    }
    showConnect(true);
    $('acctGuest').hidden = true;
    $('acctIn').hidden = false;
    var name = acc.displayName || '';
    $('acctAvatar').textContent = (name || acc.handle || '?').trim().charAt(0).toUpperCase();
    $('acctHello').textContent = '';
    $('acctHello').appendChild(name ? B('שלום, ' + name, 'Hi, ' + name) : B('שלום!', 'Hi!'));
    $('acctName').value = name;
    $('acctBio').value = acc.bio || '';
    $('acctHandle').value = acc.handle || '';
    $('acctStats').checked = acc.showStats !== false;
    var link = $('acctLink');
    link.hidden = !acc.handle;
    $('acctCopy').hidden = !acc.handle;
    if (acc.handle) {
      link.href = profileUrl(acc.handle);
      $('acctLinkTxt').textContent = location.host + '/@' + acc.handle;
    }
    if (acc.nextHandleChangeAt && acc.handle) {
      say($('acctHandleNote'), 'אפשר להחליף שוב ב־' + new Date(acc.nextHandleChangeAt).toLocaleDateString('he-IL'),
        'You can change it again on ' + new Date(acc.nextHandleChangeAt).toLocaleDateString('en-GB'));
    } else if (!acc.handle) {
      say($('acctHandleNote'), '9 עד 20 תווים: אותיות לטיניות, ספרות, _ ו־. זה יהיה הקישור שלכם.',
        '9 to 20 characters: Latin letters, digits, _ and . It becomes your link.');
    } else say($('acctHandleNote'), '');
    var ids = $('acctIds');
    ids.textContent = '';
    (acc.identities || []).forEach(function (i) {
      var li = el('li');
      li.appendChild(el('b', null, { google: 'Google', apple: 'Apple', facebook: 'Facebook', email: isEn() ? 'Email' : 'אימייל' }[i.provider] || i.provider));
      if (i.email) li.appendChild(el('span', 'acct-muted', ' ' + i.email));
      ids.appendChild(li);
    });
    var hasGoogle = (acc.identities || []).some(function (i) { return i.provider === 'google'; });
    $('acctAddGoogle').hidden = !CFG.google || hasGoogle;
    var hasFacebook = (acc.identities || []).some(function (i) { return i.provider === 'facebook'; });
    $('acctAddFacebook').hidden = !CFG.facebook || hasFacebook;
    if (fresh && !acc.handle) $('acctHandle').focus();
  }

  function patch(body, note) {
    return api('PATCH', '/v1/account', body).then(function (r) {
      if (r.ok) { showAccount(r.body); say(note, 'נשמר', 'Saved', 'ok'); } else fail(note, r);
    });
  }

  function wireAccount() {
    $('acctAgeGo').onclick = function () {
      if (pending) signin(pending.provider, pending.payload);
    };
    var goText = '';   // the button's own text, while a test account's password is asked
    $('acctEmailForm').onsubmit = function (e) {
      e.preventDefault();
      var note = $('acctEmailNote'), email = $('acctEmail').value.trim();
      if (!email) return;
      var pw = $('acctTestPw');
      if (pw && pw.dataset.email !== email) { pw.remove(); pw = null; $('acctEmailGo').innerHTML = goText; }
      if (pw) { if (pw.value) signin('password', { email: email, password: pw.value, zone: zone() }); return; }
      $('acctEmailGo').disabled = true;
      api('POST', '/v1/account/email/start', pendingLink() ? { email: email, link: pendingLink() } : { email: email })
        .then(function (r) {
          $('acctEmailGo').disabled = false;
          if (!r.ok) { fail(note, r); return; }
          if (r.body.password) {   // the stores' test accounts (server/api/app/testers.py): no mailbox needed
            pw = el('input');
            pw.id = 'acctTestPw'; pw.type = 'password'; pw.dir = 'ltr'; pw.required = true;
            pw.autocomplete = 'current-password'; pw.dataset.email = email;
            pw.placeholder = isEn() ? 'Password' : 'סיסמה';
            pw.setAttribute('aria-label', pw.placeholder);
            $('acctEmail').insertAdjacentElement('afterend', pw);
            goText = $('acctEmailGo').innerHTML;
            $('acctEmailGo').textContent = isEn() ? 'Sign in' : 'כניסה';
            say(note, 'חשבון בדיקה: מקלידים את הסיסמה ולוחצים כניסה.', 'Test account: type the password and press Sign in.');
            pw.focus();
            return;
          }
          say(note, 'שלחנו קישור כניסה ל־' + email + '. הוא תקף ל־15 דקות ועובד פעם אחת.',
            'We sent a sign-in link to ' + email + '. It works once, for 15 minutes.', 'ok');
          if (r.body.devLink) {   // test servers only (ROLE=test): no mail is sent
            var a = el('a', null, isEn() ? ' Open the test link' : ' לפתיחת קישור הבדיקה');
            a.href = r.body.devLink.replace(/^https?:\/\/[^/]+/, location.origin);
            note.appendChild(a);
          }
        });
    };
    var timer;
    $('acctHandle').oninput = function () {
      clearTimeout(timer);
      var h = $('acctHandle').value.trim(), note = $('acctHandleNote');
      if (!h) { say(note, ''); return; }
      timer = setTimeout(function () {
        api('GET', '/v1/account/handle/available?h=' + encodeURIComponent(h)).then(function (r) {
          if (!r.ok) { fail(note, r); return; }
          if (r.body.available) say(note, 'פנוי ✓', 'Available ✓', 'ok');
          else fail(note, { body: { error: 'handle_' + r.body.reason } });
        });
      }, 350);
    };
    $('acctHandleForm').onsubmit = function (e) {
      e.preventDefault();
      var note = $('acctHandleNote');
      api('POST', '/v1/account/handle', { handle: $('acctHandle').value.trim() }).then(function (r) {
        if (r.ok) {
          showAccount(r.body);
          say($('acctNote'), '');
          say(note, 'הכינוי נשמר. הקישור שלכם מופיע למעלה, אפשר לשתף אותו.', 'Handle saved. Your link is above; share it with friends.', 'ok');
        } else fail(note, r);
      });
    };
    $('acctProfileForm').onsubmit = function (e) {
      e.preventDefault();
      patch({ displayName: $('acctName').value, bio: $('acctBio').value }, $('acctProfileNote'));
    };
    $('acctStats').onchange = function () { patch({ showStats: $('acctStats').checked }, $('acctProfileNote')); };
    $('acctCopy').onclick = function () {
      var url = $('acctLink').href;
      if (navigator.share) { navigator.share({ url: url }).catch(function () {}); return; }
      try { navigator.clipboard.writeText(url); say($('acctHandleNote'), 'הקישור הועתק', 'Link copied', 'ok'); } catch (e) {}
    };
    $('acctSignOut').onclick = function () {
      api('POST', '/v1/account/signout', {}).then(function (r) {
        if (!r.ok && r.status !== 401) { fail($('acctNote'), r); return; }
        showSignedOut();
        say($('acctNote'), 'יצאתם מהחשבון בדפדפן הזה.', 'Signed out in this browser.', 'ok');
      });
    };
    $('acctDelete').onclick = function () {
      var q = isEn() ? 'Delete your Magmanet account? Your handle and sign-in methods are deleted; each app keeps its own data, which you can delete in that app.'
        : 'למחוק את חשבון מגמנט? הכינוי ושיטות הכניסה יימחקו; כל אפליקציה שומרת את הנתונים שלה, ואפשר למחוק אותם בתוך האפליקציה.';
      if (!window.confirm(q)) return;
      api('DELETE', '/v1/account').then(function (r) {
        if (!r.ok) { fail($('acctNote'), r); return; }
        showSignedOut();
        say($('acctNote'), 'החשבון נמחק.', 'Your account was deleted.', 'ok');
      });
    };
  }

  /* Google Identity Services and Sign in with Apple load only when the owner set their ids
     (meta mg-google / mg-apple) and only on this page. */
  function loadScript(src) {
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  var addGoogle = false;
  function setupGoogle() {
    if (!CFG.google) return;
    loadScript('https://accounts.google.com/gsi/client').then(function () {
      google.accounts.id.initialize({
        client_id: CFG.google,
        callback: function (resp) {
          if (addGoogle) {
            addGoogle = false;
            api('POST', '/v1/account/identities/google', { idToken: resp.credential }).then(function (r) {
              if (r.ok) { showAccount(r.body.account); say($('acctProfileNote'), 'Google נוסף לחשבון', 'Google added to your account', 'ok'); } else fail($('acctProfileNote'), r);
            });
          } else signin('google', { idToken: resp.credential });
        },
      });
      $('acctAddGoogle').onclick = function () { addGoogle = true; google.accounts.id.prompt(); };
      // Google draws the button at a fixed width (400 at most): as wide as the card's other buttons.
      var w = $('acctProviders').clientWidth || Math.min(380, document.documentElement.clientWidth - 66);
      google.accounts.id.renderButton($('acctGoogle'), { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'center', width: Math.min(400, w), locale: isEn() ? 'en' : 'he' });
      $('acctGoogle').hidden = false;
    }, function () {});
  }
  function setupApple() {
    if (!CFG.apple) return;
    loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/' + (isEn() ? 'en_US' : 'he_IL') + '/appleid.auth.js').then(function () {
      AppleID.auth.init({ clientId: CFG.apple, scope: 'name email', redirectURI: location.origin + '/account/', usePopup: true });
      var b = $('acctApple');
      b.hidden = false;
      b.onclick = function () {
        AppleID.auth.signIn().then(function (d) { signin('apple', { idToken: d.authorization.id_token }); }, function () {});
      };
    }, function () {});
  }

  /* Facebook Login without Facebook's script: a plain redirect to Facebook's sign-in page,
     which sends the person back to this page with #access_token=...&state=... (the server
     checks the token with Facebook). Nothing from Facebook loads until someone taps the button.
     The state (random, kept for this tab) says the answer is ours and whether it adds Facebook
     to the signed-in account. Facebook's App settings must list this page as a redirect URI. */
  var FB_DIALOG = 'https://www.facebook.com/v23.0/dialog/oauth';
  function facebookGo(add) {
    var bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    var state = Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    try { sessionStorage.setItem('mg-fb-state', JSON.stringify({ s: state, add: !!add, by: (($('acctBirth') || {}).value || '') })); } catch (e) { return; }
    location.href = FB_DIALOG + '?' + new URLSearchParams({
      client_id: CFG.facebook, redirect_uri: location.origin + location.pathname,
      response_type: 'token', scope: 'public_profile,email', state: state,
      locale: isEn() ? 'en_US' : 'he_IL',
    }).toString();
  }
  function setupFacebook() {
    if (!CFG.facebook) return;
    var b = $('acctFacebook');
    b.hidden = false;
    b.onclick = function () { facebookGo(false); };
    $('acctAddFacebook').onclick = function () { facebookGo(true); };
  }
  function facebookReturn() {
    // The token comes in the #hash; a cancel or an error may come in the ?query instead.
    var q = new URLSearchParams((location.hash || '').replace(/^#/, '')), saved = null;
    if (!q.get('access_token') && !q.get('error')) q = new URLSearchParams(location.search);
    if (!q.get('state') || (!q.get('access_token') && !q.get('error'))) return false;
    try { saved = JSON.parse(sessionStorage.getItem('mg-fb-state')); sessionStorage.removeItem('mg-fb-state'); } catch (e) {}
    var keep = new URLSearchParams(location.search);
    ['state', 'error', 'error_reason', 'error_code', 'error_description', 'error_message'].forEach(function (k) { keep.delete(k); });
    try { history.replaceState(null, '', location.pathname + (keep.toString() ? '?' + keep.toString() : '')); } catch (e) {}
    var token = q.get('access_token');
    if (!saved || saved.s !== q.get('state') || !token) {
      loadAccount();
      if (q.get('error') !== 'access_denied') say($('acctNote'), 'הכניסה עם Facebook לא הושלמה. נסו שוב.', 'Facebook sign-in didn\'t finish. Try again.', 'bad');
      return true;
    }
    if (saved.add) {
      api('POST', '/v1/account/identities/facebook', { idToken: token }).then(function (r) {
        loadAccount();
        if (r.ok) say($('acctProfileNote'), 'Facebook נוסף לחשבון', 'Facebook added to your account', 'ok'); else fail($('acctProfileNote'), r);
      });
      return true;
    }
    if (saved.by && $('acctBirth')) $('acctBirth').value = saved.by;
    signin('facebook', { idToken: token }).then(function (ok) { if (!ok && !pending) loadAccount(); });
    return true;
  }

  function initAccount() {
    wireAccount();
    setupGoogle();
    setupApple();
    setupFacebook();
    $('acctProviders').hidden = !CFG.google && !CFG.apple && !CFG.facebook;
    // The email link: account/#t=<token> (ACCOUNT_EMAIL_LINK_URL on the server). Also when
    // the link opens in this same tab (only the #hash changes, the page doesn't reload).
    linkFromHash();
    window.addEventListener('hashchange', function () {
      linkFromHash();
      if (!emailLink() && pendingLink()) loadAccount();
    });
    /* Signed in and opened account/ plainly (a bookmark, the address bar): to the desktop.
       account/?manage=1 (the header's "My account", MagmaOS settings) and any #hash
       (#delete, #link=, #t=) stay on this page. */
    if (!location.hash && !/(?:^|[?&])manage=1(?:&|$)/.test(location.search.slice(1)) && !pendingLink()) {
      try { sessionStorage.setItem('mg-next', 'magmaos'); } catch (e) {}
    }
    if (!emailLink() && !facebookReturn()) loadAccount();
  }
  function emailLink() {
    var m = (location.hash || '').match(/[#&]t=([A-Za-z0-9_-]{20,200})/);
    if (!m) return false;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    signin('email', { token: m[1] }).then(function (ok) { if (!ok && !pending) loadAccount(); });
    return true;
  }

  /* ---------------------------------------------------------------- public profile */
  function profileHandle() {
    var m = location.pathname.match(/\/@([A-Za-z0-9_.]{1,20})\/?$/);
    if (m) return m[1];
    var h = (location.hash || '').replace(/^#@?/, '') || new URLSearchParams(location.search).get('h') || '';
    return /^[A-Za-z0-9_.]{1,20}$/.test(h) ? h : '';
  }
  function initProfile(box) {
    var h = profileHandle();
    if (!h) { say($('profNote'), 'לא צוין כינוי.', 'No handle given.', 'bad'); return; }
    api('GET', '/v1/u/' + encodeURIComponent(h)).then(function (r) {
      if (r.ok && r.body.redirect) { location.replace(location.origin + '/@' + r.body.redirect); return; }
      if (!r.ok) {
        if (r.status === 404) say($('profNote'), 'אין פרופיל בשם @' + h + '.', 'There’s no profile called @' + h + '.', 'bad');
        else fail($('profNote'), r);
        return;
      }
      renderProfile(box, r.body);
    });
  }
  function renderProfile(box, p) {
    var name = p.displayName || p.handle;
    document.title = name + ' (@' + p.handle + ') | Magmanet';
    $('profNote').hidden = true;
    $('profCard').hidden = false;
    $('profAvatar').textContent = name.trim().charAt(0).toUpperCase();
    $('profName').textContent = name;
    $('profHandle').textContent = '@' + p.handle;
    $('profBio').textContent = p.bio || '';
    $('profSince').textContent = '';
    if (p.createdAt) {
      var d = new Date(p.createdAt);
      $('profSince').appendChild(B('במגמנט מאז ' + d.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' }),
        'On Magmanet since ' + d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })));
    }
    var games = $('profGames');
    games.textContent = '';
    var list = p.games || [];
    $('profGamesBox').hidden = !list.length;
    var root = box.getAttribute('data-root') || '/';
    var me = get(K.hint);
    if (me) $('profCta').hidden = true;   // signed in already
    if (me && (me.h || '').toLowerCase() !== p.handle.toLowerCase()) {
      $('profMsg').hidden = false;
      $('profMsg').href = root + 'messages/#to=' + encodeURIComponent(p.handle);
    }
    var names = {};
    fetch(root + 'assets/app-names.json').then(function (r) { return r.ok ? r.json() : {}; }, function () { return {}; }).then(function (n) {
      names = n || {};
      Array.prototype.forEach.call(games.querySelectorAll('[data-app]'), function (b) {
        var x = names[b.getAttribute('data-app')];
        if (x) b.textContent = isEn() ? x[1] : x[0];
      });
    });
    list.forEach(function (g) {
      var a = el('a', 'prof-game');
      a.href = root + 'apps/' + encodeURIComponent(g.appId) + '/?src=u_' + encodeURIComponent(p.handle).slice(0, 12);
      var img = el('img');
      img.src = root + 'img/icons/' + encodeURIComponent(g.appId) + '-192.png';
      img.alt = ''; img.width = 48; img.height = 48; img.loading = 'lazy';
      img.onerror = function () { img.style.visibility = 'hidden'; };
      a.appendChild(img);
      var t = el('div', 'prof-game-txt');
      var nm = el('b', null, g.appId);
      nm.setAttribute('data-app', g.appId);
      t.appendChild(nm);
      var bits = [];
      if (g.card && g.card.level) bits.push((isEn() ? 'Level ' : 'שלב ') + g.card.level);
      if (g.card && g.card.trophies) bits.push('🏆 ' + g.card.trophies);
      (g.ranks || []).slice(0, 2).forEach(function (rk) { bits.push('#' + rk.rank + ' ' + rk.board); });
      if (bits.length) t.appendChild(el('span', 'acct-muted', bits.join(' · ')));
      a.appendChild(t);
      games.appendChild(a);
    });
    var share = $('profShare');
    share.onclick = function () {
      var url = location.origin + '/@' + p.handle;
      if (navigator.share) navigator.share({ title: name, url: url }).catch(function () {});
      else { try { navigator.clipboard.writeText(url); share.classList.add('done'); } catch (e) {} }
    };
    // Keep the pretty address (u/#handle -> /@handle) when the site serves it (404.html).
    if (box.getAttribute('data-pretty') === '1' && location.pathname.indexOf('/@') !== 0) {
      try { history.replaceState(null, '', '/@' + p.handle); } catch (e) {}
    }
  }

  /* ---------------------------------------------------------------- messages (messages/)
   * Text only: every message goes in with textContent, so links stay plain text.
   * #c=<conversation id> opens one, #to=<handle> starts one. */
  var MERR = {
    too_young: ['ההודעות למבוגרים מגיל 18.', 'Messages are for ages 18 and up.'],
    cannot_message: ['אי אפשר לשלוח הודעה לחשבון הזה.', 'You can’t message this account.'],
    request_pending: ['ההודעה הראשונה ממתינה לאישור. אפשר לכתוב שוב אחרי שיאשרו.', 'Your first message is waiting for them to accept it.'],
    not_found: ['לא מצאנו את החשבון או השיחה.', 'We couldn’t find that account or conversation.'],
    self: ['זה אתם :)', 'That’s you :)'],
    text_invalid: ['ההודעה ריקה או ארוכה מ־1,000 תווים.', 'The message is empty or longer than 1,000 characters.'],
    text_not_allowed: ['יש בהודעה מילים שאסור לשלוח.', 'The message has words that aren’t allowed.'],
    account_suspended: ['החשבון הושעה.', 'This account is suspended.'],
    wrong_app: ['ההודעות זמינות רק באתר.', 'Messages are only on the site.'],
  };
  function mfail(note, r) {
    var c = (r && r.body && r.body.error) || 'offline';
    var m = MERR[c] || ERR[c] || (c.indexOf('rate') >= 0 ? ERR.rate_limited : null);
    if (m) say(note, m[0], m[1], 'bad'); else fail(note, r);
  }
  function when(iso) {
    if (!iso) return '';
    var d = new Date(iso), now = new Date(), loc = isEn() ? 'en-GB' : 'he-IL';
    return d.toDateString() === now.toDateString()
      ? d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString(loc, { day: 'numeric', month: 'short' });
  }
  function initMessages(box) {
    var root = box.getAttribute('data-root') || '../';
    var cur = null, curTo = null, oldest = null, timer = null, reportMsg = null;
    function call(method, path, body) { return api(method, '/v1/messages' + path, body); }
    function who(w) {
      if (!w || w.deleted) return B('חשבון שנמחק', 'Deleted account');
      var f = document.createDocumentFragment();
      f.appendChild(el('b', null, w.displayName || '@' + w.handle));
      if (w.displayName) { var h = el('span', 'msg-handle', '@' + w.handle); h.dir = 'ltr'; f.appendChild(h); }
      return f;
    }
    function signedOut() {
      $('msgApp').hidden = true; $('msgOut').hidden = false;
    }
    function inbox() {
      return call('GET', '').then(function (r) {
        if (!r.ok) {
          if (r.body.error === 'no_account' || r.status === 401) { signedOut(); return; }
          $('msgApp').hidden = true; mfail($('msgNote'), r); return;
        }
        $('msgOut').hidden = true; $('msgApp').hidden = false;
        $('msgDmFrom').value = r.body.dmFrom || 'everyone';
        var list = $('msgThreads');
        list.textContent = '';
        if (!r.body.items.length) list.appendChild(el('p', 'acct-muted')).appendChild(B('אין עדיין שיחות. כתבו כינוי למעלה כדי להתחיל.', 'No conversations yet. Type a handle above to start one.'));
        r.body.items.forEach(function (t) {
          var a = el('a', 'msg-thread' + (t.id === cur ? ' on' : '') + (t.unread && t.status !== 'requested' ? ' unread' : ''));
          a.href = '#c=' + t.id;
          a.setAttribute('role', 'listitem');
          var top = el('div', 'msg-thread-top');
          top.appendChild(who(t.with));
          top.appendChild(el('time', 'msg-time', when(t.lastAt)));
          a.appendChild(top);
          var sub = el('div', 'msg-preview');
          if (t.status === 'request') sub.appendChild(el('span', 'msg-tag')).appendChild(B('בקשה', 'Request'));
          if (t.status === 'requested') sub.appendChild(el('span', 'msg-tag')).appendChild(B('ממתין', 'Pending'));
          var prev = t.last ? (t.last.removed ? '' : t.last.text) : '';
          sub.appendChild(el('span', null, (t.last && t.last.mine ? (isEn() ? 'You: ' : 'אתם: ') : '') + prev.slice(0, 80)));
          if (t.unread && t.status !== 'requested') { var n = el('span', 'msg-badge', String(t.unread)); n.setAttribute('aria-label', t.unread + (isEn() ? ' unread' : ' שלא נקראו')); sub.appendChild(n); }
          a.appendChild(sub);
          list.appendChild(a);
        });
        blocks();
      });
    }
    function blocks() {
      call('GET', '/blocks').then(function (r) {
        var b = $('msgBlocks'); b.textContent = '';
        if (!r.ok || !r.body.items.length) { b.appendChild(B('לא חסמתם אף אחד.', 'You haven’t blocked anyone.')); return; }
        r.body.items.forEach(function (p) {
          if (!p.handle) return;
          var row = el('div', 'acct-row');
          var h = el('span', null, '@' + p.handle); h.dir = 'ltr'; row.appendChild(h);
          var u = el('button', 'pill-btn'); u.type = 'button'; u.appendChild(B('ביטול חסימה', 'Unblock'));
          u.onclick = function () { call('DELETE', '/blocks/' + encodeURIComponent(p.handle)).then(inbox); };
          row.appendChild(u); b.appendChild(row);
        });
      });
    }
    function bubble(m) {
      var d = el('div', 'msg-bubble' + (m.mine ? ' mine' : ''));
      d.setAttribute('data-id', m.id);
      var t = el('div', 'msg-text');
      if (m.removed) { t.className += ' removed'; t.appendChild(B('ההודעה הוסרה', 'Message removed')); }
      else { t.textContent = m.text; t.dir = 'auto'; }
      d.appendChild(t);
      var meta = el('div', 'msg-meta');
      meta.appendChild(el('time', null, when(m.at)));
      if (!m.mine && !m.removed) {
        var rep = el('button', 'msg-report'); rep.type = 'button';
        rep.appendChild(B('דיווח', 'Report'));
        rep.onclick = function () { openReport(m.id); };
        meta.appendChild(rep);
      }
      d.appendChild(meta);
      return d;
    }
    function show(view) {
      $('msgView').hidden = !view; $('msgEmpty').hidden = !!view;
      box.classList.toggle('msg-open', !!view);
    }
    function openThread(id, keepScroll) {
      return call('GET', '/' + encodeURIComponent(id)).then(function (r) {
        if (location.hash !== '#c=' + id) return;   // left it while it loaded
        if (!r.ok) { mfail($('msgNote'), r); show(false); cur = null; return; }
        var t = r.body; cur = t.id; curTo = null;
        show(true);
        $('msgWith').textContent = ''; $('msgWith').appendChild(who(t.with));
        $('msgWith').href = t.with && t.with.handle ? root + '@' + t.with.handle : '#';
        $('msgWith').onclick = function (e) { if (t.with && t.with.handle) { e.preventDefault(); location.href = '/@' + t.with.handle; } };
        $('msgBlock').hidden = !(t.with && t.with.handle) || t.blocked;
        $('msgReq').hidden = t.status !== 'request';
        var items = $('msgItems'), atEnd = items.scrollHeight - items.scrollTop - items.clientHeight < 40;
        items.textContent = '';
        t.messages.forEach(function (m) { items.appendChild(bubble(m)); });
        oldest = t.messages.length ? t.messages[0].id : null;
        $('msgMore').hidden = !t.more;
        var wait = t.status === 'requested';
        $('msgForm').hidden = t.blocked || !(t.with && t.with.handle);
        $('msgText').disabled = wait;
        say($('msgSendNote'), wait ? 'ההודעה הראשונה ממתינה לאישור. אפשר לכתוב שוב אחרי שיאשרו.' : (t.status === 'request' ? 'תשובה מאשרת את הבקשה.' : ''),
          wait ? 'Your first message is waiting for them to accept it.' : (t.status === 'request' ? 'Replying accepts the request.' : ''));
        if (!keepScroll || atEnd) items.scrollTop = items.scrollHeight;
        if (t.unread) call('POST', '/' + t.id + '/read').then(inbox);
        else Array.prototype.forEach.call($('msgThreads').children, function (a) { a.classList.toggle('on', a.getAttribute('href') === '#c=' + t.id); });
      });
    }
    function startTo(handle) {
      cur = null; curTo = handle.replace(/^@/, '');
      show(true);
      $('msgWith').textContent = ''; var h = el('b', null, '@' + curTo); h.dir = 'ltr'; $('msgWith').appendChild(h);
      $('msgWith').href = '/@' + curTo; $('msgWith').onclick = null;
      $('msgBlock').hidden = true; $('msgReq').hidden = true; $('msgMore').hidden = true;
      $('msgItems').textContent = ''; $('msgForm').hidden = false; $('msgText').disabled = false;
      say($('msgSendNote'), 'הודעה ראשונה למי שאינו חבר במשחק נשלחת כבקשה.', 'A first message to someone who isn’t your friend in a game goes as a request.');
      $('msgText').focus();
    }
    function route() {
      var h = location.hash || '';
      /* #to=<handle>&draft=<text> (MagmaOS Assistant): the text waits in the box; only the person's Send sends it */
      var c = h.match(/^#c=([A-Za-z0-9]{1,32})$/), to = h.match(/^#to=@?([A-Za-z0-9_.]{1,20})(?:&draft=([^&]{0,24000}))?$/);
      say($('msgNote'), '');
      if (c) openThread(c[1]);
      else if (to) { startTo(to[1]); if (to[2]) { try { $('msgText').value = decodeURIComponent(to[2]).slice(0, 2000); } catch (e) {} } }
      else { cur = null; curTo = null; show(false); }
    }
    $('msgNewForm').onsubmit = function (e) {
      e.preventDefault();
      var h = $('msgNewHandle').value.trim().replace(/^@/, '');
      if (h) { location.hash = '#to=' + h; $('msgNewHandle').value = ''; }
    };
    $('msgBack').onclick = function () { location.hash = ''; };
    $('msgForm').onsubmit = function (e) {
      e.preventDefault();
      var text = $('msgText').value.trim(), btn = $('msgSend');
      if (!text) return;
      btn.disabled = true;
      var p = curTo ? call('POST', '', { handle: curTo, text: text }) : call('POST', '/' + encodeURIComponent(cur), { text: text });
      p.then(function (r) {
        btn.disabled = false;
        if (!r.ok) { mfail($('msgSendNote'), r); return; }
        $('msgText').value = '';
        if (curTo) { location.hash = '#c=' + r.body.thread.id; inbox(); return; }
        openThread(cur).then(inbox);
      });
    };
    $('msgText').onkeydown = function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(pointer: fine)').matches) { e.preventDefault(); $('msgForm').requestSubmit(); }
    };
    $('msgMore').onclick = function () {
      call('GET', '/' + encodeURIComponent(cur) + '?before=' + oldest).then(function (r) {
        if (!r.ok) return;
        var items = $('msgItems'), h = items.scrollHeight, first = items.firstChild;
        r.body.messages.forEach(function (m) { items.insertBefore(bubble(m), first); });
        if (r.body.messages.length) oldest = r.body.messages[0].id;
        $('msgMore').hidden = !r.body.more;
        items.scrollTop = items.scrollHeight - h;
      });
    };
    $('msgAccept').onclick = function () { call('POST', '/' + cur + '/accept').then(function () { openThread(cur).then(inbox); }); };
    $('msgDecline').onclick = function () { call('POST', '/' + cur + '/decline').then(function () { location.hash = ''; inbox(); }); };
    $('msgBlock').onclick = function () {
      var w = $('msgWith').textContent;
      if (!confirm(isEn() ? 'Block ' + w + '? Neither of you can message the other.' : 'לחסום את ' + w + '? אף אחד מכם לא יוכל לשלוח הודעות לשני.')) return;
      var handle = ($('msgWith').getAttribute('href') || '').split('@')[1];
      call('POST', '/blocks', { handle: handle }).then(function (r) {
        if (!r.ok) { mfail($('msgSendNote'), r); return; }
        location.hash = ''; inbox();
      });
    };
    $('msgDmFrom').onchange = function () {
      call('PATCH', '/settings', { dmFrom: $('msgDmFrom').value }).then(function (r) {
        if (r.ok) say($('msgSetNote'), 'נשמר', 'Saved', 'ok'); else mfail($('msgSetNote'), r);
      });
    };
    function openReport(id) {
      reportMsg = id;
      say($('msgReportNote'), '');
      $('msgReportNoteTxt').value = '';
      var d = $('msgReportDlg');
      if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    }
    $('msgReportCancel').onclick = function () { $('msgReportDlg').close(); };
    $('msgReportGo').onclick = function () {
      call('POST', '/reports', { threadId: cur, messageId: reportMsg, reason: $('msgReportReason').value, note: $('msgReportNoteTxt').value.trim() }).then(function (r) {
        if (!r.ok) { mfail($('msgReportNote'), r); return; }
        $('msgReportDlg').close();
        say($('msgSendNote'), 'תודה. הדיווח נשלח ונבדוק אותו. אפשר גם לחסום.', 'Thanks. We’ll look at your report. You can also block them.', 'ok');
      });
    };
    window.addEventListener('hashchange', route);
    inbox().then(route);
    function tick() {
      if (document.hidden || $('msgApp').hidden) return;
      inbox();
      if (cur && !$('msgText').value) openThread(cur, true);
    }
    timer = setInterval(tick, 20000);
    document.addEventListener('visibilitychange', tick);
  }

  /* For MagmaOS (magmaos/): calls as the signed-in browser. The session is an HttpOnly
     cookie on the account host; nothing here can read it. signedIn() is only the hint:
     a call answers 401 not_signed_in when the session is gone. */
  window.MgAccount = {
    signedIn: function () { return !!get(K.hint); },
    call: api,
    base: API,   /* the account host, for the Assistant's streamed requests (fetch with credentials: 'include') */
    signOut: function () {
      return api('POST', '/v1/account/signout', {}).then(function (r) { hint(null); return r; });
    },
  };
  /* ---------------------------------------------------------------- app requests (requests/)
   * People's words go in with textContent only. */
  var QERR = {
    text_short: ['כתבו עוד כמה מילים, לפחות 10 תווים.', 'Write a little more, at least 10 characters.'],
    text_invalid: ['עד 500 תווים, טקסט בלבד.', 'Up to 500 characters, text only.'],
    requests_today: ['הגעתם ל־3 בקשות ביממה. אפשר להמשיך מחר.', 'That’s 3 requests in a day. You can ask again tomorrow.'],
    request_closed: ['ההצבעה לבקשה הזו נסגרה.', 'Voting for this request is over.'],
    request_shown: ['הבקשה כבר מוצגת ברשימה.', 'This request is already in the list.'],
    not_found: ['הבקשה כבר לא ברשימה.', 'This request is no longer in the list.'],
  };
  /* The same codes about a message in the conversation. */
  var QMERR = {
    text_short: ['כתבו משהו לפני השליחה.', 'Write something first.'],
    text_invalid: ['עד 1,000 תווים, טקסט בלבד.', 'Up to 1,000 characters, text only.'],
    messages_today: ['הגעתם ל־30 הודעות ביממה. אפשר להמשיך מחר.', 'That’s 30 messages in a day. You can write again tomorrow.'],
    not_found: ['הבקשה הזו כבר לא קיימת.', 'This request no longer exists.'],
  };
  var QST = { 'new': ['פתוחה להצבעה', 'Open for votes'], planned: ['מתוכננת', 'Planned'], built: ['מוכנה', 'Built'], declined: ['לא נבנה אותה', 'Not planned'] };
  function initRequests(box) {
    var root = box.getAttribute('data-root') || '../', names = null, index = null, timer = null, talks = {}, wanted = '';
    function call(method, path, body) { return api(method, '/v1/account/requests' + path, body); }
    function qfail(note, r, errs) {
      var m = (errs || QERR)[(r && r.body && r.body.error) || ''];
      if (m) say(note, m[0], m[1], 'bad'); else fail(note, r);
    }
    function appLink(d, he, en) {
      var a = el('a');
      a.href = root + 'apps/' + encodeURIComponent(d) + '/';
      if (window.top !== window) { a.target = '_blank'; a.rel = 'noopener'; }
      a.appendChild(B(he, en));
      return a;
    }
    function details(li, r) {
      if (r.reply) { var p = el('p', 'rq-reply', r.reply); p.dir = 'auto'; li.appendChild(p); }
      if (r.status === 'built' && r.appDir) li.appendChild(appLink(r.appDir, 'לאפליקציה', 'See the app'));
    }
    function votes(n) { return B(n === 1 ? 'קול אחד' : n + ' קולות', n === 1 ? '1 vote' : n + ' votes'); }
    function tag(st, hidden) {
      var s = el('span', 'msg-tag'), t = hidden && st === 'new' ? ['התקבלה', 'Received'] : QST[st] || QST['new'];
      s.appendChild(B(t[0], t[1]));
      return s;
    }
    function shownItem(r) {
      var li = el('li', 'rq-item'), b = el('button', 'pill-btn rq-vote'), main = el('div', 'rq-main'), t = el('p', 'rq-text', r.text);
      t.dir = 'auto';
      t.id = 'rq' + r.id;
      b.type = 'button';
      function draw() {
        b.textContent = '';
        b.appendChild(el('span', null, r.voted ? '✓ ' : '▲ ')).setAttribute('aria-hidden', 'true');
        b.appendChild(votes(r.votes));
        b.setAttribute('aria-pressed', r.voted ? 'true' : 'false');
      }
      b.setAttribute('aria-describedby', t.id);
      b.disabled = r.status === 'built';
      b.addEventListener('click', function () {
        b.disabled = true;
        call(r.voted ? 'DELETE' : 'PUT', '/' + r.id + '/vote').then(function (x) {
          b.disabled = false;
          if (!x.ok) { if (x.status === 401) { load(); return; } qfail($('reqVoteNote'), x); return; }
          say($('reqVoteNote'), '', '');
          r.voted = x.body.voted; r.votes = x.body.votes;
          draw();
        });
      });
      draw();
      main.appendChild(t);
      if (r.status !== 'new') main.appendChild(tag(r.status));
      details(main, r);
      li.appendChild(b); li.appendChild(main);
      return li;
    }
    /* What a status change says in the conversation. `again`: the app was ready once before. */
    function news(st, again) {
      if (st === 'planned') return again ? ['אישרנו את השיפורים. עובדים עליהם.', 'We approved your changes and are working on them.'] : ['אישרנו! האפליקציה בתור לבנייה.', 'Approved! Your app is in line to be built.'];
      if (st === 'built') return again ? ['🎉 העדכון מוכן. נסו וספרו לנו.', '🎉 The update is ready. Try it and tell us.'] : ['🎉 האפליקציה מוכנה! נסו אותה וכתבו כאן מה לשפר.', '🎉 Your app is ready! Try it and write here what to improve.'];
      if (st === 'declined') return ['לא נבנה את האפליקציה הזו.', 'We won’t build this one.'];
      return ['משהו השתנה בבקשה.', 'Something changed in this request.'];
    }
    /* The conversation about one of my requests. One per request, kept while the list is drawn again, so half-typed text stays. */
    function talk(r) {
      var box = el('div', 'rq-talk'), log = el('div', 'rq-log'), f = el('form', 'msg-compose'), ta = el('textarea'), b = el('button', 'btn'), note = el('p', 'acct-note'), last = -1, busy = false, st = r.status;
      var lab = el('label', 'rq-hint');
      ta.id = 'rqm' + r.id; ta.rows = 2; ta.maxLength = 1000; ta.dir = 'auto';
      lab.htmlFor = ta.id;
      lab.appendChild(B('איך היא צריכה להיראות? מה הכי חשוב? מה לשפר? בלי פרטים אישיים.', 'How should it look? What matters most? What should change? No personal details.'));
      log.setAttribute('role', 'log'); log.tabIndex = 0;
      log.setAttribute('aria-label', isEn() ? 'Conversation about this request' : 'השיחה על הבקשה');
      note.setAttribute('role', 'status');
      b.type = 'submit'; b.appendChild(B('שליחה', 'Send'));
      f.appendChild(ta); f.appendChild(b);
      box.appendChild(log); box.appendChild(lab); box.appendChild(f); box.appendChild(note);
      function draw(x) {
        var again = false, end = x.events.length ? x.events[x.events.length - 1].id : 0, bottom = last < 0 || log.scrollHeight - log.scrollTop - log.clientHeight < 40;
        if (x.request.status !== st && document.activeElement !== ta) { st = x.request.status; load(); }   /* the list above still shows the old one */
        if (end === last) return;
        last = end;
        log.textContent = '';
        if (!x.events.length) log.appendChild(el('p', 'acct-muted')).appendChild(B('כאן מדברים איתנו על האפליקציה. כל מה שתכתבו יגיע למי שבונה אותה.', 'Talk to us about your app here. What you write reaches the people and tools that build it.'));
        x.events.forEach(function (e) {
          var when = new Date(e.at).toLocaleString(isEn() ? 'en' : 'he', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
          if (e.kind === 'status') {
            var p = el('p', 'rq-event'), n = news(e.text, again);
            p.appendChild(B(n[0], n[1]));
            if (e.text === 'built') { again = true; if (x.request.appDir) { p.appendChild(document.createTextNode(' ')); p.appendChild(appLink(x.request.appDir, 'לאפליקציה', 'See the app')); } }
            p.appendChild(el('span', 'msg-meta', when));
            log.appendChild(p);
            return;
          }
          var m = el('div', 'msg-bubble' + (e.by === 'person' ? ' mine' : '')), t = el('div', 'msg-text', e.text), meta = el('div', 'msg-meta');
          t.dir = 'auto';
          if (e.by !== 'person') meta.appendChild(el('span', null, 'Magmanet'));
          meta.appendChild(el('span', null, when));
          m.appendChild(t); m.appendChild(meta);
          log.appendChild(m);
        });
        if (bottom) log.scrollTop = log.scrollHeight;
        if (end) call('POST', '/' + r.id + '/read', { upTo: end });
      }
      function refresh() {
        return call('GET', '/' + r.id + '/log').then(function (x) {
          if (x.ok) draw(x.body);
          else if (last < 0 || x.status === 404 || x.status === 401) qfail(note, x, QMERR);
        });
      }
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var text = ta.value.trim();
        if (busy) return;
        if (!text) { say(note, QMERR.text_short[0], QMERR.text_short[1], 'bad'); ta.focus(); return; }
        busy = b.disabled = true;
        call('POST', '/' + r.id + '/messages', { text: text }).then(function (x) {
          busy = b.disabled = false;
          if (!x.ok) { qfail(note, x, QMERR); return; }
          if (ta.value.trim() === text) ta.value = '';
          say(note, '', '');
          refresh().then(function () { log.scrollTop = log.scrollHeight; });
        });
      });
      return { box: box, refresh: refresh, focus: function () { box.scrollIntoView({ block: 'end', behavior: 'instant' }); ta.focus({ preventScroll: true }); } };
    }
    /* requests/#r=<id>: from MagmaOS's bell, straight to that conversation. */
    function fromHash() { var m = /^#r=(\d{1,18})$/.exec(location.hash); if (m) wanted = m[1]; return !!m; }
    window.addEventListener('hashchange', function () { if (fromHash()) load(); });
    document.addEventListener('visibilitychange', poll);
    setInterval(poll, 20000);
    function poll() { if (!document.hidden && !$('reqApp').hidden) Object.keys(talks).forEach(function (id) { if (talks[id].open) talks[id].refresh(); }); }
    function myItem(r) {
      var li = el('li', 'rq-item'), main = el('div', 'rq-main'), t = el('p', 'rq-text', r.text);
      t.dir = 'auto';
      main.appendChild(t);
      main.appendChild(tag(r.status, !r.public));
      if (r.public) main.appendChild(el('span', 'acct-muted')).appendChild(votes(r.votes));
      details(main, r);
      var tb = el('button', 'pill-btn rq-talkbtn'), c = talks[r.id];
      tb.type = 'button';
      function label(n) {
        tb.textContent = '';
        tb.appendChild(B('💬 שיחה על האפליקציה', '💬 Talk about this app'));
        if (n) { var bd = el('span', 'msg-badge', String(n)); bd.setAttribute('aria-label', isEn() ? n + ' new' : n + ' חדשות'); tb.appendChild(bd); }
        tb.setAttribute('aria-expanded', c && c.open ? 'true' : 'false');
      }
      function open(on, focus) {
        if (!c) c = talks[r.id] = talk(r);
        c.open = on;
        if (on) { li.appendChild(c.box); c.refresh().then(function () { if (focus) c.focus(); }); } else c.box.remove();
        label(on ? 0 : r.unread);
        if (on) r.unread = 0;
      }
      tb.addEventListener('click', function () { open(!(c && c.open), true); });
      main.appendChild(tb);
      if (String(r.id) === wanted) { wanted = ''; open(true, true); } else if (c && c.open) open(true); else label(r.unread);
      li.insertBefore(main, li.firstChild);
      if (!r.public) {
        var x = el('button', 'pill-btn');
        x.type = 'button';
        x.appendChild(B('מחיקה', 'Delete'));
        x.addEventListener('click', function () {
          if (!window.confirm(isEn() ? 'Delete this request and the conversation about it?' : 'למחוק את הבקשה ואת השיחה עליה?')) return;
          x.disabled = true;
          call('DELETE', '/' + r.id).then(function (y) { if (y.ok) load(); else { x.disabled = false; qfail($('reqVoteNote'), y); } });
        });
        li.insertBefore(x, main.nextSibling);
      }
      return li;
    }
    function load() {
      return call('GET', '').then(function (r) {
        if (!r.ok) {
          $('reqApp').hidden = true;
          $('reqOut').hidden = r.status !== 401;
          if (r.status !== 401) qfail($('reqNote'), r);
          return;
        }
        say($('reqNote'), '', '');
        $('reqOut').hidden = true; $('reqApp').hidden = false;
        var items = $('reqItems'), mine = $('reqMine');
        items.textContent = ''; mine.textContent = '';
        r.body.items.forEach(function (x) { items.appendChild(shownItem(x)); });
        if (!r.body.items.length) items.appendChild(el('li', 'acct-muted')).appendChild(B('עוד אין בקשות ברשימה. אולי שלכם תהיה הראשונה?', 'No requests in the list yet. Yours could be the first.'));
        r.body.mine.forEach(function (x) { mine.appendChild(myItem(x)); });
        $('reqMineBox').hidden = !r.body.mine.length;
      });
    }

    /* Apps we already have, from the home page's search text ("names | tagline | the rest"). */
    function norm(s) { return s.toLowerCase().replace(/[\u0591-\u05C7]/g, '').replace(/[^0-9a-z\u00C0-\u024F\u05D0-\u05EA]+/g, ' ').trim(); }
    var COMMON = ' app apps application that the and for with you your can want would like which this from have need make help helps me my אפליקציה אפליקציות של את עם על לא אני שלי זה גם או יש כל אפשר רוצה צריך שאפשר כדי לי שיש תוכנה ';
    function loadIndex() {
      if (index) return;
      index = [];
      var j = function (r) { return r.ok ? r.json() : {}; }, none = function () { return {}; };
      Promise.all([fetch(root + 'assets/search.json').then(j, none), fetch(root + 'assets/app-names.json').then(j, none)]).then(function (x) {
        names = x[1];
        index = Object.keys(x[0]).map(function (d) {
          var p = x[0][d].split('|');
          return { d: d, n: ' ' + norm(p[0]) + ' ', t: ' ' + norm(p[1] || '') + ' ', r: ' ' + norm(p.slice(2).join(' ')) + ' ' };
        });
        similar();
      });
    }
    /* A word counts more the fewer apps have it; an app must cover a good part of what was asked. */
    function rank(words) {
      var all = 0, got = index.map(function (a) { return { d: a.d, s: 0, c: 0, h: 0, n: 0 }; });
      words.forEach(function (w) {
        var forms = [w];                                                            // Hebrew: also without a leading ha-, le-, she-...
        if (w.length > 4 && /^[\u05D5\u05D4\u05D1\u05DB\u05DC\u05DE\u05E9]/.test(w)) forms.push(w.slice(1));
        if (w.length > 4 && /[^s]s$/.test(w)) forms.push(w.slice(0, -1));
        var p = index.map(function (a) {
          var has = function (t) { return forms.some(function (f) { return t.indexOf(' ' + f + (f.length < 5 ? ' ' : '')) >= 0; }); };
          return has(a.n) ? 3 : has(a.t) ? 2 : has(a.r) ? 1 : 0;
        });
        var df = p.filter(Boolean).length, rare = Math.log((index.length + 1) / (df + 1));
        all += rare;
        p.forEach(function (x, i) { if (x) { got[i].s += x * rare; got[i].c += rare; got[i].h++; if (x > 1 && df * 20 < index.length) got[i].n++; } });
      });
      return got.filter(function (g) { return names[g.d] && g.c >= all * 0.4 && g.s >= 6 && g.n && (g.h > 1 || words.length < 3); }).sort(function (a, b) { return b.s - a.s; });
    }
    function similar() {
      var words = norm($('reqText').value).split(' ').filter(function (w, i, all) { return w.length > 2 && COMMON.indexOf(' ' + w + ' ') < 0 && all.indexOf(w) === i; });
      var best = names ? rank(words).slice(0, 3) : [];
      var list = $('reqHaveList');
      list.textContent = '';
      best.forEach(function (a) { list.appendChild(el('li')).appendChild(appLink(a.d, names[a.d][0], names[a.d][1])); });
      $('reqHave').hidden = !best.length;
    }
    $('reqText').addEventListener('focus', loadIndex);
    $('reqText').addEventListener('input', function () { loadIndex(); clearTimeout(timer); timer = setTimeout(similar, 300); });
    $('reqForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var note = $('reqSendNote'), btn = $('reqSend'), text = $('reqText').value.trim();
      if (text.length < 10) { say(note, QERR.text_short[0], QERR.text_short[1], 'bad'); $('reqText').focus(); return; }
      btn.disabled = true;
      call('POST', '', { text: text }).then(function (r) {
        btn.disabled = false;
        if (!r.ok) { if (r.status === 401) load(); else qfail(note, r); return; }
        $('reqText').value = '';
        similar();
        say(note, 'קיבלנו, תודה! למטה אפשר להוסיף פרטים, ושם נודיע כשהאפליקציה מוכנה.', 'Got it, thank you! Add details below. We’ll tell you there when your app is ready.', 'ok');
        wanted = String(r.body.request.id);
        load();
      });
    });
    fromHash();
    load();
  }

  /* Inside a MagmaOS window: no site header or footer. */
  if (window.top !== window && /(?:^|[?&])embed=1(?:&|$)/.test(location.search.slice(1))) {
    doc.classList.add('embed');
    var th = /(?:^|[?&])theme=(light|dark)(?:&|$)/.exec(location.search.slice(1));
    if (th) doc.setAttribute('data-theme', th[1]);
  }
  /* account/#next=magmaos: back to the desktop once signed in. */
  if (/^#next=magmaos$/.test(location.hash)) { try { sessionStorage.setItem('mg-next', 'magmaos'); } catch (e) {} history.replaceState(null, '', location.pathname + location.search); }

  var acct = $('acctPage'), prof = $('profPage'), msgs = $('msgPage'), reqs = $('reqPage');
  if (acct) initAccount();
  if (prof) initProfile(prof);
  if (msgs) initMessages(msgs);
  if (reqs) initRequests(reqs);
})();
