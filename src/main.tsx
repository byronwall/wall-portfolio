import { render } from "solid-js/web";
import "@fontsource/schibsted-grotesk/latin-500.css";
import "@fontsource/schibsted-grotesk/latin-700.css";
import "./app.css";
import { App } from "./App.tsx";
render(() => <App />, document.getElementById("app")!);
