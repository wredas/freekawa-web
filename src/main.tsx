import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";

const theme = createTheme({
    palette: {
        mode: "light",
        primary: { main: "#1f72c9" },
        secondary: { main: "#cf8b1b" },
        background: { default: "#f5f7fa", paper: "#ffffff" },
    },
    shape: { borderRadius: 12 },
});

const rootEl = document.getElementById("root");
if (!rootEl) {
    throw new Error("Root element '#root' not found");
}

createRoot(rootEl).render(
    <React.StrictMode>
        <ThemeProvider theme={theme}>
            <CssBaseline />
            <App />
        </ThemeProvider>
    </React.StrictMode>,
);
