/* Translate button for the class websites (Google Translate website widget).
   Add to a page with: <script src="/translate.js" defer></script>
   - A small "🌐 Translate" button sits in the bottom-right corner of every page.
   - Picking a language translates the page and every other page on this site
     (the choice is saved in Google's "googtrans" cookie) until "English" is picked again.
   - Google's script only loads after a student picks a language, so English-only
     visitors send nothing to Google.
   - Put class="notranslate" (or translate="no") on anything that must stay in English. */
(function () {
  if (window.__fmTranslate) return; window.__fmTranslate = true;

  // Languages most common in D214 homes first, then others. [code, name in that language, English name]
  var LANGS = [
    ['es', 'Español', 'Spanish'], ['pl', 'Polski', 'Polish'], ['uk', 'Українська', 'Ukrainian'],
    ['ru', 'Русский', 'Russian'], ['ar', 'العربية', 'Arabic'], ['ur', 'اردو', 'Urdu'],
    ['hi', 'हिन्दी', 'Hindi'], ['gu', 'ગુજરાતી', 'Gujarati'], ['te', 'తెలుగు', 'Telugu'],
    ['ta', 'தமிழ்', 'Tamil'], ['ml', 'മലയാളം', 'Malayalam'], ['ko', '한국어', 'Korean'],
    ['zh-CN', '中文（简体）', 'Chinese (Simplified)'], ['zh-TW', '中文（繁體）', 'Chinese (Traditional)'],
    ['ja', '日本語', 'Japanese'], ['vi', 'Tiếng Việt', 'Vietnamese'], ['tl', 'Filipino', 'Tagalog'],
    ['bg', 'Български', 'Bulgarian'], ['ro', 'Română', 'Romanian'], ['sr', 'Српски', 'Serbian'],
    ['bs', 'Bosanski', 'Bosnian'], ['sq', 'Shqip', 'Albanian'], ['lt', 'Lietuvių', 'Lithuanian'],
    ['el', 'Ελληνικά', 'Greek'], ['fr', 'Français', 'French'], ['pt', 'Português', 'Portuguese'],
    ['ht', 'Kreyòl ayisyen', 'Haitian Creole'], ['so', 'Soomaali', 'Somali'], ['am', 'አማርኛ', 'Amharic'],
    ['sw', 'Kiswahili', 'Swahili'], ['fa', 'فارسی', 'Persian'], ['ps', 'پښتو', 'Pashto'],
    ['ne', 'नेपाली', 'Nepali'], ['my', 'မြန်မာ', 'Burmese'], ['th', 'ไทย', 'Thai'], ['de', 'Deutsch', 'German'],
    ['it', 'Italiano', 'Italian']
  ];

  function current() {
    var m = document.cookie.match(/(?:^|;\s*)googtrans=([^;]*)/);
    if (!m) return 'en';
    var parts = decodeURIComponent(m[1]).split('/');
    return parts[2] || 'en';
  }
  function setCookie(val, extra) { document.cookie = 'googtrans=' + val + '; path=/' + (extra || ''); }
  function clearCookie() {
    var past = '; expires=Thu, 01 Jan 1970 00:00:00 GMT', h = location.hostname;
    setCookie('', past); setCookie('', past + '; domain=' + h); setCookie('', past + '; domain=.' + h);
  }
  function choose(code) {
    clearCookie();
    if (code !== 'en') setCookie('/en/' + code);
    location.reload();
  }

  var lang = current();
  var known = LANGS.filter(function (l) { return l[0] === lang; })[0];

  var css = document.createElement('style');
  css.textContent = `
.fmt-btn{position:fixed;right:max(14px,env(safe-area-inset-right,0px));bottom:max(14px,env(safe-area-inset-bottom,0px));z-index:9997;
  font:700 15px "Atkinson Hyperlegible","Segoe UI",system-ui,sans-serif;padding:10px 14px;border-radius:999px;border:2px solid #E0A800;
  background:#F3F5F8;color:#14213D;box-shadow:0 6px 18px rgba(0,0,0,.25);cursor:pointer;display:flex;gap:6px;align-items:center;white-space:nowrap;max-width:46vw;overflow:hidden;text-overflow:ellipsis}
.fmt-btn:focus-visible{outline:3px solid #14213D;outline-offset:3px}
.fmt-btn.on{background:#14213D;color:#fff}
.fmt-panel{position:fixed;right:max(14px,env(safe-area-inset-right,0px));bottom:calc(max(14px,env(safe-area-inset-bottom,0px)) + 56px);z-index:9999;
  width:min(320px,calc(100vw - 28px));max-height:min(70vh,520px);overflow:auto;background:#fff;color:#14213D;border:2px solid #E0A800;border-radius:14px;
  box-shadow:0 12px 32px rgba(0,0,0,.3);padding:14px;font:15px/1.4 "Atkinson Hyperlegible","Segoe UI",system-ui,sans-serif;text-align:left}
.fmt-panel[hidden]{display:none}
.fmt-panel h2{font-size:17px;margin:0 0 4px;color:#14213D}
.fmt-panel p{margin:0 0 10px;font-size:13px;color:#4a5568}
.fmt-panel select{width:100%;font:inherit;font-size:16px;padding:10px;border:2px solid #14213D;border-radius:10px;background:#fff;color:#14213D}
.fmt-row{display:flex;gap:8px;margin-top:10px}
.fmt-row button{flex:1;font:inherit;font-weight:700;padding:10px;border-radius:10px;border:2px solid #14213D;background:#14213D;color:#fff;cursor:pointer}
.fmt-row button.alt{background:#fff;color:#14213D}
.fmt-note{margin-top:10px!important;font-size:12px!important}
@media (max-width:699px){.fmt-btn{padding:0;width:46px;height:46px;justify-content:center;font-size:22px}.fmt-btn .fmt-lbl{display:none}}
.fmt-space{height:72px}
@media print{.fmt-btn,.fmt-panel,.fmt-space{display:none!important}}
/* Hide Google's top banner, hover tooltips and highlight so the page looks normal */
iframe.skiptranslate,.goog-te-banner-frame,#goog-gt-tt,.goog-te-balloon-frame,
.VIpgJd-ZVi9od-ORHb-OEVmcd,.VIpgJd-ZVi9od-aZ2wEe-wOHMyf,.VIpgJd-yAWNEb-L7lbkb{display:none!important}
html.translated-ltr body,html.translated-rtl body,body{top:0!important}
.goog-text-highlight,.VIpgJd-yAWNEb-OiiCO{background:none!important;box-shadow:none!important}
#fmt-google{position:absolute!important;left:-9999px!important;top:0;width:1px;height:1px;overflow:hidden}`;
  document.head.appendChild(css);

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'fmt-btn notranslate' + (lang !== 'en' ? ' on' : '');
  btn.setAttribute('translate', 'no');
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-label', 'Translate this page');
  btn.innerHTML = '<span aria-hidden="true">🌐</span><span class="fmt-lbl">' + (lang === 'en' ? 'Translate' : (known ? known[1] : lang) + ' · English') + '</span>';

  var opts = '<option value="en">English</option>' + LANGS.map(function (l) {
    return '<option value="' + l[0] + '"' + (l[0] === lang ? ' selected' : '') + '>' + l[1] + ' (' + l[2] + ')</option>';
  }).join('');

  var panel = document.createElement('div');
  panel.className = 'fmt-panel notranslate';
  panel.setAttribute('translate', 'no');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Translate this site');
  panel.hidden = true;
  panel.innerHTML =
    '<h2>🌐 Translate this site</h2>' +
    '<p>Pick a language. Every page on this site will stay translated until you pick English.</p>' +
    '<label for="fmt-sel" style="position:absolute;left:-9999px">Language</label>' +
    '<select id="fmt-sel">' + opts + '</select>' +
    '<div class="fmt-row"><button type="button" class="fmt-go">Translate</button>' +
    (lang !== 'en' ? '<button type="button" class="alt fmt-en">Back to English</button>' : '') + '</div>' +
    '<p class="fmt-note">Machine translation by Google. Some finance words may not translate exactly, so check the English term if something looks off.</p>';

  function mount() {
    document.body.appendChild(btn);
    document.body.appendChild(panel);
    // Let long pages scroll their last lines out from under the button
    if (document.documentElement.scrollHeight > innerHeight + 4) {
      var sp = document.createElement('div'); sp.className = 'fmt-space'; sp.setAttribute('aria-hidden', 'true');
      document.body.appendChild(sp);
    }
    // Keep clear of the slide controls bar on slide decks
    var ctl = document.querySelector('nav.ctl');
    if (ctl) {
      var r = ctl.getBoundingClientRect();
      if (r.height && r.bottom > innerHeight - 80 && r.right > innerWidth - 220) {
        var lift = Math.round(innerHeight - r.top + 10) + 'px';
        btn.style.bottom = lift; panel.style.bottom = 'calc(' + lift + ' + 56px)';
      }
    }
  }
  // Hide on full-screen slides so it isn't projected
  document.addEventListener('fullscreenchange', function () {
    var fs = !!document.fullscreenElement; btn.style.display = fs ? 'none' : ''; if (fs) toggle(false);
  });
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

  function toggle(open) {
    panel.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    if (open) panel.querySelector('select').focus();
  }
  btn.addEventListener('click', function (e) { e.stopPropagation(); toggle(panel.hidden); });
  panel.addEventListener('click', function (e) { e.stopPropagation(); });
  document.addEventListener('click', function () { if (!panel.hidden) toggle(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { toggle(false); btn.focus(); } });
  panel.querySelector('.fmt-go').addEventListener('click', function () { choose(panel.querySelector('select').value); });
  var en = panel.querySelector('.fmt-en');
  if (en) en.addEventListener('click', function () { choose('en'); });

  // Only contact Google when a language other than English is chosen
  if (lang !== 'en') {
    var holder = document.createElement('div');
    holder.id = 'fmt-google';
    holder.className = 'notranslate';
    (document.body || document.documentElement).appendChild(holder);
    window.__fmtInit = function () {
      new google.translate.TranslateElement({ pageLanguage: 'en', autoDisplay: false }, 'fmt-google');
    };
    var s = document.createElement('script');
    s.src = 'https://translate.google.com/translate_a/element.js?cb=__fmtInit';
    s.async = true;
    document.head.appendChild(s);
  }
})();
