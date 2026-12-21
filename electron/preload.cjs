const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('dentalClinicDesktop', {
  isDesktop: true,
  platform: process.platform,
});
