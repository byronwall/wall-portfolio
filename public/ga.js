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
  gtag("config", id);
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.append(script);
}
