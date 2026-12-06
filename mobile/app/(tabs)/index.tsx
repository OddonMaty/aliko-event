import { router } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { chooseTemplate, eventSoon } from "../../lib/actions";
import { PosterCard, Section, TemplateCard } from "../../lib/cards";
import { useCatalog } from "../../lib/data";
import { C } from "../../lib/theme";
import { ScreenHeader } from "../../lib/ui";

// Accueil : un aperçu des services — invitations par type d'événement, puis événements par genre.
export default function Home() {
  useTheme();
  const { catalog, error, reload } = useCatalog();

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader logo title="Aliko Event" subtitle="Invitations et billets pour vos événements" onSettings={() => router.push("/reglages")} />
      <ScrollView contentContainerStyle={{ paddingBottom: 28, gap: 24 }}>
        {!catalog && !error && <ActivityIndicator color={C.gold} style={{ marginTop: 40 }} />}
        {!!error && !catalog && (
          <Pressable onPress={reload} style={{ padding: 24, alignItems: "center", gap: 6 }}>
            <Text style={{ color: C.bad }}>{error}</Text>
            <Text style={{ color: C.gold }}>Réessayer</Text>
          </Pressable>
        )}

        {catalog && (
          <>
            <Text style={s.group}>Invitations</Text>
            {catalog.categories.map((c) => {
              const list = catalog.templates.filter((t) => t.categories.includes(c.id)).slice(0, 6);
              if (!list.length) return null;
              return (
                <Section key={c.id} title={c.label} caption={c.tagline} onMore={() => router.push({ pathname: "/invitations", params: { cat: c.id } })}>
                  {list.map((t) => (
                    <TemplateCard key={t.id} template={t} category={c.id} price={c.prices.essentiel} onPress={() => chooseTemplate(t.id, c.id, t.name)} />
                  ))}
                </Section>
              );
            })}

            <Text style={s.group}>Événements</Text>
            {catalog.eventKinds.map((k) => {
              const list = catalog.events.filter((e) => e.kind === k.id);
              if (!list.length) return null;
              return (
                <Section key={k.id} title={k.label} onMore={() => router.push({ pathname: "/evenements", params: { kind: k.id } })}>
                  {list.map((e) => <PosterCard key={e.id} event={e} onPress={() => eventSoon(e)} />)}
                </Section>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  group: { color: C.gold, fontSize: 13, fontWeight: "700", paddingHorizontal: 16, letterSpacing: 0.5 },
}));
