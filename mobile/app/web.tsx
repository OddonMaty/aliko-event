import { Stack, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { WebView } from "react-native-webview";

import { C } from "../lib/theme";

// Ouvre le site (éditeur, achat) dans l'app. La session est créée par /m/open.
export default function Web() {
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
      />
    </View>
  );
}
