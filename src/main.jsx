import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/schibsted-grotesk";
import "./styles.css";
import { StoreProvider } from "./store.jsx";
import App from "./app.jsx";

createRoot(document.getElementById("root")).render(
  <BrowserRouter><StoreProvider><App /></StoreProvider></BrowserRouter>,
);
