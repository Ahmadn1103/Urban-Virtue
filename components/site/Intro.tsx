// The opening: a circle of colour grows from the centre of the screen, fills it with gold, then
// lifts to show the page. Pure CSS (see ".intro" in globals.css), so it plays before any script
// loads. The inline script lets it play once per visit: on later pages it marks <html> so the
// cover never shows, and it marks the first page too once the cover has lifted, so pages opened
// from there do not wait for it (--enter-delay). Visitors who prefer reduced motion never see it.
const SCRIPT =
  "(function(){var d=document.documentElement;" +
  "try{if(sessionStorage.getItem('uv_intro'))d.setAttribute('data-intro','seen');" +
  "else sessionStorage.setItem('uv_intro','1')}catch(e){}" +
  "setTimeout(function(){d.setAttribute('data-intro','seen')},2000)})()";

export default function Intro() {
  return (
    <>
      <div className="intro" aria-hidden="true">
        <i />
        <i />
      </div>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    </>
  );
}
