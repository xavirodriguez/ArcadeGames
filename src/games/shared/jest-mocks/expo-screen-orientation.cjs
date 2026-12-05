module.exports = {
  OrientationLock: { LANDSCAPE: 'LANDSCAPE', PORTRAIT_UP: 'PORTRAIT_UP' },
  lockAsync: async () => {},
  unlockAsync: async () => {},
  getOrientationAsync: async () => 1,
  addOrientationChangeListener: () => ({ remove: () => {} }),
  removeOrientationChangeListener: () => {},
};
