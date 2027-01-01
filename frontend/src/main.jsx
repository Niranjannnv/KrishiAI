import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

// The wheel must not move the page behind the loading screen
document.getElementById("loader")?.addEventListener("wheel", (e) => e.preventDefault(), { passive: false });

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
