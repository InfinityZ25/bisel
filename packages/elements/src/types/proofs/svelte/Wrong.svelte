<script lang="ts"></script>
<bisel-button variant="loud"></bisel-button> <!-- wrong: there's no such look -->
<bisel-switch checked="maybe"></bisel-switch> <!-- wrong: not a yes or no -->
<bisel-switch onchecked-change={(event) => event.detail.toUpperCase()}></bisel-switch> <!-- wrong: a yes has no letters -->
<bisel-table label="Quotes" columns={[]}></bisel-table> <!-- wrong: no rows -->
<bisel-table label="Quotes" columns={[]} rows={[]} maxheight="24rem"></bisel-table> <!-- wrong: a slip -->
