<script setup lang="ts">
import { ref } from "vue";
import "@bisel/elements/vue";

const name = ref("Alder");
</script>

<template>
  <bisel-button variant="loud" /> <!-- wrong: there's no such look -->
  <bisel-switch :checked="name" /> <!-- wrong: not a yes or no -->
  <bisel-switch v-model="name" /> <!-- wrong: a name isn't a yes or no -->
  <bisel-button v-model="name" /> <!-- wrong: a button has no value of its own -->
  <bisel-switch @checked-change="name = $event.detail" /> <!-- wrong: a yes isn't a name -->
  <bisel-table label="Quotes" :columns="[]" /> <!-- wrong: no rows -->
  <bisel-dialog v-model:title="name" /> <!-- wrong: nobody changes a title but the page -->
  <bisel-swich /> <!-- wrong: a slip -->
</template>
