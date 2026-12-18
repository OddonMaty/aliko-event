import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ComponentProps } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { chooseTemplate, openEvent } from "../../lib/actions";
import { PosterCard, Section, TemplateCard } from "../../lib/cards";
import { useCatalog, useMe } from "../../lib/data";
import { F } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { AppText } from "../../lib/kit";
import { C, R, themed, useTheme } from "../../lib/theme";
import { ScreenHeader } from "../../lib/ui";

type IconName = ComponentProps<typeof Ionicons>["name"];

// Accueil : raccourcis vers les 4 services, puis invitations par type d'événement et événements par genre.
export default function Home() {
  useTheme();
  const { t } = useI18n();
  const me = useMe();
  const { catalog, error, reload } = useCatalog();
  const first = me?.name?.split(" ")[0];

  const quick: { icon: IconName; label: string; go: () => void }[] = [
    { icon: "mail-outline", label: t("Invitation"), go: () => router.push({ pathname: "/creer", params: { view: "new" } }) },
    { icon: "ticket-outline", label: t("Événements"), go: () => router.push({ pathname: "/explorer", params: { section: "events" } }) },
    { icon: "bed-outline", label: t("Hôtels"), go: () => router.push({ pathname: "/explorer", params: { section: "hotels" } }) },
    { icon: "boat-outline", label: t("Voyages"), go: () => router.push({ pathname: "/explorer", params: { section: "travel" } }) },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader logo title={first ? `${t("Bonjour")} ${first}` : "Aliko Event"} subtitle={t("Invitations, billets, hôtels et voyages")} onSettings={() => router.push("/reglages")} />
      <ScrollView contentContainerStyle={{ paddingBottom: 28, gap: 22 }}>
        <View style={s.quick}>
          {quick.map((q) => (
            <Pressable key={q.label} onPress={q.go} style={s.q} accessibilityRole="button" accessibilityLabel={q.label}>
              <View style={s.qIcon}><Ionicons name={q.icon} size={24} color={C.primary} /></View>
              <AppText variant="small" style={{ fontFamily: F.semibold }} numberOfLines={1}>{q.label}</AppText>
            </Pressable>
          ))}
        </View>

        {!catalog && !error && <ActivityIndicator color={C.primary} style={{ marginTop: 20 }} />}
        {!!error && !catalog && (
          <Pressable onPress={reload} style={{ padding: 24, alignItems: "center", gap: 6 }}>
            <AppText color={C.bad}>{error}</AppText>
            <AppText color={C.primary}>{t("Réessayer")}</AppText>
          </Pressable>
        )}

        {catalog && (
          <>
            {catalog.categories.map((c) => {
              const list = catalog.templates.filter((tpl) => tpl.categories.includes(c.id)).slice(0, 6);
              if (!list.length) return null;
              return (
                <Section key={c.id} title={c.label} caption={c.tagline} onMore={() => router.push({ pathname: "/creer", params: { view: "new" } })}>
                  {list.map((tpl) => (
                    <TemplateCard key={tpl.id} template={tpl} category={c.id} price={c.prices.essentiel} onPress={() => chooseTemplate(tpl.id, c.id, tpl.name)} />
                  ))}
                </Section>
              );
            })}
            {catalog.eventKinds.map((k) => {
              const list = catalog.events.filter((e) => e.kind === k.id);
              if (!list.length) return null;
              return (
                <Section key={k.id} title={k.label} onMore={() => router.push({ pathname: "/explorer", params: { section: "events" } })}>
                  {list.map((e) => <PosterCard key={e.id} event={e} onPress={() => openEvent(e)} />)}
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
  quick: { flexDirection: "row", gap: 10, paddingHorizontal: 16 },
  q: { flex: 1, alignItems: "center", gap: 6, paddingVertical: 12, backgroundColor: C.card, borderRadius: R.card, borderWidth: 1, borderColor: C.border, minHeight: 84 },
  qIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
}));
