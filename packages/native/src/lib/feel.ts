import { scheduleOnRN } from "react-native-worklets";

import { touch, type TouchName } from "./haptics";

/** The same as `touch`, from a gesture or an animation, which run on the thread that draws. */
export const feel = (name: TouchName) => {
  "worklet";
  scheduleOnRN(touch, name);
};
