import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";
import { NotesProvider } from "./context/NotesContext";
import { ToastProvider } from "./hooks/useToast";

const root = document.getElementById("root");

if (root) {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <BrowserRouter>
        <ToastProvider>
          <NotesProvider>
            <App />
          </NotesProvider>
        </ToastProvider>
      </BrowserRouter>
    </React.StrictMode>
  );
}
