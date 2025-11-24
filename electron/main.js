const { app, BrowserWindow, ipcMain, dialog, desktopCapturer } = require("electron");
const path = require("path");

let mainWindow;
let isScreenSharing = false;

function createWindow() {
  console.log("Creating main window...");
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 1156,
    minHeight: 512,
    frame: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
      backgroundThrottling: false,
    },
  });

  mainWindow.loadURL("http://localhost:5173");

  mainWindow.webContents.setBackgroundThrottling(false);
  mainWindow.webContents.setFrameRate(60);

  mainWindow.webContents.on('did-finish-load', () => {
    console.log('Window loaded');
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

ipcMain.on("window-minimize", () => {
  console.log("Minimize event received");
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on("window-maximize", () => {
  console.log("Maximize event received");
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.on("window-close", () => {
  console.log("Close event received");
  if (mainWindow) mainWindow.close();
});

ipcMain.handle("GET_SCREEN_SOURCES", async () => {
  try {
    const sources = await desktopCapturer.getSources({ 
      types: ["window", "screen"],
      thumbnailSize: { width: 150, height: 150 }
    });
    return sources;
  } catch (error) {
    console.error("Failed to get screen sources:", error);
    throw error;
  }
});

ipcMain.handle("START_SCREEN_SHARE", () => {
  isScreenSharing = true;
  if (mainWindow) {
    mainWindow.webContents.setBackgroundThrottling(false);
    mainWindow.webContents.setFrameRate(60);
    console.log('[Electron] Screen sharing started - background throttling disabled');
  }
});

ipcMain.handle("STOP_SCREEN_SHARE", () => {
  isScreenSharing = false;
  if (mainWindow) {
    mainWindow.webContents.setBackgroundThrottling(true);
    console.log('[Electron] Screen sharing stopped - background throttling enabled');
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
