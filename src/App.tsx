import { Match, Switch } from "solid-js";
import { Book, InkBook } from "./Book.tsx";
import { Keep } from "./Keep.tsx";
import { Layers } from "./Layers.tsx";
import { dark } from "./press.ts";
import { Sheet } from "./Sheet.tsx";
import { look, view } from "./state.ts";
export const App = () => <div style={{ "--ink": dark(look.inks), "--paper": look.inks[0], "--a": look.inks[1], "--b": look.inks[2] ?? look.inks[0] }}><Sheet /><Switch><Match when={view() === "book"}><Book /></Match><Match when={view() === "inks"}><InkBook /></Match><Match when={view() === "layers"}><Layers /></Match><Match when={view() === "keep"}><Keep /></Match></Switch></div>;
