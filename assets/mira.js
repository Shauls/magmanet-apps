/* Mira (mira/): a live talking avatar by Nuance Labs, in a MagmaOS window. A prototype for the
   accounts the server lists (server/api/app/routers/mira.py); everyone else sees "not available".
   The call library (mira-sdk.js) loads only when a call starts. The microphone is on only during
   a call, and the call ends when the window is closed, minimised or left. The camera is never used. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var page = $('miraPage'); if (!page) return;
  var conf = null, call = null, busy = false, ended = null, clock = 0, left = 0;   /* left: counts stops, so one during the library's loading cancels the start */

  function note(he, en, bad) {
    var n = $('miraNote'); n.textContent = ''; n.className = 'acct-note' + (bad ? ' bad' : '');
    [['t-he', he], ['t-en', en]].forEach(function (x) {
      var s = document.createElement('span'); s.className = x[0]; s.lang = x[0].slice(2); s.textContent = x[1] || ''; n.appendChild(s);
    });
  }
  function show(id, on) { $(id).hidden = !on; }
  function draw() {
    var live = !!call;
    show('miraAsk', !!conf && !live); show('miraCall', live);
    $('miraStart').disabled = busy || !$('miraOk').checked;
  }

  var ERR = {
    not_signed_in: ['החיבור לחשבון הסתיים. נכנסים שוב.', 'You were signed out. Sign in again.'],
    mira_off: ['מירה לא זמינה בחשבון הזה.', 'Mira isn’t available for this account.'],
    mira_daily: ['אלה כל השיחות להיום. נתראה מחר.', 'That’s all the calls for today. See you tomorrow.'],
    mira_consent: ['ההסכמה התעדכנה. טוענים את הדף מחדש.', 'The agreement has changed. Reload the page.'],
    mira_unavailable: ['אי אפשר להגיע למירה כרגע. נסו שוב בעוד כמה דקות.', 'Mira can’t be reached right now. Try again in a few minutes.'],
    offline: ['אין חיבור לשרת. נסו שוב בעוד רגע.', 'Can’t reach the server. Try again in a moment.'],
    legal_blocked: ['השירות של Nuance לא זמין באזור הזה (legal_blocked).', 'Nuance doesn’t offer its service in this region (legal_blocked).'],
    concurrency_limit: ['יש כבר שיחה פתוחה. מסיימים אותה ומנסים שוב.', 'Another call is already open. End it and try again.'],
    credits_spent: ['נגמרו הדקות בחשבון Nuance.', 'The Nuance account is out of minutes.'],
    MediaAccessError: ['אין גישה למיקרופון. מאשרים אותו בדפדפן ומנסים שוב.', 'No access to the microphone. Allow it in the browser and try again.'],
    WebRTCUnavailableError: ['הדפדפן הזה חוסם שיחות וידאו (WebRTC).', 'This browser blocks video calls (WebRTC).'],
    JoinTimeoutError: ['השיחה לא התחברה. ייתכן ש־VPN או תוסף פרטיות חוסם אותה.', 'The call didn’t connect. A VPN or privacy extension may be blocking it.'],
  };
  function fail(e) {
    var code = (e && (e.code || e.name)) || '';
    var m = ERR[code] || ['השיחה לא התחילה. נסו שוב.' + (code ? ' (' + code + ')' : ''), 'The call didn’t start. Try again.' + (code ? ' (' + code + ')' : '')];
    var why = e && e.why ? ' (' + e.why + ')' : '';
    note(m[0] + why, m[1] + why, true);
  }
  var END = {
    'time-limit': ['הזמן של השיחה נגמר.', 'The call reached its time limit.'],
    hidden: ['השיחה הסתיימה כי החלון מוזער.', 'The call ended because the window was minimised.'],
  };

  function token() {
    return window.MgAccount.call('POST', '/v1/account/web/mira/token', { consent: conf.consent }).then(function (r) {
      if (r.ok) return r.body.token;
      var e = new Error(r.body.error || 'mira'); e.code = r.body.error; var m = /^nuance:(.*)$/.exec(r.body.message || ''); e.why = m ? m[1] : ''; throw e;
    });
  }
  function tick(sec) {
    clearInterval(clock);
    function put() { $('miraTime').textContent = Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2); }
    sec = Math.max(0, Math.round(sec)); put();
    clock = setInterval(function () { if (sec > 0) { sec--; put(); } }, 1000);
  }
  function stop(why) {
    var c = call; left++; if (!c) return;
    ended = why || ended; over();
    c.disconnect().catch(function () {});
  }
  function over() {
    if (!call) return;
    call = null; busy = false; clearInterval(clock);
    $('miraVideo').srcObject = null; $('miraAudio').srcObject = null;
    var m = END[ended] || ['השיחה הסתיימה.', 'The call has ended.']; note(m[0], m[1]);
    draw();
  }

  function start() {
    if (busy || call || !conf || !$('miraOk').checked) return;
    busy = true; ended = null; draw(); note('מתחברים… אם הדפדפן מבקש, מאשרים את המיקרופון.', 'Connecting… Allow the microphone if the browser asks.');
    var c = null, failed = null, was = left;
    import($('miraPage').dataset.sdk).then(function (sdk) {
      if (was !== left) { busy = false; note('', ''); draw(); return; }
      c = call = sdk.createNuanceConversation({ token: token, visitorId: false, maxSessionSeconds: conf.maxSeconds, mediaDevices: { cameraEnabled: false } });
      $('miraCap').textContent = ''; $('miraMute').setAttribute('aria-pressed', 'false'); $('miraTime').textContent = ''; draw();
      c.onChange(function (ev) {
        if (call !== c) return;
        if (ev.type === 'avatar-preparing') note('מירה מתכוננת, עד חצי דקה…', 'Mira is getting ready, up to half a minute…');
        else if (ev.type === 'tracks-changed') {
          if (c.avatar.videoTrack) c.avatar.videoTrack.attach($('miraVideo'));
          if (c.avatar.audioTrack) c.avatar.audioTrack.attach($('miraAudio'));
        } else if (ev.type === 'avatar-presented') {
          note('מדברים אנגלית. אפשר פשוט להתחיל.', 'Just start talking, in English.');
          c.sendInterfaceEvent({ type: 'response.create', response: { instructions: 'Say hello in one short sentence, say that you are an AI, and ask what they would like to talk about.' } }).catch(function () {});
        } else if (ev.type === 'time-remaining') tick(ev.secondsRemaining);
        else if (ev.type === 'join-slow') note('עדיין מתחברים. VPN או תוסף פרטיות יכולים לחסום שיחה.', 'Still connecting. A VPN or privacy extension can block a call.');
        else if (ev.type === 'policy-warning') note('הנושא הזה לא מותר בשיחה, והמשך שלו יסיים אותה.', 'That topic isn’t allowed, and more of it will end the call.', true);
        else if (ev.type === 'mic-silent-changed') { if (ev.silent) note('לא שומעים אתכם. בודקים את המיקרופון.', 'No sound from your microphone. Check it.', true); else note('', ''); }
        else if (ev.type === 'media-failed') fail(ev.error);
        else if (ev.type === 'session-ended') { failed = ev.error || null; ended = ended || ev.reason; over(); if (failed) fail(failed); }
      });
      c.onInterfaceEvent(function (ev) {
        if (call !== c) return;
        if (ev.type === 'session.output_transcript.delta') {
          if (c.fresh !== false) { $('miraCap').textContent = ''; c.fresh = false; }
          $('miraCap').textContent += String(ev.delta);
        } else if (ev.type === 'session.output_audio.done') c.fresh = true;
      });
      return c.connect().then(function () { busy = false; });
    }).catch(function (e) {
      if (c && call !== c && !failed) return;   /* hung up while it was connecting */
      call = null; busy = false; clearInterval(clock); draw(); fail(failed || e);
    });
  }

  $('miraOk').addEventListener('change', draw);
  $('miraStart').addEventListener('click', start);
  $('miraEnd').addEventListener('click', function () { stop(); });
  $('miraMute').addEventListener('click', function () {
    if (!call) return;
    var b = this, c = call, off = b.getAttribute('aria-pressed') !== 'true';
    (off ? c.user.muteAudio() : c.user.unmuteAudio()).then(function () { b.setAttribute('aria-pressed', String(off)); }, fail);
  });
  window.addEventListener('pagehide', function () { stop(); });
  window.addEventListener('message', function (e) {   /* from MagmaOS: minimised, or a new theme or language (it doesn't reload this page) */
    var d = e.data, root = document.documentElement;
    if (e.origin !== location.origin || !d || d.mg !== 1) return;
    if (d.type === 'visibility' && d.state === 'hidden') stop('hidden');
    else if (d.type === 'theme') root.setAttribute('data-theme', d.dark ? 'dark' : 'light');
    else if (d.type === 'lang') { var en = d.lang === 'en'; root.classList.toggle('en', en); root.lang = en ? 'en' : 'he'; root.dir = en ? 'ltr' : 'rtl'; }
  });

  function load() {
    if (!window.MgAccount) return;
    window.MgAccount.call('GET', '/v1/account/web/mira').then(function (r) {
      if (r.ok && r.body.state === 'yes') { conf = r.body; note('', ''); $('miraMax').textContent = $('miraMaxEn').textContent = Math.round(conf.maxSeconds / 60); draw(); }
      else if (r.status === 401) { fail({ code: 'not_signed_in' }); show('miraOut', true); }
      else fail({ code: r.status === 0 ? 'offline' : 'mira_off' });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load); else load();
})();
