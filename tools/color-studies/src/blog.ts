declare const __BLOG__: boolean;
/** True in the version that lives on the blog. */
export const BLOG = typeof __BLOG__ !== "undefined" && __BLOG__;
export const CREDIT = "byroni.us/tools/color-studies";
/** Counts what people do, never what they made it from. */
export const count = (what: string, study?: string) => (globalThis as { gtag?: (...a: unknown[]) => void }).gtag?.("event", what, study ? { study } : {});
