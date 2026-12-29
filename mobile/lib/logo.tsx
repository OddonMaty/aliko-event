import { Image, ImageStyle, StyleProp } from "react-native";

import { useTheme } from "./theme";

// Logos officiels du kit Aliko Event : une version pour fond clair, une pour fond sombre (selon le thème).
const FULL = { light: require("../assets/logo.png"), dark: require("../assets/logo-sombre.png"), ratio: 900 / 418 };
const COMPACT = { light: require("../assets/logo-compact.png"), dark: require("../assets/logo-compact-sombre.png"), ratio: 500 / 232 };

/** Logo complet « aliko. EVENT » (écran de connexion). */
export function LogoFull({ height = 96, style }: { height?: number; style?: StyleProp<ImageStyle> }) {
  const { dark } = useTheme();
  return <Image source={dark ? FULL.dark : FULL.light} resizeMode="contain" accessibilityLabel="Aliko Event" style={[{ height, width: height * FULL.ratio }, style]} />;
}

/** Logo compact « aliko. » (en-têtes). */
export function LogoCompact({ height = 28, style }: { height?: number; style?: StyleProp<ImageStyle> }) {
  const { dark } = useTheme();
  return <Image source={dark ? COMPACT.dark : COMPACT.light} resizeMode="contain" accessibilityLabel="Aliko Event" style={[{ height, width: height * COMPACT.ratio }, style]} />;
}
