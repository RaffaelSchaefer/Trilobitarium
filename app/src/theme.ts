import {
  createDarkTheme,
  createLightTheme,
  type BrandVariants,
} from "@fluentui/react-components";

// Deep orange behind white labels, lighter orange on charcoal surfaces.
const amber: BrandVariants = {
  10: "#210b00",
  20: "#361200",
  30: "#4b1900",
  40: "#602100",
  50: "#752900",
  60: "#8b3200",
  70: "#a23c00",
  80: "#b64700",
  90: "#d25700",
  100: "#e96b0d",
  110: "#fb8529",
  120: "#ff9f52",
  130: "#ffb779",
  140: "#ffcfaa",
  150: "#ffe3cc",
  160: "#fff2e7",
};
export const lightTheme = createLightTheme(amber);
export const darkTheme = {
  ...createDarkTheme(amber),
  colorBrandForeground1: amber[120],
  colorBrandForeground2: amber[130],
  colorBrandForegroundLink: amber[120],
  colorBrandBackground: amber[80],
  colorBrandBackgroundHover: amber[70],
  colorBrandBackgroundPressed: amber[60],
};
