import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import AppSafety from "./components/AppSafety.jsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AppSafety>
      <App />
    </AppSafety>
  </React.StrictMode>
);
