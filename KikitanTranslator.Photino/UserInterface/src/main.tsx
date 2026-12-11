import ReactDOM from "react-dom/client";
import { ThemeProvider, createTheme } from "@mui/material";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";
import App from "./page";

import "./globals.css";
import { init } from "./util/photino.ts";
import { applyMd3Theme, getSavedMd3Seed } from "./util/md3Theme.ts";

// Apply saved Material You seed before first paint so there is zero color flash
applyMd3Theme(getSavedMd3Seed(), false);

const md3MuiTheme = createTheme({
    palette: {
        mode: "dark",
        primary: {
            main: "#D0BCFF",
            contrastText: "#381E72",
        },
        secondary: {
            main: "#CCC2DC",
            contrastText: "#332D41",
        },
        error: {
            main: "#F2B8B5",
            contrastText: "#601410",
        },
        background: {
            default: "transparent",
            paper: "#211F26",
        },
    },
    typography: {
        fontFamily: '"Roboto", "Microsoft YaHei UI", "Segoe UI", -apple-system, sans-serif',
        button: {
            textTransform: "none",
            fontWeight: 500,
        },
    },
    shape: {
        borderRadius: 12,
    },
    components: {
        MuiButton: {
            defaultProps: {
                disableElevation: true,
            },
            styleOverrides: {
                root: {
                    borderRadius: 9999,
                    textTransform: "none",
                    fontWeight: 500,
                    paddingLeft: 16,
                    paddingRight: 16,
                },
            },
        },
        MuiIconButton: {
            styleOverrides: {
                root: {
                    borderRadius: 9999,
                },
            },
        },
        MuiRadio: {
            styleOverrides: {
                root: {
                    color: "var(--md-sys-color-on-surface-variant)",
                    "&.Mui-checked": {
                        color: "var(--md-sys-color-primary)",
                    },
                },
            },
        },
        MuiCheckbox: {
            styleOverrides: {
                root: {
                    color: "var(--md-sys-color-on-surface-variant)",
                    "&.Mui-checked": {
                        color: "var(--md-sys-color-primary)",
                    },
                },
            },
        },
    },
});

init();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <ThemeProvider theme={md3MuiTheme}>
        <App />
    </ThemeProvider>
);
