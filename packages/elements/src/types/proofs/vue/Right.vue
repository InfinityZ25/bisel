<script setup lang="ts">
import { ref, useTemplateRef } from "vue";
import type { TableColumn } from "@bisel/elements";
import "@bisel/elements/vue";

type Quote = { id: string; client: string };
defineProps<{ quotes: Quote[] }>();
const columns: TableColumn<Quote>[] = [{ id: "client", header: "Client" }];
const on = ref(false);
const open = ref(false);
const email = ref("");
const amount = ref(3);
const size = ref("small");
const chosen = ref<string[]>([]);
const dialog = useTemplateRef("dialog");
</script>

<template>
  <bisel-card id="quotes" title="Quotes" class="mt-4">
    <bisel-switch v-model="on" label="Only mine" end name="mine" required />
    <bisel-switch label="The same" :checked="on" @checked-change="on = $event.detail" />
    <bisel-input v-model="email" type="email" placeholder="Email" @input="email = $event.type" />
    <bisel-slider v-model="amount" aria-label="Amount" min="0" :max="10" />
    <bisel-segmented v-model="size" aria-label="Size" :options="[{ value: 'small', label: 'Small' }]" />
    <bisel-table v-model:selected="chosen" label="Quotes" :columns="columns" :rows="quotes" :row-id="(quote: Quote) => quote.id" max-height="24rem" @open="email = $event.detail.client" />
    <bisel-tag @remove="open = $event.cancelable">Urgent</bisel-tag>
    <bisel-menu label="Actions"><bisel-menu-item @select="open = $event.cancelable">Rename</bisel-menu-item></bisel-menu>
    <bisel-button variant="danger" :loading="open" @click="dialog?.show()">Delete</bisel-button>
    <bisel-dialog ref="dialog" v-model:open="open" title="Delete it?">
      <bisel-part slot="actions"><bisel-button>Delete it</bisel-button></bisel-part>
    </bisel-dialog>
  </bisel-card>
</template>
