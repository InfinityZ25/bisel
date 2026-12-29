import { Platform } from "react-native";

declare const process: { env: { NODE_ENV?: string } };

const web = Platform.OS === "web";
const test = process.env.NODE_ENV === "test";

/*
 * What an animated style is made of, for whoever has to be told: a browser's
 * bundler or an app's tests, without the worklets plugin. On a phone Reanimated
 * finds it by itself, and saying it as well is a warning in every app's console,
 * for each. So never write the list by itself: useAnimatedStyle(…, needs([x])).
 */
export const needs = <List,>(list: List): List | undefined => (web || test ? list : undefined);
/** The same for useDerivedValue, useAnimatedReaction and useAnimatedScrollHandler, which are as on a phone in tests too. */
export const needsOnWeb = <List,>(list: List): List | undefined => (web ? list : undefined);
