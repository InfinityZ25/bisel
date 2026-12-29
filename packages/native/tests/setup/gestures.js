/* Gesture Handler looks for the thread that draws as it loads, and a test has none: with Reanimated's resolver that's an error, up to 3.3 at least. jest.config.js puts this in its place. */
module.exports = { installUIRuntimeBindings: () => {} };
