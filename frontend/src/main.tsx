import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import "./experience.css";
import "./institutional.css";
import "./library.css";
import "./research-theme.css";
import "./light-design.css";
import "./local-analysis.css";
import "./comparison-design.css";
import "./editorial.css";
import "./description-filter.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
