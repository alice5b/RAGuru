import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { UIProvider } from "./ui";
import "./styles.css";

if (localStorage.getItem("raguru-theme") === "dark") document.body.classList.add("dark");
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><BrowserRouter><UIProvider><App /></UIProvider></BrowserRouter></React.StrictMode>
);
