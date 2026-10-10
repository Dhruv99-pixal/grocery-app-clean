import { app, BrowserWindow, shell } from "electron";
import path from "path";
import { fileURLToPath } from "url";
import http from "http";

// Start backend server
import "./server.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;

function waitForServer(retries = 30) {
    return new Promise((resolve) => {
        const check = () => {
            http.get("http://localhost:3000", () => {
                resolve();
            }).on("error", () => {
                if (retries-- > 0) {
                    setTimeout(check, 500);
                } else {
                    resolve(); // try anyway after timeout
                }
            });
        };
        check();
    });
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        title: "GROCERY.SYS",
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
        },
        autoHideMenuBar: true,
        backgroundColor: "#ffffff",
    });

    waitForServer().then(() => {
        mainWindow.loadURL("http://localhost:3000");
    });

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        return { action: "deny" };
    });

    mainWindow.on("closed", () => {
        mainWindow = null;
    });
}

app.whenReady().then(() => {
    createWindow();
});

app.on("window-all-closed", () => {
    app.quit();
});

app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});