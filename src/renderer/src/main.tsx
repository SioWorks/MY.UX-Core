import { applyLook, DEFAULT_LOOK } from "@myux/kit";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Shell } from "./Shell";

// the look a home has not chosen yet, laid before anything is drawn; a home's own follows when it is read
applyLook(DEFAULT_LOOK);

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root");

createRoot(root).render(
  <StrictMode>
    <Shell />
  </StrictMode>,
);
