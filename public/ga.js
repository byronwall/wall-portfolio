// Google Analytics for every page: the layout and the static pages in public/ load this file.
// It runs only on the live site, and not in a frame, so a tool embedded in a post is not a second page view.
if (location.hostname === "byroni.us" && window === window.top) {
  const id = "G-GQQ3NPGZYD";
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    dataLayer.push(arguments);
  };
  gtag("js", new Date());
  // A crawler opens each page once with an iPhone-sized screen but no iPhone user agent.
  // Tag it with the user property visitor_type=crawler, so Analytics reports can filter it out.
  if (screen.width === 375 && screen.height === 812 && !/iPhone/.test(navigator.userAgent)) {
    gtag("set", "user_properties", { visitor_type: "crawler" });
  }
  // A tool names itself on its script tag: <script src="/ga.js" data-tool="pattern-studies" async>.
  const tool = document.currentScript?.dataset.tool;
  if (tool) {
    // A tool keeps its state in the address, and Analytics counts each address change as a page view. It replaces
    // these two functions and listens for Back. Lock the functions and drop its listener, so one visit is one page view.
    for (const name of ["pushState", "replaceState"]) Object.defineProperty(history, name, { value: history[name], writable: false });
    const listen = window.addEventListener;
    window.addEventListener = function (type, ...rest) {
      if (type === "popstate" && /googletagmanager/.test(new Error().stack)) return;
      return listen.call(this, type, ...rest);
    };
  }
  // The part after # can hold what a person drew in a tool, so it is not sent.
  const address = () => location.href.split("#")[0];
  gtag("config", id, tool ? { page_location: address() } : {});
  if (tool) {
    // tools/track.ts puts what people do in window.toolEvents. Send what is there, then the rest as it comes.
    const send = ([kind, action, item]) => gtag("event", `tool_${kind}`, { tool, action, item, page_location: address() });
    const early = window.toolEvents ?? [];
    window.toolEvents = { push: send };
    early.forEach(send);
  }
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.append(script);
}
