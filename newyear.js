/* Filtbo holiday theme, using the phone's own date:
   Christmas: December 24-26. New Year: January 1-3.
   Preview on any day with ?christmas=1 or ?newyear=1 */
(function () {
  var q = location.search;
  var preview = /[?&]christmas=1/.test(q) ? 'christmas' : /[?&]newyear=1/.test(q) ? 'newyear' : '';

  var css =
    '#ny-lights{position:fixed;left:0;right:0;top:env(safe-area-inset-top,0px);height:10px;display:flex;justify-content:space-around;pointer-events:none;z-index:99990;border-top:1px solid rgba(255,209,102,.35)}' +
    '#ny-lights i{width:4px;height:6px;border-radius:0 0 4px 4px;background:#ffd166;box-shadow:0 0 6px 1px rgba(255,170,50,.8);animation:nyGlow 2.4s ease-in-out infinite alternate}' +
    '#ny-lights i:nth-child(even){animation-delay:1.2s}' +
    '@keyframes nyGlow{from{opacity:.4}to{opacity:1}}' +
    '#ny-banner{position:relative;overflow:hidden;margin:18px 16px 14px;padding:24px 22px;border-radius:22px;text-align:left;color:#fff;background:linear-gradient(160deg,#2b1206,#120804 55%,#4a1d00);border:1px solid rgba(255,186,73,.38);box-shadow:0 14px 30px -16px rgba(255,138,0,.65)}' +
    '#ny-banner svg{position:absolute;top:8px;right:8px;width:76px;height:76px}' +
    '#ny-banner h2{margin:0;max-width:72%;font:700 26px/1.2 Georgia,"Times New Roman",serif;color:#fff}' +
    '#ny-banner p{margin:16px 0 0;font:italic 15px/1.55 Georgia,"Times New Roman",serif;color:#ffe2b3}' +
    '#ny-banner small{display:block;margin-top:6px;font-size:12px;color:#d9a86a}' +
    '.ny-bit{position:fixed;top:-12px;width:6px;height:6px;border-radius:50%;pointer-events:none;z-index:99991;animation:nyFall linear forwards}' +
    '@keyframes nyFall{to{transform:translateY(105vh)}}' +
    '@media (prefers-reduced-motion:reduce){#ny-lights i{animation:none}.ny-bit{display:none}}';

  var star =
    '<svg viewBox="0 0 80 80" aria-hidden="true">' +
    '<circle cx="40" cy="36" r="22" fill="#ff8a00" opacity=".16"/>' +
    '<path d="M40 4 L44 32 L68 36 L44 40 L40 76 L36 40 L12 36 L36 32 Z" fill="#ffd166"/>' +
    '<path d="M40 24 L43 33 L52 36 L43 39 L40 48 L37 39 L28 36 L37 33 Z" fill="#fff"/></svg>';

  function add(tag, id, parent) {
    var el = document.createElement(tag);
    if (id) el.id = id;
    parent.appendChild(el);
    return el;
  }

  function season(now) {
    if (preview) return preview;
    if (now.getMonth() === 11 && now.getDate() >= 24 && now.getDate() <= 26) return 'christmas';
    if (now.getMonth() === 0 && now.getDate() <= 3) return 'newyear';
    return '';
  }

  function sparkle() {
    var colors = ['#ffd166', '#ffffff', '#ff8a00'];
    for (var i = 0; i < 30; i++) {
      var bit = add('div', '', document.body);
      bit.className = 'ny-bit';
      bit.style.left = Math.random() * 100 + 'vw';
      bit.style.background = colors[i % 3];
      bit.style.animationDuration = 3 + Math.random() * 2 + 's';
      bit.style.animationDelay = Math.random() * 1.2 + 's';
      setTimeout(bit.remove.bind(bit), 6500);
    }
  }

  function clear() {
    ['ny-style', 'ny-lights', 'ny-banner'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.remove();
    });
  }

  function update() {
    var now = new Date();
    var s = season(now);
    var banner = document.getElementById('ny-banner');
    if (!s) return clear();
    if (banner && banner.getAttribute('data-season') !== s) { clear(); banner = null; }
    if (!document.getElementById('ny-style')) add('style', 'ny-style', document.head).textContent = css;
    if (!document.getElementById('ny-lights')) {
      var lights = add('div', 'ny-lights', document.body);
      for (var i = 0; i < 16; i++) add('i', '', lights);
      sparkle();
    }
    var head = document.querySelector('#screen-dash .dash-header');
    if (head && !banner) {
      var title = 'Happy New Year ' + now.getFullYear();
      var verse = 'Behold, I will do a new thing; now it shall spring forth.';
      var ref = 'Isaiah 43:19, KJV';
      if (s === 'christmas') {
        title = 'Merry Christmas';
        verse = 'For unto you is born this day in the city of David a Saviour, which is Christ the Lord.';
        ref = 'Luke 2:11, KJV';
      }
      banner = document.createElement('section');
      banner.id = 'ny-banner';
      banner.setAttribute('data-season', s);
      banner.innerHTML = star + '<h2>' + title + '</h2><p>' + verse + '<small>' + ref + '</small></p>';
      head.parentNode.insertBefore(banner, head.nextSibling);
    }
  }

  update();
  setInterval(update, 60000);
})();
