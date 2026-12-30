<script setup lang="ts">
/* A page to be used: scripts/types/page.mjs does to it what a person does, and Angular's has to come to the same. */
import { reactive } from "vue";
import type { TableColumn } from "@bisel/elements";
import "@bisel/elements/vue";

type Thing = { id: string; name: string };
const columns: TableColumn<Thing>[] = [{ id: "name" }];
const rows: Thing[] = [{ id: "1", name: "Alder table" }, { id: "2", name: "Birch shelf" }];
const sizes = [{ value: "s", label: "Small" }, { value: "m", label: "Medium" }];
const idOf = (row: Thing) => row.id;

const start = { on: false, name: "Alder", amount: 3, chosen: [] as string[], open: false, news: true, who: "Birch", size: "m", day: "2026-05-04" as string | null, agreed: false };
const state = reactive(start);
const read = () => ({ ...state });
const write = (some: Partial<typeof start>) => Object.assign(state, some);
defineExpose({ read, write });
</script>

<template>
  <bisel-switch id="on" v-model="state.on" label="Only mine" />
  <bisel-input id="name" v-model.trim="state.name" aria-label="Name" :maxlength="20" />
  <bisel-slider id="amount" v-model="state.amount" aria-label="Amount" min="0" :max="10" />
  <bisel-table id="table" v-model:selected="state.chosen" label="Things" :columns="columns" :rows="rows" :rowId="idOf" maxHeight="20rem" />
  <bisel-dialog id="dialog" v-model:open="state.open" title="Rename"><p>Hello</p></bisel-dialog>
  <bisel-button id="button" :loading="state.open" @click="state.open = true">Open</bisel-button>
  <bisel-switch id="news" v-model="state.news" label="News" />
  <bisel-input id="who" v-model="state.who" aria-label="Who" />
  <bisel-segmented id="size" v-model="state.size" aria-label="Size" :options="sizes" />
  <bisel-date-input id="day" v-model="state.day" aria-label="Day" />
  <bisel-checkbox id="agreed" v-model="state.agreed" label="Agreed" />
</template>
