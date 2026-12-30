<script>
  let s = $state({ extra: false, items: ["a", "b", "c"], count: 0, name: "Alder", foot: true });
  if (typeof window !== "undefined") window.state = s;
</script>
<main><bisel-card id="card" title="Quotes">{#if s.extra}<p id="extra">Extra</p>{/if}<ul>{#each s.items as item (item)}<li>{item}</li>{/each}</ul>{#each s.items as item (item)}<bisel-button class="each" onclick={() => s.count++}>{item}</bisel-button>{/each}<p id="last">{s.count}</p>{#if s.foot}<bisel-part slot="footer"><bisel-button id="foot" onclick={() => s.count++}>Foot</bisel-button></bisel-part>{/if}</bisel-card><bisel-field label="Name"><bisel-input id="name" value={s.name} oninput={(event) => (s.name = event.currentTarget.value)}></bisel-input></bisel-field></main>
