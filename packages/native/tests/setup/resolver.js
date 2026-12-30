/* Jest takes one resolver, and two packages bring one: React Native's own, and Reanimated's, which skips the half that needs a device. */
const reactNative = require("@react-native/jest-preset/jest/resolver.js");
const reanimated = require("react-native-reanimated/jest/resolver.js");

module.exports = (request, options) => reanimated(request, { ...options, defaultResolver: (path, others) => reactNative(path, { ...others, defaultResolver: options.defaultResolver }) });
