/* BOE Christmas Party 2026: the gift opening.
   A 3D gift floats over embers. Tapping it starts the music and plays one of five openings, about 8 seconds long.
   Use:  GiftIntro.sound('tis-the-season.mp3');  GiftIntro.mount({ style: 1 });   (styles 1 to 5, see STYLES) */
(() => {
'use strict';
const STYLES = { 1: 'Lid pop', 2: 'Star bloom', 3: 'Ember storm', 4: 'Dive in', 5: 'Fireworks' };

const BAND = 'rgba(0,0,0,0) 38%,#B87A0C 38%,#F3B93F 41.5%,#FFE9A8 49%,#F3B93F 58.5%,#B87A0C 62%,rgba(0,0,0,0) 62%';
const DOT = 'radial-gradient(circle,rgba(255,226,160,.5) 1.3px,rgba(255,226,160,0) 1.9px)';
const DOTS = DOT + ' 0 0/17px 17px,' + DOT + ' 8.5px 8.5px/17px 17px';
const FILL = 'content:"";position:absolute;left:0;top:0;width:100%;height:100%';
const Z = 'translateZ(calc(var(--s)*.5))', ZL = 'translateZ(calc(var(--s)*.55))';
const CAM = (y, rx, k) => 'translate3d(0,calc(var(--s)*' + y + '),0) rotateX(' + rx + 'deg) scale3d(' + k + ')';
const WIG = z => 'transform:translate3d(0,0,0) rotateX(-24deg) rotateZ(' + z + 'deg) scale3d(1,1,1)';

const CSS = `
@font-face{font-family:"Berkshire Swash";src:url(berkshire-swash.woff2) format("woff2");font-display:swap}
@font-face{font-family:"Nunito Sans";src:url(nunito-sans.woff2) format("woff2");font-weight:200 1000;font-display:swap}
.gi{position:fixed;top:0;right:0;bottom:0;left:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;padding:10px 0 calc(48px + var(--pad,0px));background:#04140E;color:#FFF9EC;overflow:hidden;text-align:center;font:400 16px/1.4 "Nunito Sans",system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;transition:opacity 1s cubic-bezier(.22,.8,.24,1);-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;--e:cubic-bezier(.22,.8,.24,1)}
.gi *{box-sizing:border-box}
.gi.is-out{opacity:0;pointer-events:none}
.gi-cv{position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:3}
.gi-top{position:relative;z-index:4;display:grid;place-items:center;padding:0 16px;transition:transform 1.2s var(--e)}
.gi-ttl,.gi-greet{grid-area:1/1;transition:opacity .7s var(--e),transform 1.1s var(--e)}
.gi-ttl p{margin:0;font-weight:700;font-size:15px;color:#BFD9CD}
.gi-ttl h1{margin:2px 0 0;font:400 40px/1.05 "Berkshire Swash",Georgia,serif}
.gi-greet{opacity:0;transform:translateY(16px) scale(.9)}
.gi-greet h2{margin:0;white-space:nowrap;font:400 46px/1.05 "Berkshire Swash",Georgia,serif;color:#FFE9A8;text-shadow:0 0 22px rgba(255,196,84,.8),0 2px 0 rgba(120,70,0,.6);transition:color .8s,text-shadow .8s}
.gi-greet p{margin:6px 0 0;font-weight:700;font-size:17px;color:#FFF9EC;text-shadow:0 1px 8px rgba(4,20,14,.8)}
@media (max-width:420px){.gi-greet h2{font-size:11.6vw}.gi-greet p{font-size:4.2vw}}
@media (min-width:600px){.gi-ttl h1{font-size:56px}.gi-greet h2{font-size:68px}.gi-greet p{font-size:20px}.gi-ttl p{font-size:17px}}
@media (max-height:600px) and (max-width:599px){.gi-ttl h1{font-size:32px}}
@media (max-height:520px){.gi{padding:6px 0 calc(40px + var(--pad,0px))}.gi-ttl h1{font-size:28px}.gi-ttl p{font-size:13px}.gi-greet h2{font-size:34px}.gi-greet p{font-size:14px;margin-top:2px}.gi-tap{font-size:15px}.gi-skip{padding:10px 18px;bottom:calc(4px + var(--pad,0px))}}
.gi-tap{position:relative;z-index:4;margin:0;font-weight:800;font-size:17px;color:#FFE9A8;animation:gi-tap 1.7s ease-in-out infinite alternate;transition:opacity .4s}
.gi-skip{position:absolute;left:50%;bottom:calc(8px + var(--pad,0px));transform:translateX(-50%);z-index:5;border:0;background:none;color:#8FB0A2;font:600 14px/1 "Nunito Sans",system-ui,sans-serif;text-decoration:underline;text-underline-offset:3px;padding:14px 18px;cursor:pointer}

.gi-gw{position:relative;z-index:1;flex:none;--s:150px;width:calc(var(--s)*2.2);height:calc(var(--s)*2.3);margin:8px 0 6px}
@supports (width:min(1px,2px)){.gi-gw{--s:min(42vw,calc((100vh - var(--pad,0px))*.25),220px)}}
@media (max-height:520px){.gi-gw{margin:2px 0}}
.gi-rays{position:absolute;left:50%;top:50%;width:100vmax;height:100vmax;margin:-50vmax 0 0 -50vmax;border-radius:50%;background:radial-gradient(circle,rgba(4,20,14,0) 0,rgba(4,20,14,.45) 30%,#04140E 68%);background:radial-gradient(circle,rgba(4,20,14,0) 0,rgba(4,20,14,.45) 30%,#04140E 68%),repeating-conic-gradient(rgba(243,185,63,.2) 0deg 4deg,rgba(243,185,63,0) 4deg 15deg);animation:gi-rot 80s linear infinite;transition:opacity .8s}
.gi-aura{position:absolute;left:50%;top:50%;width:calc(var(--s)*4.4);height:calc(var(--s)*4.4);margin:calc(var(--s)*-2.2) 0 0 calc(var(--s)*-2.2);border-radius:50%;background:radial-gradient(circle,rgba(255,214,120,.36) 0,rgba(43,150,112,.26) 30%,rgba(43,150,112,0) 64%);animation:gi-breathe 4s ease-in-out infinite alternate;transition:transform 1.4s var(--e)}
.gi-mc{position:absolute;left:50%;top:50%;width:calc(var(--s)*2.5);height:calc(var(--s)*2.5);margin:calc(var(--s)*-.72) 0 0 calc(var(--s)*-1.25);transform:rotateX(72deg);transition:opacity .8s}
.gi-mc svg{display:block;width:100%;height:100%;animation:gi-rot 36s linear infinite}
.gi-st{position:absolute;left:50%;top:50%;width:var(--s);height:var(--s);margin:calc(var(--s)*-.42) 0 0 calc(var(--s)*-.5);-webkit-perspective:calc(var(--s)*5.2);perspective:calc(var(--s)*5.2);transition:opacity .8s}
.gi-sh{position:absolute;left:-40%;top:82%;width:180%;height:44%;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.6) 0,rgba(0,0,0,0) 66%)}
.gi-bob,.gi-cam,.gi-gift,.gi-bd,.gi-w,.gi-lid,.gi-bow{position:absolute;left:0;top:0;width:100%;height:100%;-webkit-transform-style:preserve-3d;transform-style:preserve-3d}
.gi-bob{animation:gi-bob 3.4s ease-in-out infinite alternate}
.gi-cam{transform-origin:50% 100%;transform:${CAM(0, -24, '1,1,1')};transition:transform .26s cubic-bezier(.3,1.5,.5,1)}

.gi-w{top:20%;height:80%;transform-origin:50% 100%;transition:transform .95s cubic-bezier(.3,1.3,.5,1)}
.gi-w1{transform:rotateY(0deg) ${Z} rotateX(0deg)}.gi-w2{transform:rotateY(90deg) ${Z} rotateX(0deg)}.gi-w3{transform:rotateY(180deg) ${Z} rotateX(0deg)}.gi-w4{transform:rotateY(270deg) ${Z} rotateX(0deg)}
.gi-w i{position:absolute;left:0;top:0;width:100%;height:100%;-webkit-backface-visibility:hidden;backface-visibility:hidden}
.gi-o{background:linear-gradient(180deg,rgba(40,0,8,.5) 0,rgba(40,0,8,.5) 23%,rgba(40,0,8,0) 34%),linear-gradient(115deg,rgba(255,255,255,.2) 0,rgba(255,255,255,0) 38%),linear-gradient(90deg,${BAND}),${DOTS},linear-gradient(180deg,#D5273F,#A31328)}
.gi-n{transform:rotateY(180deg);background:linear-gradient(0deg,#FFD978 0,#E8742F 14%,#B5152B 46%,#6E0A17 100%)}
.gi-o::after,.gi-ls::after{${FILL};background:#17020A;opacity:0}
.gi-w1 .gi-o::after,.gi-l1::after{opacity:var(--d1,0)}.gi-w2 .gi-o::after,.gi-l2::after{opacity:var(--d2,0)}.gi-w3 .gi-o::after,.gi-l3::after{opacity:var(--d3,0)}.gi-w4 .gi-o::after,.gi-l4::after{opacity:var(--d4,0)}
.gi-o::before,.gi-ls::before,.gi-lt::before{${FILL};background:linear-gradient(180deg,#FFF6D6,#FFC24D);opacity:0;transition:opacity 2.3s ease-in}
.gi-bt{position:absolute;left:0;top:50%;width:100%;height:100%;transform:rotateX(90deg);background:#5A0812}
.gi-gl{position:absolute;left:-10%;top:40%;width:120%;height:120%;border-radius:50%;transform:rotateX(90deg) translateZ(calc(var(--s)*.03));background:radial-gradient(circle,#FFFDF2 0,#FFE08A 34%,rgba(243,185,63,0) 70%);opacity:0;transition:opacity .6s}

.gi-lid{transform-origin:50% 39% 0;transform:translate3d(0,0,0) rotateX(0deg) rotateY(0deg) rotateZ(0deg);transition:transform 1s cubic-bezier(.2,.7,.3,1)}
.gi-lid i{position:absolute;transition:opacity .4s}
.gi-lt{left:-5%;top:-40%;width:110%;height:110%;transform:rotateX(90deg);background:linear-gradient(135deg,rgba(255,255,255,.3) 0,rgba(255,255,255,0) 46%),linear-gradient(90deg,${BAND}),linear-gradient(0deg,${BAND}),${DOTS},#E23A52}
.gi-ls{left:-5%;top:15%;width:110%;height:24%;background:linear-gradient(180deg,rgba(255,255,255,.14) 0,rgba(255,255,255,0) 40%,rgba(40,0,8,0) 70%,rgba(40,0,8,.35) 100%),linear-gradient(90deg,${BAND}),${DOTS},linear-gradient(180deg,#E23A52,#C4203A)}
.gi-l1{transform:rotateY(0deg) ${ZL}}.gi-l2{transform:rotateY(90deg) ${ZL}}.gi-l3{transform:rotateY(180deg) ${ZL}}.gi-l4{transform:rotateY(270deg) ${ZL}}
.gi-bow{transform-origin:50% 12%;transform:translate3d(0,0,0) rotateY(0deg) scale3d(1,1,1);transition:transform 1.1s var(--e)}
.gi-lp{left:50%;top:2%;width:36%;height:20%;border:calc(var(--s)*.044) solid;border-color:#FFE9A8 #F3B93F #B87A0C #F3B93F;border-radius:50%;transform-origin:0 50%}
.gi-p1{transform:rotateY(0deg) rotateZ(-30deg)}.gi-p2{transform:rotateY(90deg) rotateZ(-30deg)}.gi-p3{transform:rotateY(180deg) rotateZ(-30deg)}.gi-p4{transform:rotateY(270deg) rotateZ(-30deg)}
.gi-kn{left:43%;top:5%;width:14%;height:14%;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFF3C4,#F3B93F 55%,#A86C06)}
.gi-k2{transform:rotateY(90deg)}.gi-k3{transform:rotateX(90deg)}

.gi-bm{position:absolute;left:-60%;top:-230%;width:220%;height:270%;background:radial-gradient(ellipse 50% 100% at 50% 100%,rgba(255,246,214,.95) 0,rgba(255,224,138,.5) 32%,rgba(255,214,120,0) 68%);transform-origin:50% 100%;transform:scale3d(.3,0,1);opacity:0;transition:transform .7s cubic-bezier(.2,.8,.3,1),opacity .4s;pointer-events:none}
.gi-star{position:absolute;left:-10%;top:-10%;width:120%;height:120%;opacity:0;transform:translate3d(0,calc(var(--s)*.28),0) scale3d(.05,.05,1) rotate(-120deg);transition:transform 1.4s cubic-bezier(.3,1.2,.5,1),opacity .5s;pointer-events:none}
.gi-star svg{display:block;width:100%;height:100%;animation:gi-pulse 1.3s ease-in-out infinite alternate}
.gi-flash{position:absolute;left:50%;top:50%;width:60vmax;height:60vmax;margin:-30vmax 0 0 -30vmax;border-radius:50%;background:radial-gradient(circle,#FFFDF2 0,#FFE9A8 36%,rgba(255,214,120,0) 70%);opacity:0;transform:scale(.08);transition:opacity .8s;pointer-events:none}
.gi-hit{position:absolute;left:0;top:0;width:100%;height:100%;z-index:6;border:0;padding:0;margin:0;background:none;border-radius:28px;cursor:pointer;-webkit-appearance:none;appearance:none}
.gi-hit:focus{outline:none}.gi-hit:focus-visible{outline:3px solid #F3B93F;outline-offset:6px}

.gi.is-go .gi-ttl{opacity:0;transform:translateY(-12px)}
.gi.is-go .gi-tap{opacity:0;animation:none}
.gi.is-go .gi-hit{pointer-events:none;cursor:default}
.gi.is-greet .gi-greet{opacity:1;transform:none}
.gi.is-day .gi-greet h2{color:#B5152B;text-shadow:0 0 16px #fff,0 0 34px rgba(255,255,255,.9)}
.gi.is-day .gi-greet p{color:#0C3A2D;text-shadow:0 0 10px #fff}
.gi.is-ember .gi-greet h2{color:#FFD08A;text-shadow:0 0 26px rgba(255,120,40,.95),0 0 60px rgba(255,90,30,.55)}
.gi.is-warm .gi-aura{transform:scale(1.35)}
.gi.is-warm .gi-mc svg{animation-duration:9s}
.gi.is-wig .gi-cam{animation:gi-wig 1.15s ease-in-out}
.gi.is-wig2 .gi-cam{animation:gi-wig .75s ease-in-out}
.gi.is-sq .gi-cam{transform:${CAM(0, -24, '1.1,.82,1.1')}}
.gi.is-hot .gi-o::before,.gi.is-hot .gi-ls::before,.gi.is-hot .gi-lt::before{opacity:.88}
.gi.is-loff .gi-lid{transform:translate3d(calc(var(--s)*.55),calc(var(--s)*-2.7),calc(var(--s)*-.7)) rotateX(-150deg) rotateY(30deg) rotateZ(55deg)}
.gi.is-loff .gi-lid i{opacity:0;transition:opacity .5s .6s}
.gi.is-lit .gi-gl{opacity:1}
.gi.is-beam .gi-bm{opacity:1;transform:scale3d(1,1,1)}
.gi.is-bow .gi-bow{transform:translate3d(0,calc(var(--s)*-.9),0) rotateY(200deg) scale3d(.45,.45,.45)}
.gi.is-bow .gi-bow i{opacity:0;transition:opacity .7s .35s}
.gi.is-lidup .gi-lid{transform:translate3d(0,calc(var(--s)*-1.9),0) rotateX(0deg) rotateY(170deg) rotateZ(0deg);transition:transform 1.4s cubic-bezier(.4,0,.3,1)}
.gi.is-lidup .gi-lt,.gi.is-lidup .gi-ls{opacity:0;transition:opacity .7s .6s}
.gi.is-unfold .gi-w1{transform:rotateY(0deg) ${Z} rotateX(-90deg)}
.gi.is-unfold .gi-w2{transform:rotateY(90deg) ${Z} rotateX(-90deg);transition-delay:.09s}
.gi.is-unfold .gi-w3{transform:rotateY(180deg) ${Z} rotateX(-90deg);transition-delay:.18s}
.gi.is-unfold .gi-w4{transform:rotateY(270deg) ${Z} rotateX(-90deg);transition-delay:.27s}
.gi.is-rise .gi-star{opacity:1;transform:translate3d(0,calc(var(--s)*-.72),0) scale3d(1,1,1) rotate(0deg)}
.gi.is-grow .gi-star{transform:translate3d(0,calc(var(--s)*-.25),0) scale3d(13,13,1) rotate(36deg);transition:transform 1.05s cubic-bezier(.6,0,.9,.4)}
.gi.is-imp .gi-cam{transform:${CAM(0, -24, '.5,.5,.5')};transition:transform .2s ease-in}
.gi.is-gone .gi-st,.gi.is-gone .gi-mc{visibility:hidden}
.gi.is-hinge .gi-lid{transform-origin:50% 39% calc(var(--s)*-.55);transform:translate3d(0,0,0) rotateX(112deg) rotateY(0deg) rotateZ(0deg);transition:transform 1.2s cubic-bezier(.3,1.2,.5,1)}
.gi.is-tilt .gi-cam{transform:${CAM(-.06, -70, '1.55,1.55,1.55')};transition:transform 1.4s cubic-bezier(.5,0,.3,1)}
.gi.is-dive .gi-cam{transform:${CAM(-.1, -84, '3.4,3.4,3.4')};transition:transform 1.5s cubic-bezier(.6,0,.9,.5)}
.gi.is-dive .gi-st{opacity:0;transition:opacity .7s .8s}
.gi.is-dive .gi-mc,.gi.is-dive .gi-rays{opacity:0}
.gi.is-tun .gi-flash{opacity:.94;transform:scale(3.2);transition:transform 1.7s cubic-bezier(.5,0,.8,.6),opacity .9s}
.gi.is-lup .gi-lid{transform:translate3d(0,calc(var(--s)*-.95),0) rotateX(-14deg) rotateY(0deg) rotateZ(16deg);transition:transform .4s cubic-bezier(.2,.8,.4,1)}
.gi.is-ltip .gi-lid{transform:translate3d(calc(var(--s)*1.3),calc(var(--s)*.55),0) rotateX(-58deg) rotateY(0deg) rotateZ(168deg);transition:transform .75s cubic-bezier(.5,0,.8,.6)}
.gi.is-fl3 .gi-flash{opacity:.9;transform:scale(1.5);transition:transform .45s ease-out,opacity .15s}
.gi.is-fl .gi-flash{opacity:1;transform:scale(4.4);transition:transform 1s cubic-bezier(.5,0,.8,.5),opacity .45s}

.gi-snd{position:fixed;top:12px;top:calc(12px + env(safe-area-inset-top));right:12px;z-index:12;width:46px;height:46px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;cursor:pointer;background:linear-gradient(150deg,#D5273F,#8A0D1E);box-shadow:0 0 0 2px rgba(255,249,236,.92),0 6px 16px rgba(3,20,14,.45);-webkit-tap-highlight-color:transparent;transition:transform .25s cubic-bezier(.22,.8,.24,1)}
.gi-snd:active{transform:scale(.94)}
.gi-snd svg{width:24px;height:24px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.gi-snd .gi-spk{fill:#fff}.gi-snd .gi-wv{display:none}.gi-snd.on .gi-wv{display:inline}.gi-snd.on .gi-mx{display:none}

@keyframes gi-rot{to{transform:rotate(360deg)}}
@keyframes gi-breathe{from{opacity:.55}to{opacity:1}}
@keyframes gi-bob{from{transform:translate3d(0,calc(var(--s)*-.04),0)}to{transform:translate3d(0,calc(var(--s)*.03),0)}}
@keyframes gi-tap{from{opacity:.55;transform:translateY(0)}to{opacity:1;transform:translateY(-4px)}}
@keyframes gi-pulse{from{transform:scale(.93)}to{transform:scale(1.07)}}
@keyframes gi-wig{0%,100%{${WIG(0)}}7%{${WIG(-4)}}14%{${WIG(4)}}21%{${WIG(0)}}36%{${WIG(-6)}}44%{${WIG(6)}}52%{${WIG(0)}}66%{${WIG(-8)}}74%{${WIG(8)}}82%{${WIG(-5)}}90%{${WIG(3)}}}
@media (prefers-reduced-motion:reduce){.gi,.gi *{animation:none!important;transition-duration:.01ms!important}}
`;

const MC = '<svg viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke="#F3B93F"><circle cx="100" cy="100" r="97" stroke-width="1.5" opacity=".75"/><circle cx="100" cy="100" r="86" stroke-width="6" stroke-dasharray="1.5 9.75" opacity=".6"/><path d="M100 22L178 100 100 178 22 100ZM44.8 44.8H155.2V155.2H44.8Z" stroke-width="1.2" opacity=".5"/><circle cx="100" cy="100" r="55" stroke-width="1.2" opacity=".55"/></g></svg>';
const STAR = '<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="giStar"><stop offset="0" stop-color="#FFFDF2"/><stop offset=".42" stop-color="#FFE08A" stop-opacity=".7"/><stop offset="1" stop-color="#FFD978" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="50" fill="url(#giStar)"/><polygon points="50,4 61.2,34.6 93.8,35.8 68.1,55.9 77,87.2 50,69 23,87.2 31.9,55.9 6.2,35.8 38.8,34.6" fill="#FFF6D6" stroke="#F3B93F" stroke-width="2.4" stroke-linejoin="round"/></svg>';
const four = f => [1, 2, 3, 4].map(f).join('');
const TPL = '<canvas class="gi-cv"></canvas>' +
  '<div class="gi-top"><div class="gi-ttl"><p>Bureau of Equipment</p><h1>Christmas Party 2026</h1></div><div class="gi-greet"><h2>Merry Christmas!</h2><p>Welcome to the BOE Christmas Party</p></div></div>' +
  '<div class="gi-gw"><div class="gi-rays"></div><div class="gi-aura"></div><div class="gi-mc">' + MC + '</div>' +
  '<div class="gi-st"><div class="gi-sh"></div><div class="gi-bob"><div class="gi-bm"></div><div class="gi-star">' + STAR + '</div><div class="gi-cam"><div class="gi-gift">' +
  '<div class="gi-bd"><i class="gi-bt"></i><i class="gi-gl"></i>' + four(n => '<div class="gi-w gi-w' + n + '"><i class="gi-o"></i><i class="gi-n"></i></div>') + '</div>' +
  '<div class="gi-lid"><i class="gi-lt"></i>' + four(n => '<i class="gi-ls gi-l' + n + '"></i>') + '<div class="gi-bow">' + four(n => '<i class="gi-lp gi-p' + n + '"></i>') + '<i class="gi-kn"></i><i class="gi-kn gi-k2"></i><i class="gi-kn gi-k3"></i></div></div>' +
  '</div></div></div></div><div class="gi-flash"></div><button class="gi-hit" type="button" aria-label="Open the gift"></button></div>' +
  '<p class="gi-tap">Tap the gift to open</p><button class="gi-skip" type="button">Skip</button>';

/* ---------- music ---------- */
let styleEl = null, audio = null, btn = null, resume = false;
function css(){ if (!styleEl) { styleEl = document.createElement('style'); styleEl.textContent = CSS; document.head.appendChild(styleEl); } }
function syncBtn(){ const on = !audio.paused; btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); btn.setAttribute('aria-label', on ? 'Turn music off' : 'Turn music on'); }
function music(on){ if (!audio) return; if (on) { const p = audio.play(); if (p && p.catch) p.catch(() => {}); } else audio.pause(); }
function sound(src){
  if (audio) return audio;
  css();
  audio = new Audio(); audio.preload = 'auto'; audio.loop = true; audio.volume = .6; audio.src = src;
  btn = document.createElement('button'); btn.type = 'button'; btn.className = 'gi-snd';
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="gi-spk" d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path class="gi-wv" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="gi-mx" d="m16 9.5 5 5m0-5-5 5"/></svg>';
  btn.onclick = () => music(audio.paused);
  document.body.appendChild(btn);
  audio.addEventListener('play', syncBtn); audio.addEventListener('pause', syncBtn);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!audio.paused) { resume = true; audio.pause(); } } else if (resume) { resume = false; music(true); } });
  syncBtn();
  return audio;
}

/* ---------- the opening ---------- */
const RGB = ['255,184,77', '255,138,61', '255,217,138', '255,107,74', '255,246,214', '120,230,170', '255,90,110'];
let SPR = null;
function sprites(){
  return SPR || (SPR = RGB.map(c => { const s = document.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(' + c + ',1)'); r.addColorStop(.25, 'rgba(' + c + ',.55)'); r.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return s; }));
}
const PAL = { G: [2, 0, 4], R: [6, 3, 4], E: [5, 4, 5], W: [4, 2] };

function mount(o){
  o = o || {}; css(); sprites();
  const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
  const style = STYLES[o.style] ? +o.style : 1;
  const el = document.createElement('div'); el.className = 'gi'; el.setAttribute('data-style', style); el.innerHTML = TPL;
  if (o.pad) el.style.setProperty('--pad', o.pad + 'px');
  document.body.appendChild(el);
  const q = s => el.querySelector(s), cv = q('.gi-cv'), x = cv.getContext('2d'), gift = q('.gi-gift'), st = q('.gi-st'), top = q('.gi-top');
  const RAD = Math.PI / 180, TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
  let W = 0, H = 0, D = 1, S = 150, cx = 0, cy = 0, raf = 0, dead = false, opened = false, ending = false, last = 0, time = 0;
  let ang = 35, vel = 34, mode = 'spin', a0 = 0, a1 = 0, t0 = 0, wind = 1, windT = 1, orb = 1, orbT = 1, tick = 0;
  const P = [], E = [], timers = [];

  const M = () => { const r = st.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width || 150]; };
  const mouth = () => { const c = M(); return [c[0], c[1] - c[2] * .2, c[2]]; };
  function size(){ W = window.innerWidth; H = window.innerHeight; D = Math.min(window.devicePixelRatio || 1, 1.5); cv.width = Math.round(W * D); cv.height = Math.round(H * D); const c = M(); cx = c[0]; cy = c[1]; S = c[2]; }

  /* particles: 0 ember, 1 spark, 2 ring, 3 orbiting sparkle, 4 pulled in, 5 rising spiral, 6 rocket, 7 light streak, 8 wreath */
  function ember(p, seed){ p.k = 0; p.x = rnd(0, W); p.y = seed ? rnd(0, H) : H + 12; p.vx = rnd(-6, 6); p.vy = -rnd(14, 46); p.r = .7 + Math.random() * Math.random() * 2.4; p.life = rnd(6, 13); p.t = seed ? rnd(0, p.life * .6) : 0; p.c = pick([0, 0, 1, 2, 3]); p.sw = rnd(5, 20); p.ph = rnd(0, TAU); p.tw = rnd(1.5, 5); p.a = rnd(.55, 1); return p; }
  function spark(p){ if (P.length > 900) return; p.k = 1; p.t = 0; p.g = p.g || 0; p.dr = p.dr || 0; p.ph = Math.random() * TAU; P.push(p); }
  function burst(bx, by, n, sp, pal, f){
    f = f || {};
    for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = sp * (f.even ? rnd(.85, 1) : Math.pow(Math.random(), .6)); spark({ x: bx, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v * (f.flat || 1) - (f.up || 0) * sp * .5, g: f.g == null ? 60 : f.g, dr: f.dr == null ? 1.5 : f.dr, life: rnd(f.l0 || .8, f.l1 || 1.8), r: rnd(.8, f.r || 2), c: pick(pal), tw: f.tw || 0 }); }
  }
  const ring = (rx, ry, r0, r1, life, e) => P.push({ k: 2, x: rx, y: ry, r0, r1, e: e || 1, life, t: 0 });
  const emit = (ms, dur, rate, fn) => E.push({ a: time + ms / 1000, b: time + (ms + dur) / 1000, rate, acc: 0, fn });
  const fountain = (ms, dur, rate) => emit(ms, dur, rate, () => { const m = mouth(), s = m[2]; spark({ x: m[0] + rnd(-.22, .22) * s, y: m[1] + rnd(0, .08) * s, vx: rnd(-1, 1) * s * .95, vy: -rnd(1.9, 4) * s, g: s * 3.3, dr: .35, life: rnd(.9, 1.7), r: rnd(.8, 2), c: pick([0, 2, 2, 4]) }); });
  const shower = (ms, dur, rate) => emit(ms, dur, rate, () => spark({ x: rnd(0, W), y: -8, vx: rnd(-18, 18), vy: rnd(45, 130), g: 16, life: rnd(2.2, 3.8), r: rnd(.6, 1.6), c: pick([2, 4, 4, 0]), tw: rnd(6, 14) }));
  const pull = (ms, dur, rate) => emit(ms, dur, rate, () => { const c = M(); P.push({ k: 4, cx: c[0], cy: c[1] + c[2] * .12, rad: rnd(1.1, 2.3) * c[2], vr: -rnd(.35, .6) * c[2], w: rnd(2.2, 4), ph: rnd(0, TAU), r: rnd(.8, 1.9), c: pick([0, 1, 2, 3]), life: 5, t: 0 }); });
  const spiral = (ms, dur, rate, wide) => emit(ms, dur, rate, () => { const c = M(); P.push({ k: 5, cx: c[0], y: c[1] + c[2] * .55, rad: rnd(.45, .95) * c[2] * (wide || 1), vr: -c[2] * .1, vy: -rnd(1.1, 2.3) * c[2], w: rnd(3.2, 5.2), ph: rnd(0, TAU), r: rnd(.9, 2), c: pick([2, 4, 0]), life: rnd(1.6, 2.7), t: 0 }); });
  const streaks = (ms, dur, rate) => emit(ms, dur, rate, () => { const c = M(); P.push({ k: 7, cx: c[0], cy: c[1], ph: rnd(0, TAU), rad: rnd(.15, .6) * c[2], v: rnd(.5, 1.4) * c[2], len: rnd(.08, .3) * c[2], w: rnd(1, 2.6), col: pick(['#FFE9A8', '#FFFDF2', '#F3B93F', '#A8E6C9']), life: rnd(.7, 1.25), t: 0 }); });
  function wreath(n, wx, wy, rad, e){ for (let i = 0; i < n; i++) P.push({ k: 8, cx: wx, cy: wy, rad: rad * rnd(.9, 1.16), e, ph: rnd(0, TAU), w: rnd(.5, 1) * (i % 5 ? 1 : -1), r: rnd(.8, 2.2), c: pick([0, 1, 2, 3, 4]), tw: rnd(3, 8), life: rnd(2.9, 3.5), t: -rnd(0, .7) }); }
  const rush = (ms, dur, rate) => emit(ms, dur, rate, () => spark({ x: rnd(0, W), y: H + 8, vx: rnd(-24, 24), vy: -rnd(170, 360), g: -16, dr: .25, life: rnd(1.5, 2.6), r: rnd(.8, 1.9), c: pick([0, 1, 2, 3]), tw: rnd(4, 9) }));
  function rocket(tx, ty, pal){ const m = mouth(), T = rnd(.62, .78), g = 300; P.push({ k: 6, x: m[0], y: m[1], vx: (tx - m[0]) / T, vy: (ty - m[1] - .5 * g * T * T) / T, g, life: T, t: 0, pal, acc: 0, done: 0 }); }
  function boom(bx, by, pal){ burst(bx, by, 84, S * 2.1, pal, { g: S * .5, dr: 1.7, l0: 1, l1: 1.9, r: 2.2, even: Math.random() < .5 }); ring(bx, by, 4, S * .62, .42, 1); later(380, () => burst(bx, by, 26, S * .9, [4], { g: S * .3, dr: 2, l0: .35, l1: .8, tw: 20, r: 1.3 })); }

  function dot(px, py, R, a, c){ if (a <= .012) return; x.globalAlpha = a > 1 ? 1 : a; const r = R * D; x.drawImage(SPR[c], px * D - r, py * D - r, r * 2, r * 2); }
  function draw(p, dt){
    const k = p.k; let u, a, s, c;
    if (k === 0) { p.y += p.vy * wind * dt; p.x += (p.vx + Math.sin(p.ph + p.t * 1.3) * p.sw) * dt; if (p.y < -16) { p.t = p.life; return; } a = Math.min(1, p.t / .8) * Math.min(1, (p.life - p.t) / (p.life * .35)) * (.5 + .5 * Math.sin(p.ph * 3 + p.t * p.tw)) * p.a; dot(p.x, p.y, p.r * 5, a, p.c); }
    else if (k === 1) { const f = 1 - p.dr * dt; p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; u = p.t / p.life; a = (1 - u * u) * (p.tw ? .55 + .45 * Math.sin(p.t * p.tw + p.ph) : 1); dot(p.x, p.y, p.r * (3.6 + 2.4 * (1 - u)), a, p.c); }
    else if (k === 2) { u = p.t / p.life; s = p.r0 + (p.r1 - p.r0) * (1 - (1 - u) * (1 - u)); x.globalAlpha = (1 - u) * .9; x.strokeStyle = '#FFE9A8'; x.lineWidth = (1 + 4 * (1 - u)) * D; x.beginPath(); x.ellipse(p.x * D, p.y * D, s * D, s * p.e * D, 0, 0, TAU); x.stroke(); }
    else if (k === 3) { p.ph += p.w * dt; s = Math.sin(p.ph); a = (.22 + .78 * Math.max(0, s)) * orb * (.6 + .4 * Math.sin(p.t * p.tw)); dot(cx + p.rad * S * Math.cos(p.ph), cy + p.h * S + p.rad * S * .3 * s, p.r * 4.5, a, 4); }
    else if (k === 4) { p.vr *= 1 + 1.4 * dt; p.rad += p.vr * dt; p.ph += p.w * dt * (1 + 70 / Math.max(24, p.rad)); if (p.rad < 8) { p.t = p.life; return; } a = Math.min(1, p.t / .35) * Math.min(1, p.rad / 40); dot(p.cx + p.rad * Math.cos(p.ph), p.cy + p.rad * .5 * Math.sin(p.ph), p.r * 4.4, a, p.c); }
    else if (k === 5) { p.ph += p.w * dt; p.y += p.vy * dt; p.rad = Math.max(4, p.rad + p.vr * dt); u = p.t / p.life; a = (1 - u) * Math.min(1, p.t / .2) * (.5 + .5 * Math.max(0, Math.sin(p.ph))) * 1.25; dot(p.cx + p.rad * Math.cos(p.ph), p.y, p.r * 5.6, a, p.c); }
    else if (k === 6) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.acc += dt * 70; while (p.acc >= 1) { p.acc--; spark({ x: p.x, y: p.y, vx: rnd(-14, 14), vy: rnd(10, 50), g: 40, life: rnd(.25, .5), r: rnd(.6, 1.1), c: pick([2, 4]) }); } dot(p.x, p.y, 8, 1, 4); if (!p.done && p.t >= p.life - .034) { p.done = 1; boom(p.x, p.y, p.pal); } }
    else if (k === 8) { if (p.t < 0) return; p.ph += p.w * dt; s = p.rad * (1 + .07 * Math.sin(p.t * 2.2 + p.ph * 3)); a = Math.min(1, p.t / .7) * Math.min(1, (p.life - p.t) / .9) * (.5 + .5 * Math.sin(p.t * p.tw + p.ph)); dot(p.cx + s * Math.cos(p.ph), p.cy + s * p.e * Math.sin(p.ph), p.r * 4.8, a, p.c); }
    else if (k === 7) { p.v *= 1 + 2.4 * dt; p.rad += p.v * dt; u = p.t / p.life; c = Math.cos(p.ph); s = Math.sin(p.ph); const r1 = p.rad + p.len * (1 + p.rad / 160); x.globalAlpha = Math.min(1, p.t / .15) * (1 - u) * .8; x.strokeStyle = p.col; x.lineWidth = p.w * D; x.beginPath(); x.moveTo((p.cx + c * p.rad) * D, (p.cy + s * p.rad) * D); x.lineTo((p.cx + c * r1) * D, (p.cy + s * r1) * D); x.stroke(); }
  }
  function pose(){ gift.style.transform = 'rotateY(' + ang.toFixed(2) + 'deg)'; for (let k = 0; k < 4; k++) gift.style.setProperty('--d' + (k + 1), ((.5 - .5 * Math.cos((ang + k * 90 + 35) * RAD)) * .62).toFixed(3)); }
  /* a drawing error must never trap anyone on this screen: the sparkles are dropped and the opening still ends on time */
  function frame(now){ if (dead) return; raf = requestAnimationFrame(frame); try { step(now); } catch (e) { P.length = 0; E.length = 0; } }
  function step(now){
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; time += dt;
    if (++tick % 40 === 0) { const c = M(); cx = c[0]; cy = c[1]; S = c[2]; }   /* fonts may have moved things */
    wind += (windT - wind) * Math.min(1, dt * 2.5); orb += (orbT - orb) * Math.min(1, dt * 3);
    if (mode === 'spin') ang += vel * dt;
    else if (mode === 'settle') { const u = Math.min(1, (time - t0) / .5); ang = a0 + (a1 - a0) * (1 - Math.pow(1 - u, 3)); if (u >= 1) { pose(); mode = 'hold'; } }
    else if (mode === 'charge') { const u = Math.min(1, (time - t0) / 2.5); vel = 34 + 640 * u * u; ang += vel * dt; }
    if (mode !== 'off' && mode !== 'hold') pose();
    for (let i = E.length - 1; i >= 0; i--) { const e = E[i]; if (time >= e.b) { E.splice(i, 1); continue; } if (time >= e.a) { e.acc += e.rate * dt; while (e.acc >= 1) { e.acc--; e.fn(); } } }
    x.clearRect(0, 0, cv.width, cv.height); x.globalCompositeOperation = 'lighter';
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; if (p.t >= p.life) { if (p.k === 0) ember(p); else { P[i] = P[P.length - 1]; P.pop(); continue; } } draw(p, dt); }
    x.globalAlpha = 1;
  }

  /* timeline helpers */
  const later = (ms, fn) => timers.push(setTimeout(() => { if (!dead && !ending) { try { fn(); } catch (e) { finish(); } } }, ms));
  const on = c => el.classList.add('is-' + c), off = c => el.classList.remove('is-' + c);
  const settle = () => { mode = 'settle'; a0 = ang; a1 = Math.round((ang - 35) / 90) * 90 + 35; t0 = time; };
  const centre = () => { const r = top.getBoundingClientRect(); top.style.transform = 'translateY(' + Math.round((H - (o.pad || 0)) / 2 - (r.top + r.height / 2)) + 'px)'; };

  const RUN = {
    1(){ /* Lid pop: the box shakes, the lid flies off, light and sparks pour out */
      windT = 2.2; on('warm'); settle();
      later(520, () => on('wig'));
      [660, 1030, 1400].forEach((ms, i) => later(ms, () => { const m = mouth(); burst(m[0], m[1] + m[2] * .12, 8 + i * 7, m[2] * 1.3, [2, 4, 0], { g: m[2] * 2.5, l0: .35, l1: .8, flat: .5 }); }));
      later(1680, () => { off('wig'); on('sq'); });
      later(1930, () => { off('sq'); on('loff'); on('lit'); on('beam'); windT = 3; const m = mouth(); ring(m[0], m[1], m[2] * .2, m[2] * 2, .9, .4); burst(m[0], m[1], 70, m[2] * 3.2, [2, 4, 0, 1], { g: m[2] * 2.4, up: 1 }); fountain(0, 2300, 120); fountain(2300, 1900, 36); });
      later(3100, () => { on('greet'); shower(0, 3000, 24); });
      later(6100, () => on('fl'));
    },
    2(){ /* Star bloom: the box opens like a flower and a star rises out of it */
      windT = 1.8; on('warm'); settle();
      later(480, () => on('bow'));
      later(950, () => on('lidup'));
      later(1750, () => { on('unfold'); on('lit'); const c = M(); ring(c[0], c[1] + c[2] * .5, c[2] * .3, c[2] * 1.9, 1.1, .34); });
      later(2150, () => { const c = M(); burst(c[0], c[1] + c[2] * .5, 46, c[2] * 1.7, [2, 0, 4], { flat: .34, g: -20, dr: 1.2 }); });
      later(2550, () => { on('rise'); spiral(0, 3300, 80); });
      later(3700, () => { on('greet'); shower(0, 2300, 18); });
      later(5950, () => { on('grow'); on('fl'); });
    },
    3(){ /* Ember storm: the gift spins faster, glows hot and bursts into embers */
      windT = 3.2; orbT = 0; on('warm'); on('hot'); mode = 'charge'; t0 = time;
      pull(0, 2450, 70);
      later(2450, () => on('imp'));
      later(2650, () => { mode = 'off'; on('gone'); on('fl3'); windT = 4.5; const c = M(), y = c[1] + c[2] * .15; burst(c[0], y, 240, c[2] * 4.2, [0, 1, 2, 3, 4], { g: -30, dr: 1.1, l0: 1.2, l1: 2.6, r: 2.6 }); ring(c[0], y, c[2] * .2, c[2] * 3, 1, 1); });
      later(2950, () => { off('fl3'); const c = M(); ring(c[0], c[1] + c[2] * .15, c[2] * .2, c[2] * 4.2, 1.3, 1); rush(0, 3100, 46); });
      later(3200, () => { centre(); on('ember'); on('greet'); const g = q('.gi-greet').getBoundingClientRect(), rad = Math.min(W * .49, g.width / 2 + 30); wreath(170, W / 2, (H - (o.pad || 0)) / 2, rad, Math.min(.72, Math.max(.5, (g.height / 2 + 46) / rad))); });
      later(6100, () => on('fl'));
    },
    4(){ /* Dive in: the lid swings open and we fly into the light */
      windT = 1.6; on('warm'); settle();
      later(560, () => { on('hinge'); on('lit'); });
      later(1050, () => { on('beam'); fountain(0, 1800, 46); });
      later(1950, () => on('tilt'));
      later(3250, () => { on('dive'); on('tun'); orbT = 0; windT = 5; streaks(0, 3200, 46); });
      later(4300, () => { centre(); on('day'); on('greet'); });
      later(6200, () => on('fl'));
    },
    5(){ /* Fireworks: the lid tumbles off and rockets shoot out of the box */
      windT = 1.6; on('warm'); settle();
      later(520, () => on('wig2'));
      later(1280, () => { off('wig2'); on('lup'); on('lit'); const m = mouth(); burst(m[0], m[1], 36, m[2] * 2.2, [2, 4, 0], { g: m[2] * 2, up: 1 }); });
      later(1640, () => on('ltip'));
      [[1500, .22, .2, 'G'], [2150, .78, .17, 'R'], [2800, .5, .1, 'E'], [3500, .16, .34, 'R'], [4150, .84, .36, 'G'], [4800, .34, .14, 'E'], [5350, .66, .12, 'G'], [5420, .5, .28, 'R'], [5490, .2, .2, 'W']].forEach(s => later(s[0], () => rocket(W * s[1], H * s[2], PAL[s[3]])));
      later(3000, () => on('greet'));
      later(6300, () => on('fl'));
    }
  };

  function finish(){
    if (ending) return; ending = true;
    timers.forEach(clearTimeout); el.classList.add('is-out');
    setTimeout(() => { if (dead) return; kill(); if (o.onDone) o.onDone(); }, calm ? 60 : 1000);
  }
  function kill(){ dead = true; ending = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); window.removeEventListener('resize', size); if (el.parentNode) el.parentNode.removeChild(el); }
  function openGift(){
    if (opened || ending) return; opened = true;
    on('go'); music(true);
    if (o.onOpen) o.onOpen();
    if (calm) { timers.push(setTimeout(finish, 300)); return; }
    timers.push(setTimeout(finish, 7000));   /* the fade takes one more second: 8 seconds in all */
    try { RUN[style](); } catch (e) { finish(); }
  }

  size(); pose();
  for (let i = Math.round(Math.min(120, Math.max(48, W * H / 8500))); i--;) P.push(ember({}, true));
  for (let i = 0; i < 12; i++) P.push({ k: 3, ph: rnd(0, TAU), w: rnd(.5, 1.1) * (i % 2 ? 1 : -1), rad: rnd(.75, 1.35), h: rnd(-.25, .45), r: rnd(.5, 1.1), tw: rnd(3, 7), t: 0, life: 1e9 });
  window.addEventListener('resize', size);
  q('.gi-hit').onclick = openGift; q('.gi-skip').onclick = finish;
  last = performance.now();
  if (calm) { mode = 'hold'; frame(last); cancelAnimationFrame(raf); } else raf = requestAnimationFrame(frame);
  return { el, kill, open: openGift, skip: finish };
}

window.GiftIntro = { mount, sound, music, styles: STYLES };
})();
