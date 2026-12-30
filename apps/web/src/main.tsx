import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { keepUpdated } from "./update.ts";
import "@fontsource-variable/figtree";
import "@fontsource/young-serif/latin-400.css";
import "./style.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

keepUpdated();
