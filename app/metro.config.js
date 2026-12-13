// Lets the app import ../shared (pure JS used by app, server and web demo).
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, '../shared')];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];

// Website only (npm run web, npm run build:web): swap native-only modules for small stand-ins in web-shims/.
const webShims = { 'expo-secure-store': path.resolve(__dirname, 'web-shims/secure-store.js') };
config.resolver.resolveRequest = (context, name, platform) => {
  if (platform === 'web' && webShims[name]) return { type: 'sourceFile', filePath: webShims[name] };
  return context.resolveRequest(context, name, platform); // Metro's default resolver
};
module.exports = config;
