module.exports = function (api) {
  api.cache(true);
  return {
    // babel-preset-expo adds the Reanimated plugin itself when the package is installed.
    presets: [["babel-preset-expo", { jsxImportSource: "nativewind" }], "nativewind/babel"]
  };
};
