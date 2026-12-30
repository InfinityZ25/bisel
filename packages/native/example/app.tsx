import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular";
import { Geist_500Medium } from "@expo-google-fonts/geist/500Medium";
import { Geist_600SemiBold } from "@expo-google-fonts/geist/600SemiBold";
import { Geist_700Bold } from "@expo-google-fonts/geist/700Bold";
import { useFonts } from "expo-font";
import { StatusBar, StyleSheet, useColorScheme, View, type ViewProps } from "react-native";
import { GestureHandlerRootView, ScrollView } from "react-native-gesture-handler";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";

import { BiselProvider, Button, Card, IconButton, makeStyles, Press, Text, useForward, useTheme } from "@bisel/native";
import { ChevronLeft, ChevronRight, Moon, Sun } from "@bisel/native/icons";

import { useAddress, type Address } from "./address";
import { Bench } from "./bench";
import { haptics } from "./haptics";
import { demos } from "./registry";

const fonts = {
  regular: { fontFamily: "Geist_400Regular" },
  medium: { fontFamily: "Geist_500Medium" },
  semibold: { fontFamily: "Geist_600SemiBold" },
  bold: { fontFamily: "Geist_700Bold" },
};

export function App() {
  const [address, go] = useAddress();
  const system = useColorScheme() === "dark" ? "dark" : "light";
  // Letters that never come are no reason to show nothing: then it's the device's own.
  const [loaded, failed] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold });
  if (!loaded && !failed) return null;
  return (
    <GestureHandlerRootView>
      <SafeAreaProvider>
        {/* On a phone the way it reads is the phone's. A browser takes it from the page, and this says it for both. */}
        <View style={[styles.fill, address.dir && { direction: address.dir }]} {...((address.dir ? { dir: address.dir } : {}) as ViewProps)}>
          <BiselProvider scheme={address.scheme ?? system} fonts={failed ? undefined : fonts} haptics={haptics} detail={address.detail} locale={address.locale} direction={address.dir} textScale={address.text} prefers={address.still ? { reducedMotion: true } : undefined}>
            <Gallery address={address} go={go} />
          </BiselProvider>
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const useColors = makeStyles(({ colors }) => ({
  page: { backgroundColor: colors.canvas },
  between: { borderTopWidth: 1, borderTopColor: colors.line },
}));

function Gallery({ address, go }: { address: Address; go: (next: Address) => void }) {
  const { scheme } = useTheme();
  const colors = useColors();
  const edge = useSafeAreaInsets();
  const forward = useForward();
  const demo = address.demo === "bench" ? { slug: "bench", name: "Forty buttons", component: Bench } : demos.find(({ slug }) => slug === address.demo);
  const other = scheme === "dark" ? "light" : "dark";
  return (
    <View testID="gallery" style={[styles.page, colors.page, { paddingTop: edge.top, paddingLeft: edge.left, paddingRight: edge.right }]}>
      <StatusBar barStyle={scheme === "dark" ? "light-content" : "dark-content"} />
      <View style={[styles.column, styles.bar]}>
        {demo && <Button variant="ghost" size="sm" icon={forward === 1 ? ChevronLeft : ChevronRight} onPress={() => go({ ...address, demo: undefined })} style={styles.back}>{address.locale?.startsWith("es") ? "Todo" : "All"}</Button>}
        <Text role="heading" size="title" numberOfLines={1} style={styles.name}>{demo?.name ?? "Bisel Native"}</Text>
        <IconButton variant="secondary" size="sm" icon={other === "dark" ? Moon : Sun} label={`Turn it ${other}`} onPress={() => go({ ...address, scheme: other })} />
      </View>
      {/* Its key takes it back to the top when it's another demo. */}
      <ScrollView key={demo?.slug} testID="page" keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.column, styles.content, { paddingBottom: edge.bottom + 32 }]}>
        {demo ? <demo.component /> : <List onOpen={(slug) => go({ ...address, demo: slug })} />}
      </ScrollView>
    </View>
  );
}

function List({ onOpen }: { onOpen: (slug: string) => void }) {
  const { colors } = useTheme();
  const own = useColors();
  const forward = useForward();
  const Onwards = forward === 1 ? ChevronRight : ChevronLeft;
  return (
    <Card flush>
      {demos.map(({ slug, name }, at) => (
        <Press key={slug} testID={`demo-${slug}`} role="link" sinks={false} ringInside tint={colors.surface3} onPress={() => onOpen(slug)} style={[styles.row, at > 0 && own.between]}>
          <Text weight="medium">{name}</Text>
          <Onwards color={colors.ink3} />
        </Press>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1 },
  column: { width: "100%", maxWidth: 680, alignSelf: "center", paddingHorizontal: 20 },
  bar: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 64 },
  // Its words line up with the column, though its hollow edge doesn't show.
  back: { marginStart: -12 },
  name: { flex: 1 },
  content: { gap: 28, paddingTop: 12 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 52, paddingHorizontal: 20, paddingVertical: 8 },
});
