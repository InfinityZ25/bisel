import { useEffect, useState } from "react";
import { BackHandler, Linking, Platform } from "react-native";

import type { Direction, Scheme } from "@bisel/native";

/** Where the gallery is, and how someone would have their phone: `?demo=button&scheme=dark&locale=es&dir=rtl&text=2&still&detail=few`. What isn't said is as the phone is. */
export type Address = { demo?: string; scheme?: Scheme; locale?: string; dir?: Direction; text?: number; still?: boolean; detail?: "full" | "few" };

const web = Platform.OS === "web";

/** From any link there is: biselnative://?demo=button, a page's own address, or the long ones Expo Go makes. */
export function readAddress(link: string | null): Address {
  const said = new URLSearchParams(link?.split("#")[0]?.split("?")[1] ?? "");
  const scheme = said.get("scheme");
  const dir = said.get("dir");
  const detail = said.get("detail");
  return {
    demo: said.get("demo") ?? undefined,
    scheme: scheme === "light" || scheme === "dark" ? scheme : undefined,
    locale: said.get("locale") ?? undefined,
    dir: dir === "ltr" || dir === "rtl" ? dir : undefined,
    text: Number(said.get("text")) || undefined,
    still: said.has("still") || undefined,
    detail: detail === "full" || detail === "few" ? detail : undefined,
  };
}

export function writeAddress(address: Address): string {
  const said = new URLSearchParams();
  for (const [name, value] of Object.entries(address)) if (value) said.set(name, value === true ? "" : String(value));
  const query = said.toString();
  return query && `?${query}`;
}

/** The address and how to go to another. It keeps up with links, with the browser's arrows and with Android's back. */
export function useAddress(): [Address, (next: Address) => void] {
  const [address, setAddress] = useState<Address>(() => (web ? readAddress(location.href) : {}));

  useEffect(() => {
    if (web) {
      const onBack = () => setAddress(readAddress(location.href));
      addEventListener("popstate", onBack);
      return () => removeEventListener("popstate", onBack);
    }
    Linking.getInitialURL().then((link) => link && setAddress(readAddress(link)));
    const links = Linking.addEventListener("url", ({ url }) => setAddress(readAddress(url)));
    return () => links.remove();
  }, []);

  const inside = Boolean(address.demo);
  useEffect(() => {
    if (web || !inside) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      setAddress(({ demo: _, ...rest }) => rest);
      return true;
    });
    return () => back.remove();
  }, [inside]);

  const go = (next: Address) => {
    // Only another place is a step back. Light and dark aren't.
    if (web) history[next.demo === address.demo ? "replaceState" : "pushState"](null, "", writeAddress(next) || location.pathname);
    setAddress(next);
  };
  return [address, go];
}
