import { Match, Show, Switch } from "solid-js";
import { Book, InkBook } from "./Book.tsx";
import { Keep } from "./Keep.tsx";
import { Original } from "./Original.tsx";
import { Layers } from "./Layers.tsx";
import { CARD, INK, legible, type } from "./press.ts";
import { Sheet } from "./Sheet.tsx";
import { look, turned, view } from "./state.ts";
export const App = () => <div style={{ "--ink": type(look.inks), "--paper": look.inks[0], "--card": CARD, "--type": INK, "--a": legible(look.inks[1], CARD, 2), "--b": look.inks[2] ? legible(look.inks[2], CARD, 2) : CARD }}><Sheet /><Show when={turned() + 1} keyed><Switch><Match when={view() === "book"}><Book /></Match><Match when={view() === "inks"}><InkBook /></Match><Match when={view() === "layers"}><Layers /></Match><Match when={view() === "original"}><Original /></Match><Match when={view() === "keep"}><Keep /></Match></Switch></Show></div>;
