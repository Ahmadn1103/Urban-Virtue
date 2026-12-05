// The opening. A circle of gold grows from the centre and fills the screen; the house's lockup
// (the emblem, then "Urban Virtue") rises in large ivory letters, laid out exactly like the
// header's; then it shrinks and flies up onto the header's own lockup, and hands over to it
// without a seam, while the gold fades to show the page.
//
// The entrance is pure CSS (".intro" in globals.css), so it plays before any script has loaded,
// and only transform and opacity move, so it stays smooth on slow machines. The inline script
// below (writing to <html>, which React leaves alone, never to the elements it hydrates) copies the
// header lockup's proportions (emblem size and gap, relative to its letters),
// then measures it and sends the lockup there (data-intro: playing -> flying -> seen).
// It plays once per visit; on later pages the script marks <html> "seen" at once so the cover
// never shows. Visitors who prefer reduced motion never see it. Without script the cover simply
// fades away (the CSS fallback). The page's heavy work waits for "seen" (lib/afterIntro).
const SCRIPT = `(function(){
var d=document.documentElement;
try{if(sessionStorage.getItem('uv_intro')){d.setAttribute('data-intro','seen');return}sessionStorage.setItem('uv_intro','1')}catch(e){}
if(matchMedia('(prefers-reduced-motion: reduce)').matches){d.setAttribute('data-intro','seen');return}
d.setAttribute('data-intro','playing');
function q(s){return document.querySelector(s)}
function fs(e){return parseFloat(getComputedStyle(e).fontSize)}
document.addEventListener('DOMContentLoaded',function(){
var l=q('.intro-lockup'),n=q('.site-header .lockup-name'),s=q('.site-header .lockup-seal'),t=q('.site-header .lockup');
if(!l||!n||!s||!t)return;var f=fs(n);
d.style.setProperty('--intro-seal',(s.getBoundingClientRect().width/f)+'em');
d.style.setProperty('--intro-gap',(parseFloat(getComputedStyle(t).columnGap)/f)+'em')});
setTimeout(function(){
var l=q('.intro-lockup'),t=q('.site-header .lockup'),n=q('.site-header .lockup-name');
if(l&&t&&n){var a=l.getBoundingClientRect(),b=t.getBoundingClientRect();
if(b.width){d.style.setProperty('--intro-fly-x',(b.left-a.left)+'px');
d.style.setProperty('--intro-fly-y',(b.top+b.height/2-(a.top+a.height/2))+'px');d.style.setProperty('--intro-fly-s',fs(n)/fs(l))}}
d.setAttribute('data-intro','flying');
setTimeout(function(){d.setAttribute('data-intro','seen')},800)},1600)})()`;

export default function Intro() {
  return (
    <>
      <div className="intro" aria-hidden="true">
        <i />
        <div className="intro-lockup">
          <picture className="intro-seal">
            <source type="image/avif" srcSet="/brand/uv-logo-720.avif" />
            <source type="image/webp" srcSet="/brand/uv-logo-720.webp" />
            {/* eslint-disable-next-line @next/next/no-img-element -- must be in the first HTML, before any script */}
            <img src="/brand/uv-logo.jpg" alt="" width={720} height={720} fetchPriority="high" decoding="async" />
          </picture>
          <span className="intro-word">Urban Virtue</span>
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    </>
  );
}
