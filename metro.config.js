const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);
const existingBlockList = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(existingBlockList)
    ? existingBlockList
    : existingBlockList ? [existingBlockList] : []),
  /[\\/]\.validation[\\/]/,
];
config.resolver.assetExts.push("wasm");
const original = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const next = original ? original(middleware, server) : middleware;
  return (req, res, done) => {
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
    return next(req, res, done);
  };
};
module.exports = config;
