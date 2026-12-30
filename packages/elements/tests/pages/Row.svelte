<script>
  let { name } = $props();
  let count = $state(0);
</script>

<li class="row" data-row={name}><input class="typed"><bisel-button size="sm" onclick={() => count++}>{name} {count}</bisel-button></li>
