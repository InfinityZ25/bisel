import { AndroidHaptics, impactAsync, ImpactFeedbackStyle, notificationAsync, NotificationFeedbackType, performAndroidHapticsAsync, selectionAsync } from "expo-haptics";
import { Platform } from "react-native";

import type { Haptics, TouchName } from "@bisel/native";

/*
 * On an Android these are the system's own, tuned by whoever made the phone. The
 * others in expo-haptics run the motor by hand. One that's newer than the phone
 * is an error, so each has an older one to fall back on.
 */
const android: Record<TouchName, [AndroidHaptics, AndroidHaptics]> = {
  tick: [AndroidHaptics.Segment_Frequent_Tick, AndroidHaptics.Clock_Tick],
  tap: [AndroidHaptics.Context_Click, AndroidHaptics.Context_Click],
  press: [AndroidHaptics.Virtual_Key, AndroidHaptics.Virtual_Key],
  thud: [AndroidHaptics.Long_Press, AndroidHaptics.Long_Press],
  good: [AndroidHaptics.Confirm, AndroidHaptics.Virtual_Key],
  bad: [AndroidHaptics.Reject, AndroidHaptics.Long_Press],
  warn: [AndroidHaptics.Long_Press, AndroidHaptics.Long_Press],
};
const known = (name: TouchName) => Number(Platform.Version) >= (name === "tick" ? 34 : name === "good" || name === "bad" ? 30 : 0);

const ios: Record<TouchName, () => Promise<void>> = {
  tick: selectionAsync,
  tap: () => impactAsync(ImpactFeedbackStyle.Light),
  press: () => impactAsync(ImpactFeedbackStyle.Medium),
  thud: () => impactAsync(ImpactFeedbackStyle.Heavy),
  good: () => notificationAsync(NotificationFeedbackType.Success),
  bad: () => notificationAsync(NotificationFeedbackType.Error),
  warn: () => notificationAsync(NotificationFeedbackType.Warning),
};

/**
 * What makes it felt, with expo-haptics: `<BiselProvider haptics={haptics}>`. The
 * package brings nothing of Expo's along, so this is an app's own, and yours to
 * copy.
 */
export const haptics: Haptics = (name) => {
  if (Platform.OS === "web") return;
  const [now, before] = android[name];
  // A phone with no motor, or saving its battery, says no. That's no mistake of anyone's.
  (Platform.OS === "android" ? performAndroidHapticsAsync(known(name) ? now : before) : ios[name]()).catch(() => {});
};
