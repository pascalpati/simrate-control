const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const { open, Protocol, SimConnectPeriod, SimConnectDataType } = require('node-simconnect');

// Windows
let mainWindow = null;
let overlayWindow = null;
let tray = null;

// SimConnect
let simConnectHandle = null;
let isConnected = false;

// Sim data
let simData = {
  simRate: 1.0,
  localTime: '00:00:00',
  zuluTime: '00:00:00',
  overlayVisible: true
};

// SimConnect IDs
const DEFINITION_ID = 1;
const REQUEST_ID = 1;

// SimConnect event IDs for sim rate control
const EVENT_SIM_RATE_INCR = 1;
const EVENT_SIM_RATE_DECR = 2;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 350,
    resizable: false,
    frame: true,
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
  mainWindow.setMenuBarVisibility(false);

  mainWindow.on('closed', () => {
    mainWindow = null;
    // Close overlay when main window closes
    if (overlayWindow) {
      overlayWindow.close();
    }
    app.quit();
  });
}

function createOverlayWindow() {
  overlayWindow = new BrowserWindow({
    width: 80,
    height: 36,
    x: 20,
    y: 20,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    focusable: false,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  overlayWindow.loadFile(path.join(__dirname, 'src', 'overlay.html'));
  overlayWindow.setIgnoreMouseEvents(true);
  overlayWindow.hide();
}

function createTray() {
  const iconSize = 16;
  const buffer = Buffer.alloc(iconSize * iconSize * 4);
  for (let i = 0; i < iconSize * iconSize; i++) {
    buffer[i * 4] = 255;     // R
    buffer[i * 4 + 1] = 200; // G
    buffer[i * 4 + 2] = 0;   // B
    buffer[i * 4 + 3] = 255; // A
  }
  const icon = nativeImage.createFromBuffer(buffer, { width: iconSize, height: iconSize });

  tray = new Tray(icon);
  updateTrayMenu();
  tray.setToolTip('SimRate Control');

  tray.on('click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function updateTrayMenu() {
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Show Window', click: () => mainWindow?.show() },
    { type: 'separator' },
    { 
      label: simData.overlayVisible ? 'Disable Overlay' : 'Enable Overlay', 
      click: () => toggleOverlay() 
    },
    { type: 'separator' },
    { label: `SimConnect: ${isConnected ? 'Connected' : 'Disconnected'}`, enabled: false },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]);
  tray?.setContextMenu(contextMenu);
}

function toggleOverlay() {
  simData.overlayVisible = !simData.overlayVisible;
  updateOverlay();
  updateTrayMenu();
  broadcastUpdate();
}

function updateOverlay() {
  if (!overlayWindow) return;

  const isNormalRate = simData.simRate >= 0.99 && simData.simRate <= 1.01;
  const shouldShow = simData.overlayVisible && !isNormalRate;

  if (shouldShow) {
    overlayWindow.showInactive();
  } else {
    overlayWindow.hide();
  }
}

function broadcastUpdate() {
  const data = { ...simData, connected: isConnected };
  mainWindow?.webContents.send('sim-data-update', data);
  overlayWindow?.webContents.send('sim-data-update', data);
}

// SimConnect connection
async function connectSimConnect() {
  try {
    console.log('[SimConnect] Connecting...');
    const { recvOpen, handle } = await open('SimRate Control', Protocol.KittyHawk);

    simConnectHandle = handle;
    isConnected = true;
    console.log('[SimConnect] Connected to', recvOpen.applicationName);

    // Define data we want to receive
    handle.addToDataDefinition(DEFINITION_ID, 'SIMULATION RATE', 'Number', SimConnectDataType.FLOAT64);
    handle.addToDataDefinition(DEFINITION_ID, 'LOCAL TIME', 'Seconds', SimConnectDataType.FLOAT64);
    handle.addToDataDefinition(DEFINITION_ID, 'ZULU TIME', 'Seconds', SimConnectDataType.FLOAT64);

    // Map events for sim rate control
    handle.mapClientEventToSimEvent(EVENT_SIM_RATE_INCR, 'SIM_RATE_INCR');
    handle.mapClientEventToSimEvent(EVENT_SIM_RATE_DECR, 'SIM_RATE_DECR');

    // Request data with CHANGED flag - only fires when values change
    handle.requestDataOnSimObject(
      REQUEST_ID,
      DEFINITION_ID,
      0, // User aircraft
      SimConnectPeriod.SIM_FRAME,
      0, 0, 0 // flags, origin, interval
    );

    // Handle sim data updates
    handle.on('simObjectData', (data) => {
      if (data.requestID === REQUEST_ID) {
        const newSimRate = data.data.readFloat64();
        const localSeconds = data.data.readFloat64();
        const zuluSeconds = data.data.readFloat64();

        // Only update if sim rate changed
        if (Math.abs(newSimRate - simData.simRate) > 0.01) {
          simData.simRate = newSimRate;
          updateOverlay();
        }

        simData.localTime = formatTime(localSeconds);
        simData.zuluTime = formatTime(zuluSeconds);

        broadcastUpdate();
      }
    });

    handle.on('quit', () => {
      console.log('[SimConnect] Simulator quit');
      handleDisconnect();
    });

    handle.on('close', () => {
      console.log('[SimConnect] Connection closed');
      handleDisconnect();
    });

    handle.on('exception', (ex) => {
      console.error('[SimConnect] Exception:', ex);
    });

    updateTrayMenu();
    broadcastUpdate();

  } catch (error) {
    console.error('[SimConnect] Connection failed:', error.message);
    handleDisconnect();
  }
}

function handleDisconnect() {
  isConnected = false;
  simConnectHandle = null;
  updateTrayMenu();
  broadcastUpdate();
  // Retry connection after 5 seconds
  setTimeout(connectSimConnect, 5000);
}

function formatTime(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600) % 24;
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

// Sim rate control functions
function increaseSimRate() {
  if (simConnectHandle && isConnected) {
    simConnectHandle.transmitClientEvent(0, EVENT_SIM_RATE_INCR, 0, 1, 16);
  }
}

function decreaseSimRate() {
  if (simConnectHandle && isConnected) {
    simConnectHandle.transmitClientEvent(0, EVENT_SIM_RATE_DECR, 0, 1, 16);
  }
}

function setSimRate(targetRate) {
  if (!simConnectHandle || !isConnected) return;

  const currentRate = simData.simRate;
  if (Math.abs(currentRate - targetRate) < 0.01) return;

  // Calculate steps needed
  const increase = targetRate > currentRate;
  let steps = 0;

  if (increase) {
    let rate = currentRate;
    while (rate < targetRate && steps < 20) {
      rate = rate < 1 ? rate * 2 : rate + (rate < 2 ? 1 : rate);
      steps++;
    }
    for (let i = 0; i < steps; i++) {
      setTimeout(() => increaseSimRate(), i * 50);
    }
  } else {
    let rate = currentRate;
    while (rate > targetRate && steps < 20) {
      rate = rate <= 1 ? rate / 2 : rate - (rate <= 2 ? 1 : rate / 2);
      steps++;
    }
    for (let i = 0; i < steps; i++) {
      setTimeout(() => decreaseSimRate(), i * 50);
    }
  }
}

// IPC handlers
ipcMain.on('set-sim-rate', (event, rate) => {
  setSimRate(rate);
});

ipcMain.on('toggle-overlay', () => {
  toggleOverlay();
});

ipcMain.handle('get-sim-data', () => {
  return { ...simData, connected: isConnected };
});

// App lifecycle
app.whenReady().then(() => {
  createMainWindow();
  createOverlayWindow();
  createTray();
  connectSimConnect();
});

app.on('window-all-closed', () => {
  app.quit();
});

app.on('before-quit', () => {
  if (simConnectHandle) {
    simConnectHandle.close();
  }
});
