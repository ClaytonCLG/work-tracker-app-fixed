// Fallback for using MaterialIcons on Android and web.

import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SymbolWeight, SymbolViewProps } from "expo-symbols";
import { ComponentProps } from "react";
import { OpaqueColorValue, type StyleProp, type TextStyle } from "react-native";

type IconMapping = Record<SymbolViewProps["name"], ComponentProps<typeof MaterialIcons>["name"]>;
type IconSymbolName = keyof typeof MAPPING;

const MAPPING = {
  "house.fill": "home",
  "paperplane.fill": "send",
  "chevron.left.forwardslash.chevron.right": "code",
  "chevron.right": "chevron-right",
  "chevron.left": "chevron-left",
  "calendar": "calendar-today",
  "calendar.badge.checkmark": "event-available",
  "list.bullet": "format-list-bulleted",
  "person.fill": "person",
  "person.circle.fill": "account-circle",
  "gear": "settings",
  "bell.fill": "notifications",
  "bell": "notifications-none",
  "checkmark.circle.fill": "check-circle",
  "xmark.circle.fill": "cancel",
  "plus.circle.fill": "add-circle",
  "minus.circle.fill": "remove-circle",
  "trash.fill": "delete",
  "pencil": "edit",
  "arrow.down.doc.fill": "picture-as-pdf",
  "sun.max.fill": "wb-sunny",
  "moon.fill": "nightlight-round",
  "iphone": "smartphone",
  "chart.bar.fill": "bar-chart",
  "dollarsign.circle.fill": "attach-money",
  "clock.fill": "access-time",
  "checkmark": "check",
  "xmark": "close",
} as IconMapping;

export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color: string | OpaqueColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  return <MaterialIcons color={color} size={size} name={MAPPING[name]} style={style} />;
}
