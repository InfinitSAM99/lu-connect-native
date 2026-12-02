const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

config.watcher = {
  ...config.watcher,
  ignorePatterns: [
    /node_modules/,
    ...(config.watcher?.ignorePatterns || [])
  ]
};

module.exports = config;
