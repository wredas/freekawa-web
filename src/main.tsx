import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/dm-mono/latin-400.css";
import "./styles.css";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";

const theme = createTheme({
    typography: {
        fontFamily: '"Space Grotesk", sans-serif',
        h6: { fontWeight: 500 },
        button: { fontWeight: 500 },
    },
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
