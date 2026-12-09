const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// React Native needs exactly one copy of React. With pnpm, packages that use React
// without declaring it fall back to whichever copy pnpm hoisted, which can be the
// admin app's newer React. Resolve these from this app so every import gets its copy.
const singletons = ["react", "react-native"];
const fromThisApp = path.join(__dirname, "package.json");

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const isSingleton = singletons.some((name) => moduleName === name || moduleName.startsWith(`${name}/`));
  const resolveContext = isSingleton ? { ...context, originModulePath: fromThisApp } : context;
  return context.resolveRequest(resolveContext, moduleName, platform);
};

module.exports = withNativeWind(config, { input: "./global.css" });
