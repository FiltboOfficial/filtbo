/* Filtbo New Year theme: shows only on January 1-3 (the phone's own date).
   Preview on any day by opening the site with ?newyear=1 */
(function () {
  var preview = /[?&]newyear=1/.test(location.search);

  var css =
    '#ny-lights{position:fixed;left:0;right:0;top:env(safe-area-inset-top,0px);height:16px;display:flex;justify-content:space-around;pointer-events:none;z-index:99990;border-top:1px solid rgba(255,190,90,.5)}' +
    '#ny-lights i{width:7px;height:10px;border-radius:0 0 7px 7px;background:#ff8a00;box-shadow:0 0 8px 2px currentColor;color:#ff8a00;animation:nyGlow 1.8s ease-in-out infinite alternate}' +
    '#ny-lights i:nth-child(3n+2){background:#ffd166;color:#ffd166;animation-delay:.6s}' +
    '#ny-lights i:nth-child(3n){background:#fff;color:#fff;animation-delay:1.2s}' +
    '@keyframes nyGlow{from{opacity:.45}to{opacity:1}}' +
    '#ny-banner{margin:22px 16px 12px;padding:18px;border-radius:18px;text-align:center;color:#fff;background:radial-gradient(circle at 50% 0,#ff9d1c,#a83b00 60%,#241005);border:1px solid rgba(255,209,102,.6)}' +
    '#ny-banner b{display:block;font-size:22px}#ny-banner span{font-size:14px;opacity:.92}' +
    '.ny-bit{position:fixed;top:-12px;width:7px;height:11px;pointer-events:none;z-index:99991;animation:nyFall linear forwards}' +
    '@keyframes nyFall{to{transform:translateY(105vh) rotate(540deg)}}' +
    '@media (prefers-reduced-motion:reduce){#ny-lights i{animation:none}.ny-bit{display:none}}';

  function add(tag, id, parent) {
    var el = document.createElement(tag);
    if (id) el.id = id;
    parent.appendChild(el);
    return el;
  }

  function confetti() {
    var colors = ['#ff8a00', '#ffd166', '#ffffff', '#ff5e3a'];
    for (var i = 0; i < 50; i++) {
      var bit = add('div', '', document.body);
      bit.className = 'ny-bit';
      bit.style.left = Math.random() * 100 + 'vw';
      bit.style.background = colors[i % 4];
      bit.style.animationDuration = 2.5 + Math.random() * 2 + 's';
      bit.style.animationDelay = Math.random() * 1.2 + 's';
      setTimeout(bit.remove.bind(bit), 6000);
    }
  }

  function update() {
    var now = new Date();
    var on = preview || (now.getMonth() === 0 && now.getDate() <= 3);
    var lights = document.getElementById('ny-lights');
    var banner = document.getElementById('ny-banner');
    if (!on) {
      ['ny-style', 'ny-lights', 'ny-banner'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.remove();
      });
      return;
    }
    if (!document.getElementById('ny-style')) add('style', 'ny-style', document.head).textContent = css;
    if (!lights) {
      lights = add('div', 'ny-lights', document.body);
      for (var i = 0; i < 18; i++) add('i', '', lights);
      confetti();
    }
    var head = document.querySelector('#screen-dash .dash-header');
    if (head && !banner) {
      var year = now.getFullYear() + (now.getMonth() === 11 ? 1 : 0);
      banner = document.createElement('div');
      banner.id = 'ny-banner';
      banner.innerHTML = '<b>\uD83C\uDF89 Happy New Year ' + year + '!</b><span>May God bless your new year.</span>';
      head.parentNode.insertBefore(banner, head.nextSibling);
    }
  }

  update();
  setInterval(update, 60000);
})();
