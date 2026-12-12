import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Tier 1 Global Google Maps Auth / Quota Failure Defense
declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

window.gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
};

const originalConsoleError = console.error;
console.error = (...args: unknown[]) => {
  const joined = args.map((a) => String(a ?? "")).join(" ");
  if (
    joined.includes("OverQuotaMapError") ||
    joined.includes("QuotaExceededError") ||
    joined.includes("OVER_QUERY_LIMIT")
  ) {
    window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
  }
  originalConsoleError.apply(console, args);
};

createRoot(document.getElementById("root")!).render(<App />);
