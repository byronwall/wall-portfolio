import { render } from "solid-js/web";
import "@fontsource/libre-bodoni/latin-400.css";
import "@fontsource/libre-bodoni/latin-400-italic.css";
import "./app.css";
import { App } from "./App.tsx";
render(() => <App />, document.getElementById("app")!);
