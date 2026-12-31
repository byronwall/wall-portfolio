import { render } from "solid-js/web";
import "@fontsource/schibsted-grotesk/latin-500.css";
import "@fontsource/schibsted-grotesk/latin-700.css";
import "./app.css";
import { App } from "./App.tsx";
import { setSource } from "./grad.ts";
import smooth from "./smooth.js?raw";

setSource(smooth);
const root = document.getElementById("app")!; root.textContent = ""; // the blog page ships a plain heading for readers without scripts
render(() => <App />, root);
