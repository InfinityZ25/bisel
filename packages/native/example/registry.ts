import type { ComponentType } from "react";

import { AvatarDemo } from "./demos/avatar";
import { BadgeDemo } from "./demos/badge";
import { ButtonDemo } from "./demos/button";
import { CardDemo } from "./demos/card";
import { CheckboxDemo } from "./demos/checkbox";
import { DepthDemo } from "./demos/depth";
import { DialDemo } from "./demos/dial";
import { DialogDemo } from "./demos/dialog";
import { DisclosureDemo } from "./demos/disclosure";
import { EmptyStateDemo } from "./demos/empty-state";
import { FieldDemo } from "./demos/field";
import { FormDemo } from "./demos/form";
import { GaugeDemo } from "./demos/gauge";
import { GuardDemo } from "./demos/guard";
import { HoldButtonDemo } from "./demos/hold-button";
import { LevelDemo } from "./demos/level";
import { LeverDemo } from "./demos/lever";
import { MenuDemo } from "./demos/menu";
import { MeterDemo } from "./demos/meter";
import { MotionDemo } from "./demos/motion";
import { NoticeDemo } from "./demos/notice";
import { PinInputDemo } from "./demos/pin-input";
import { PowerButtonDemo } from "./demos/power-button";
import { ProgressDemo } from "./demos/progress";
import { SegmentedDemo } from "./demos/segmented";
import { RadioGroupDemo } from "./demos/radio-group";
import { RevealDemo } from "./demos/reveal";
import { RowDemo } from "./demos/row";
import { SelectDemo } from "./demos/select";
import { SheetDemo } from "./demos/sheet";
import { SlideToDemo } from "./demos/slide-to";
import { SliderDemo } from "./demos/slider";
import { StatDemo } from "./demos/stat";
import { StepperDemo } from "./demos/stepper";
import { SurfaceDemo } from "./demos/surface";
import { SwipeRowDemo } from "./demos/swipe-row";
import { SwitchDemo } from "./demos/switch";
import { TabBarDemo } from "./demos/tab-bar";
import { TabsDemo } from "./demos/tabs";
import { TextDemo } from "./demos/text";
import { ThemeDemo } from "./demos/theme";
import { TickerDemo } from "./demos/ticker";
import { TiltDemo } from "./demos/tilt";
import { ToastDemo } from "./demos/toast";
import { VesselDemo } from "./demos/vessel";
import { WheelPickerDemo } from "./demos/wheel-picker";

export type Demo = {
  /** What it's called in an address: ?demo=button */
  slug: string;
  name: string;
  component: ComponentType;
};

/** One screen for each component, in the order they're listed. A demo that isn't here can't be opened, nor photographed. */
export const demos: Demo[] = [
  { slug: "depth", name: "Depth, Card, Well", component: DepthDemo },
  { slug: "text", name: "Text, icons", component: TextDemo },
  { slug: "motion", name: "Glide, Reveal, Swap, Ticker", component: MotionDemo },
  { slug: "reveal", name: "Reveal, Swap, AutoSize", component: RevealDemo },
  { slug: "surface", name: "Surface", component: SurfaceDemo },
  { slug: "tilt", name: "Tilt, TiltLayer", component: TiltDemo },
  { slug: "disclosure", name: "Disclosure, Accordion", component: DisclosureDemo },
  { slug: "button", name: "Button", component: ButtonDemo },
  { slug: "switch", name: "Switch", component: SwitchDemo },
  { slug: "segmented", name: "Segmented", component: SegmentedDemo },
  { slug: "slider", name: "Slider", component: SliderDemo },
  { slug: "field", name: "Field, Input", component: FieldDemo },
  { slug: "form", name: "Form", component: FormDemo },
  { slug: "pin-input", name: "PinInput", component: PinInputDemo },
  { slug: "checkbox", name: "Checkbox", component: CheckboxDemo },
  { slug: "radio-group", name: "RadioGroup", component: RadioGroupDemo },
  { slug: "tab-bar", name: "TabBar", component: TabBarDemo },
  { slug: "tabs", name: "Tabs", component: TabsDemo },
  { slug: "row", name: "Row, RowGroup", component: RowDemo },
  { slug: "menu", name: "Menu, ContextMenu", component: MenuDemo },
  { slug: "select", name: "Select", component: SelectDemo },
  { slug: "sheet", name: "Sheet", component: SheetDemo },
  { slug: "dialog", name: "Dialog", component: DialogDemo },
  { slug: "card", name: "Card, Well, Facts", component: CardDemo },
  { slug: "badge", name: "Badge, Count, Tag, Stage", component: BadgeDemo },
  { slug: "avatar", name: "Avatar, AvatarGroup, Person", component: AvatarDemo },
  { slug: "stat", name: "Stat, StatGrid, Delta", component: StatDemo },
  { slug: "meter", name: "Meter", component: MeterDemo },
  { slug: "progress", name: "Progress, Skeleton, Spinner", component: ProgressDemo },
  { slug: "ticker", name: "Ticker", component: TickerDemo },
  { slug: "notice", name: "Notice", component: NoticeDemo },
  { slug: "toast", name: "Toaster, toast()", component: ToastDemo },
  { slug: "empty-state", name: "EmptyState", component: EmptyStateDemo },
  { slug: "stepper", name: "NumberStepper", component: StepperDemo },
  { slug: "hold-button", name: "HoldButton", component: HoldButtonDemo },
  { slug: "power-button", name: "PowerButton", component: PowerButtonDemo },
  { slug: "wheel-picker", name: "WheelPicker", component: WheelPickerDemo },
  { slug: "slide-to", name: "SlideTo", component: SlideToDemo },
  { slug: "swipe-row", name: "SwipeRow", component: SwipeRowDemo },
  { slug: "dial", name: "Dial", component: DialDemo },
  { slug: "lever", name: "Lever", component: LeverDemo },
  { slug: "guard", name: "GuardedSwitch", component: GuardDemo },
  { slug: "gauge", name: "Gauge", component: GaugeDemo },
  { slug: "level", name: "Level", component: LevelDemo },
  { slug: "vessel", name: "Vessel", component: VesselDemo },
  { slug: "theme", name: "Looks", component: ThemeDemo },
];
