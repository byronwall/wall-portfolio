type Kind = "action" | "view" | "save" | "error";
/**
 * Says what a person did. `public/ga.js` sends it on the live site as `tool_<kind>`. Elsewhere it stays in `window.toolEvents`.
 * `action` is what they did, and `item` is the thing that they chose. Both come from the tool, never from the person: no file names, no typed text.
 */
export const track = (kind: Kind, action: string, item?: string) => { const g = globalThis as { toolEvents?: unknown[] }; (g.toolEvents ??= []).push([kind, action, item]); };
