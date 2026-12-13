// Runs the example against the library's source in the folder above, without publishing it.
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const libRoot = path.resolve(projectRoot, "..");
// a path as a regex that matches either slash
const pathRegex = (p) =>
  p
    .split(/[\\/]/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("[\\\\/]");

const config = getDefaultConfig(projectRoot);
config.watchFolders = [libRoot];
// one copy of react / react-native: the example's
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, "node_modules")];
config.resolver.disableHierarchicalLookup = true;
config.resolver.extraNodeModules = { "@minalranjit/react-native-liquidglass": libRoot, "react-native-liquidglass": libRoot };
// ignore the library's own dev node_modules
config.resolver.blockList = [new RegExp(`^${pathRegex(path.join(libRoot, "node_modules"))}[\\\\/].*`)];

module.exports = config;
