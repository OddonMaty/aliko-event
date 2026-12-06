import { Stack, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { WebView } from "react-native-webview";

import { C, useTheme } from "../lib/theme";

// Fixe la largeur de l'écran : aucun défilement ni décalage latéral dans l'app.
const VIEWPORT = `(function(){var m=document.querySelector('meta[name=viewport]');if(!m){m=document.createElement('meta');m.name='viewport';document.head.appendChild(m)}m.content='width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no';})();true;`;

// Ouvre le site (éditeur, achat) dans l'app. La session est créée par /m/open.
export default function Web() {
  useTheme();
  const { url, title } = useLocalSearchParams<{ url: string; title?: string }>();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ title: title || "Aliko Event" }} />
      <WebView
        source={{ uri: url }}
        startInLoadingState
        renderLoading={() => <ActivityIndicator color={C.gold} style={{ position: "absolute", top: "50%", alignSelf: "center" }} />}
        sharedCookiesEnabled
        setSupportMultipleWindows={false}
        allowsBackForwardNavigationGestures
        bounces={false}
        overScrollMode="never"
        scrollEnabled
        showsHorizontalScrollIndicator={false}
        injectedJavaScriptBeforeContentLoaded={VIEWPORT}
      />
    </View>
  );
}
