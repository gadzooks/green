import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { Demo, isDemo } from "./Demo.tsx";
import { isAbout, Landing } from "./Landing.tsx";
import { keepUpdated } from "./update.ts";
import "@fontsource-variable/figtree";
import "@fontsource/young-serif/latin-400.css";
import "./style.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isDemo(location.pathname) ? <Demo /> : isAbout(location.pathname) ? <Landing /> : <App />}
  </StrictMode>,
);

keepUpdated();
