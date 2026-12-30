import { useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import Animated, { useAnimatedRef, useScrollOffset } from "react-native-reanimated";
import { Path, Svg } from "react-native-svg";

import { Button, Card, Portal, Segmented, TabBar, Text, toast, Toaster, oklchToHex, useTheme, type IconProps, type Place, type TabBarProps, type TabNavigator } from "@bisel/native";
import { CalendarDays, Plus } from "@bisel/native/icons";

import { useBoth } from "../parts";

/** An icon of an app's own, that can be filled in: what lucide-react-native's do as well. */
const glyph = (...lines: string[]) =>
  function Glyph({ size = 24, color, strokeWidth = 1.75, fill = "none" }: IconProps & { fill?: string }) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        {lines.map((line) => <Path key={line} d={line} />)}
      </Svg>
    );
  };
const Home = glyph("M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8");
const Boat = glyph("M7 22a4 4 0 0 1-4-4 1 1 0 0 1 1-1h16a1 1 0 0 1 1 1 4 4 0 0 1-4 4z", "M9.159 2.46a1 1 0 0 1 1.521-.193l9.977 8.98A1 1 0 0 1 20 13H4a1 1 0 0 1-.824-1.567z", "M10 2v15");
const Talk = glyph("M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719");
const You = glyph("M20 21a8 8 0 0 0-16 0", "M17 8a5 5 0 1 1-10 0 5 5 0 0 1 10 0");
const Camera = glyph("M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z", "M15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0");
const Sliders = glyph("M14 17H5", "M19 7h-9", "M20 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0", "M10 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0");

/** The sea on the way there, so that there's something to go by under a bar. */
function Sea({ at }: { at: number }) {
  const { scheme } = useTheme();
  const hue = 205 + at * 31;
  const [sky, far, near] = scheme === "light" ? [0.86, 0.66, 0.45] : [0.5, 0.4, 0.28];
  return (
    <Svg width="100%" height={72} viewBox="0 0 300 72" preserveAspectRatio="none">
      <Path d="M0 0h300v72H0z" fill={oklchToHex(sky!, 0.08, hue)} />
      <Path d={`M0 ${44 - (at % 3) * 6}C60 ${22 + (at % 4) * 7} 110 ${54 - (at % 2) * 14} 170 38S260 ${28 + (at % 3) * 6} 300 44V72H0Z`} fill={oklchToHex(far!, 0.1, hue)} />
      <Path d={`M0 ${62 - (at % 2) * 5}C80 ${48 + (at % 3) * 5} 150 68 210 57S280 53 300 60V72H0Z`} fill={oklchToHex(near!, 0.1, hue)} />
    </Svg>
  );
}

const crossings = [["07:15", "North pier", "Muelle norte"], ["08:05", "Cork Island", "Isla Corcho"], ["09:40", "The lighthouse", "El faro"], ["11:20", "Low Quay", "Muelle bajo"], ["12:55", "Two Sisters", "Las dos hermanas"], ["14:30", "Heron Sands", "Arenal de la Garza"], ["16:10", "North pier", "Muelle norte"], ["18:45", "Cork Island", "Isla Corcho"]] as const;

/** The screen of a phone, with a page of an app in it for a bar to stand under, or over. */
function Phone({ says, title, foot = 0, ...bar }: TabBarProps & { says: string; title: string; /** What it leaves free at the end of its page. */ foot?: number }) {
  const t = useBoth();
  const { colors } = useTheme();
  const page = useAnimatedRef<Animated.ScrollView>();
  const read = useScrollOffset(page);
  return (
    <View style={styles.example}>
      <Text size="small" tone="ink2">{says}</Text>
      <View style={[styles.phone, { borderColor: colors.ink, backgroundColor: colors.canvas }]}>
        <Animated.ScrollView ref={page} nestedScrollEnabled showsVerticalScrollIndicator={false} contentContainerStyle={[styles.page, { paddingBottom: 16 + foot }]}>
          <Text size="heading">{title}</Text>
          {crossings.map(([time, english, other], index) => (
            <Card key={time} flush>
              <Sea at={index} />
              <View style={styles.crossing}>
                <Text weight="medium" style={styles.fills}>{t(english, other)}</Text>
                <Text tone="ink2" tabular>{time}</Text>
              </View>
            </Card>
          ))}
        </Animated.ScrollView>
        <TabBar contained {...bar} {...(foot && { hides: read })} />
      </View>
    </View>
  );
}

/**
 * What React Navigation's tabs and expo-router's hand to a `tabBar`, made by
 * hand, because the gallery has no navigator. In an app of yours it's one line:
 *
 *   <Tabs tabBar={(props) => <TabBar label="Harbour" navigator={props} />}>
 */
function useScreens(screens: readonly { name: string; title: string; icon: Place["icon"]; badge?: number }[]): TabNavigator {
  const [index, setIndex] = useState(0);
  return useMemo(() => {
    const routes = screens.map(({ name }) => ({ key: `${name}-1`, name }));
    return {
      state: { index, routes },
      descriptors: Object.fromEntries(screens.map(({ name, title, icon: Icon, badge }) => [`${name}-1`, { options: { title, tabBarBadge: badge, tabBarIcon: ({ color, size }: { color: string; size: number }) => <Icon color={color} size={size} /> } }])),
      navigation: { emit: () => ({ defaultPrevented: false }), navigate: (name: string) => setIndex(routes.findIndex((route) => route.name === name)) },
    };
  }, [screens, index]);
}

function WithNavigator() {
  const t = useBoth();
  const screens = useMemo(() => [{ name: "today", title: t("Today", "Hoy"), icon: Home }, { name: "boats", title: t("Boats", "Barcos"), icon: Boat }, { name: "talk", title: t("Talk", "Charla"), icon: Talk, badge: 2 }, { name: "you", title: t("You", "Tú"), icon: You }], [t("en", "es")]);
  const navigator = useScreens(screens);
  const says = [t("Two crossings today", "Dos travesías hoy"), t("Heron, Curlew and Tern", "Garza, Zarapito y Charrán"), t("Bruno: see you on deck", "Bruno: nos vemos en cubierta"), t("Ines Marrow, 31 crossings", "Ines Marrow, 31 travesías")];
  return (
    <Framed says={t("Handed what a navigator hands to its tab bar, expo-router's and React Navigation's alike. The screens are theirs.", "Con lo que un navegador le da a su barra, tanto el de expo-router como el de React Navigation. Las pantallas son suyas.")}>
      <View style={styles.screen}><Text size="title">{says[navigator.state.index]}</Text></View>
      <TabBar contained testID="screens" label={t("Harbour", "Puerto")} navigator={navigator} />
    </Framed>
  );
}

function Framed({ says, children }: { says: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.example}>
      <Text size="small" tone="ink2">{says}</Text>
      <View style={[styles.framed, { borderColor: colors.line, backgroundColor: colors.canvas }]}>{children}</View>
    </View>
  );
}

const variants = ["bar", "float", "notch", "blocks"] as const;

export function TabBarDemo() {
  const t = useBoth();
  const [boats, setBoats] = useState(3);
  const [foot, setFoot] = useState<(typeof variants)[number] | "none">("none");
  const places: Place[] = [
    { id: "today", label: t("Today", "Hoy"), icon: Home },
    { id: "boats", label: t("Boats", "Barcos"), icon: Boat },
    { id: "talk", label: t("Talk", "Charla"), icon: Talk, badge: boats },
    { id: "you", label: t("You", "Tú"), icon: You },
  ];
  const long: Place[] = [
    { id: "start", label: "Inicio", icon: Home },
    { id: "trips", label: "Excursiones", icon: Boat },
    { id: "days", label: "Calendario", icon: CalendarDays, badge: true },
    { id: "photos", label: "Fotografías", icon: Camera },
    { id: "settings", label: "Configuración", icon: Sliders },
  ];
  return (
    <>
      <Phone testID="lamp" label={t("Harbour, with a lamp", "Puerto, con una lámpara")} places={places} defaultValue="today" title={t("Crossings today", "Travesías de hoy")} says={t("A lamp runs in a groove along the foot of the bar and shines up onto the one you're in. Take it along with a finger.", "Una lámpara corre por una ranura al pie de la barra y alumbra donde estás. Llévatela con un dedo.")} />
      <Phone testID="drop" variant="float" foot={88} label={t("Harbour, floating", "Puerto, flotante")} places={places} defaultValue="boats" title={t("Boats out now", "Barcos en el agua")} says={t("Above the page. The selection is a drop, pulled out as it travels, and the colours turn exactly at its edge. Read down the page and it goes. At the first scroll back it's there.", "Sobre la página. La selección es una gota que se estira al viajar, y los colores cambian justo en su borde. Baja por la página y se va. Al primer gesto hacia arriba vuelve.")} />
      <Phone testID="cut" variant="notch" label={t("Harbour, cut", "Puerto, con un corte")} places={places} defaultValue="talk" title={t("Messages", "Mensajes")} action={{ label: t("New crossing", "Nueva travesía"), icon: Plus, onSelect: () => setBoats((now) => (now + 1) % 12) }} says={t("The bar is cut, and the cut goes wherever you go. It has something to do in the middle.", "La barra tiene un corte, y el corte va donde vayas. En el medio hay algo que hacer.")} />
      <Phone testID="keys" variant="blocks" foot={88} label={t("Harbour, printed", "Puerto, impresa")} places={places} defaultValue="boats" title={t("Boats out now", "Barcos en el agua")} says={t("Printed keys on solid blocks. The one you're in stays down.", "Teclas impresas sobre bloques macizos. En la que estás se queda hundida.")} />
      <WithNavigator />
      <Framed says={t("Five of them, with words as long as they come. Where they don't fit, only the place you're in says its own.", "Cinco, con palabras de las más largas. Donde no caben, solo dice la suya el sitio en el que estás.")}>
        {variants.map((variant) => (
          <View key={variant} style={styles.long}><TabBar contained testID={`long-${variant}`} variant={variant} label={`Puerto, ${variant}`} places={long} defaultValue="trips" /></View>
        ))}
      </Framed>
      <View style={styles.example}>
        <Text size="small" tone="ink2">{t("At the foot of this very screen. A toast stands over it by itself.", "Al pie de esta misma pantalla. Un aviso se pone encima por sí solo.")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Segmented testID="foot" label={t("At the foot", "Al pie")} value={foot} onValueChange={setFoot} options={[{ value: "none", label: t("None", "Ninguna") }, { value: "bar", label: t("Lamp", "Lámpara") }, { value: "float", label: t("Drop", "Gota") }, { value: "notch", label: t("Cut", "Corte") }, { value: "blocks", label: t("Keys", "Teclas") }]} />
        </ScrollView>
        <Button testID="say" onPress={() => toast.good(t("Heron is in. You can board", "La Garza ha llegado. Puedes embarcar"))} style={styles.start}>{t("Tell me when it's in", "Avisarme cuando llegue")}</Button>
      </View>
      {foot !== "none" && (
        <Portal>
          <TabBar testID="own" variant={foot} label={t("Harbour", "Puerto")} places={places} defaultValue="today" style={styles.foot} />
        </Portal>
      )}
      <Toaster />
    </>
  );
}

const styles = StyleSheet.create({
  example: { gap: 10 },
  phone: { alignSelf: "center", width: "100%", maxWidth: 372, height: 460, borderWidth: 6, borderRadius: 40, overflow: "hidden" },
  page: { gap: 12, paddingTop: 24, paddingHorizontal: 16 },
  crossing: { flexDirection: "row", gap: 12, paddingHorizontal: 12, paddingVertical: 10 },
  fills: { flex: 1 },
  framed: { borderWidth: 1, borderRadius: 14, overflow: "hidden" },
  screen: { height: 120, alignItems: "center", justifyContent: "center", padding: 16 },
  long: { height: 104, justifyContent: "flex-end" },
  start: { alignSelf: "flex-start" },
  foot: { position: "absolute", left: 0, right: 0, bottom: 0 },
});
