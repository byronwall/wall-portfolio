import { Show } from "solid-js";
import { Book } from "./Book.tsx";
import { Sheet } from "./Sheet.tsx";
import { book } from "./state.ts";
export const App = () => <><Sheet /><Show when={book()}><Book /></Show></>;
