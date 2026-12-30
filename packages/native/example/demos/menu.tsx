import { useState } from "react";
import { View } from "react-native";

import { Badge, Card, ConfirmDialog, ContextMenu, IconButton, Menu, MenuItem, MenuLabel, MenuSeparator, Row, RowGroup, Submenu, Text, type Tone } from "@bisel/native";
import { Copy, Eye, icon, MoreHorizontal, Pencil, Pin, Star, Trash2 } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

const HandOver = icon("M16 3l4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16");
const Anchor = icon("M12 6v16M19 13l2-1a9 9 0 0 1-18 0l2 1M9 11h6M10 4a2 2 0 1 0 4 0a2 2 0 1 0-4 0");

const crew = ["Ines Marrow", "Tomas Reed", "Noor Hale", "Ada Lindqvist"];

export function MenuDemo() {
  const t = useBoth();
  const [who, setWho] = useState(crew[0]!);
  const [pinned, setPinned] = useState(false);
  const [sure, setSure] = useState(false);
  const [done, setDone] = useState("");
  const [columns, setColumns] = useState(["due", "seats"]);
  const [state, setState] = useState<Record<string, string>>({});
  const all = [{ id: "due", name: t("When it leaves", "Cuándo sale") }, { id: "seats", name: t("Seats left", "Plazas libres") }, { id: "boat", name: t("Boat", "Barco") }, { id: "crew", name: t("Who takes the helm", "Quién lleva el timón") }];
  const toggle = (id: string) => setColumns(columns.includes(id) ? columns.filter((each) => each !== id) : [...columns, id]);
  const crossings = [{ at: "07:15", to: "Kelder Sound" }, { at: "08:40", to: "Vessary" }, { at: "10:05", to: "Oster Light" }];
  const kinds: { id: string; name: string; tone: Tone }[] = [{ id: "time", name: t("On time", "Puntual"), tone: "good" }, { id: "late", name: t("Late", "Con retraso"), tone: "warn" }, { id: "off", name: t("Cancelled", "Cancelada"), tone: "bad" }];
  const kindOf = (at: string) => kinds.find(({ id }) => id === (state[at] ?? "time"))!;
  return (
    <>
      <View style={{ gap: 10 }}>
        <Text size="small" tone="ink2">{t("What else can be done with something, on a sheet under the thumb. An entry can hold more: go in, and draw a finger across to come back.", "Qué más se puede hacer con algo, en una hoja bajo el pulgar. Una entrada puede tener más dentro: entra, y desliza el dedo para volver.")}</Text>
        <Card
          title={t("Crossing at 07:15", "Travesía de las 07:15")}
          description={t(`${who} has the helm`, `${who} lleva el timón`)}
          actions={
            <Menu testID="crossing" label={t("Crossing at 07:15", "Travesía de las 07:15")} trigger={<IconButton testID="open-crossing" label={t("What to do with it", "Qué hacer con ella")} icon={MoreHorizontal} variant="secondary" />}>
              <MenuItem icon={Pencil} onSelect={() => setDone(t("Edit", "Editar"))}>{t("Edit", "Editar")}</MenuItem>
              <Submenu testID="hand-over" icon={HandOver} label={t("Hand over to", "Pasar a")} value={who}>
                <MenuLabel>{t("On duty this morning", "De turno esta mañana")}</MenuLabel>
                {crew.map((name) => <MenuItem key={name} checked={name === who} onSelect={() => setWho(name)}>{name}</MenuItem>)}
              </Submenu>
              <MenuItem icon={Copy} onSelect={() => setDone(t("Repeat it tomorrow", "Repetirla mañana"))}>{t("Repeat it tomorrow", "Repetirla mañana")}</MenuItem>
              <MenuItem icon={Pin} checked={pinned} onSelect={() => setPinned(!pinned)}>{t("Keep it at the top", "Mantenerla arriba")}</MenuItem>
              <MenuItem icon={Star} disabled description={t("When it has sailed", "Cuando haya salido")}>{t("Rate it", "Valorarla")}</MenuItem>
              <MenuSeparator />
              <MenuItem icon={Trash2} tone="bad" onSelect={() => setSure(true)}>{t("Cancel the crossing…", "Cancelar la travesía…")}</MenuItem>
            </Menu>
          }
        >
          <Text tone="ink2">{done ? t(`You chose “${done}”.`, `Has elegido «${done}».`) : t("Forty-one people, two bicycles and a cello.", "Cuarenta y una personas, dos bicicletas y un violonchelo.")}</Text>
        </Card>
        <ConfirmDialog
          open={sure}
          onClose={() => setSure(false)}
          tone="danger"
          title={t("Cancel the crossing at 07:15?", "¿Cancelar la travesía de las 07:15?")}
          description={t("Forty-one people hear of it at once.", "Se avisa al momento a cuarenta y una personas.")}
          confirmLabel={t("Cancel it", "Cancelarla")}
          cancelLabel={t("Keep it", "Mantenerla")}
          onConfirm={() => setDone(t("Cancel the crossing", "Cancelar la travesía"))}
        />
      </View>
      <View style={{ gap: 10 }}>
        <Text size="small" tone="ink2">{t("Hold a crossing for its menu. Pressed, it opens as any row does.", "Mantén pulsada una travesía para ver su menú. Pulsada, se abre como cualquier fila.")}</Text>
        <RowGroup>
          {crossings.map(({ at, to }) => (
            <ContextMenu
              key={at}
              testID={`hold-${at}`}
              label={`${at}, ${to}`}
              menu={
                <>
                  <MenuLabel>{t("Tell the pier it's", "Decir al muelle que va")}</MenuLabel>
                  {kinds.map(({ id, name }) => <MenuItem key={id} checked={kindOf(at).id === id} onSelect={() => setState({ ...state, [at]: id })}>{name}</MenuItem>)}
                  <MenuSeparator />
                  <MenuItem icon={Eye} onSelect={() => setDone(to)}>{t("Follow it on the map", "Seguirla en el mapa")}</MenuItem>
                </>
              }
            >
              <Row icon={Anchor} title={to} description={at} value={<Badge tone={kindOf(at).tone}>{kindOf(at).name}</Badge>} chevron onPress={() => setDone(to)} />
            </ContextMenu>
          ))}
        </RowGroup>
      </View>
      <Example says={t("Several choices in a row leave it open. With no button of yours, it brings one with its own name.", "Varias elecciones seguidas lo dejan abierto. Si no le das un botón, trae uno con su nombre.")}>
        <Menu testID="columns" label={t("Columns", "Columnas")}>
          <MenuLabel>{t("Shown in the timetable", "Se ven en el horario")}</MenuLabel>
          {all.map(({ id, name }) => <MenuItem key={id} keepOpen checked={columns.includes(id)} onSelect={() => toggle(id)}>{name}</MenuItem>)}
        </Menu>
        <Text size="small" tone="ink3" tabular>{t(`${columns.length} of ${all.length}`, `${columns.length} de ${all.length}`)}</Text>
      </Example>
    </>
  );
}
