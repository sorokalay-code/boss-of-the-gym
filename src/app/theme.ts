import { createTheme } from "@mantine/core";

export const theme = createTheme({
  fontFamily: "system-ui, sans-serif",
  headings: { fontFamily: "system-ui, sans-serif", fontWeight: "750" },
  primaryColor: "brass",
  primaryShade: { light: 8, dark: 3 },
  autoContrast: true,
  colors: {
    brass: [
      "#fff8e9",
      "#fbebcd",
      "#f4d8a4",
      "#e2b76e",
      "#d2a050",
      "#bc8838",
      "#aa7429",
      "#966421",
      "#80551d",
      "#684418",
    ],
    dark: [
      "#eeeeee",
      "#bfc3c9",
      "#a8adb5",
      "#898e97",
      "#707680",
      "#505660",
      "#34383e",
      "#202327",
      "#141619",
      "#0d0f11",
    ],
  },
});
