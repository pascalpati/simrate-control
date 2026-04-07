const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods to renderer
contextBridge.exposeInMainWorld('simConnect', {
  // Get current sim data
  getSimData: () => ipcRenderer.invoke('get-sim-data'),

  // Set sim rate
  setSimRate: (rate) => ipcRenderer.send('set-sim-rate', rate),

  // Toggle overlay visibility
  toggleOverlay: () => ipcRenderer.send('toggle-overlay'),

  // Listen for sim data updates
  onSimDataUpdate: (callback) => {
    ipcRenderer.on('sim-data-update', (event, data) => callback(data));
  },

  // Remove listener
  removeSimDataListener: () => {
    ipcRenderer.removeAllListeners('sim-data-update');
  }
});
