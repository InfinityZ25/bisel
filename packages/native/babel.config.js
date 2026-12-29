/* For jest alone: bob brings its own, and Metro reads the example's. */
module.exports = {
  presets: ["module:@react-native/babel-preset"],
  plugins: ["react-native-worklets/plugin"],
};
