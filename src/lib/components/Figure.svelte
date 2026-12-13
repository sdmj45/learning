<script lang="ts">
  import type { Figure } from '../../modules/math-geometry/templates';
  let { figure }: { figure: Figure } = $props();

  // Triangle aux longueurs exactes, à partir de sa base c.
  function triangle(a: number, b: number, c: number) {
    const x = (b * b + c * c - a * a) / (2 * c);
    const y = Math.sqrt(Math.max(b * b - x * x, 0));
    const k = 240 / Math.max(c, x, c - x, y);
    const left = 40 - Math.min(0, x) * k;
    const base = 30 + y * k;
    const A = [left, base];
    const B = [left + c * k, base];
    const C = [left + x * k, 30];
    return { A, B, C, width: Math.max(B[0], C[0]) + 60, height: base + 40 };
  }
  const mid = (p: number[], q: number[]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
</script>

{#if figure.kind === 'grid'}
  <svg viewBox="-2 -2 {figure.w * 40 + 4} {figure.h * 40 + 4}" width={figure.w * 40} style="max-width:100%">
    {#each { length: figure.h } as _, y (y)}
      {#each { length: figure.w } as _, x (x)}
        <rect x={x * 40} y={y * 40} width="40" height="40" fill="#cfe4dc" stroke="#2f6f5e" stroke-width="2" />
      {/each}
    {/each}
  </svg>
{:else if figure.kind === 'triangle'}
  {@const g = triangle(figure.a, figure.b, figure.c)}
  <svg viewBox="0 0 {g.width} {g.height}" width={g.width} style="max-width:100%">
    <polygon points="{g.A} {g.B} {g.C}" fill="#cfe4dc" stroke="#2f6f5e" stroke-width="4" />
    {#each [[mid(g.B, g.C), figure.a, 24, 0], [mid(g.A, g.C), figure.b, -28, 0], [mid(g.A, g.B), figure.c, 0, 24]] as const as [p, v, dx, dy] (dx + ',' + dy)}
      <text x={p[0] + dx} y={p[1] + dy} text-anchor="middle" font-size="18">{v} cm</text>
    {/each}
  </svg>
{:else}
  {@const k = 260 / Math.max(figure.w, figure.h * 1.4)}
  {@const W = figure.w * k}
  {@const H = figure.h * k}
  {@const cw = (figure.cutW ?? 0) * k}
  {@const ch = (figure.cutH ?? 0) * k}
  <svg viewBox="-80 -10 {W + 100} {H + 55}" width={W + 100} style="max-width:100%">
    <polygon points="0,0 {W - cw},0 {W - cw},{ch} {W},{ch} {W},{H} 0,{H}" fill="#cfe4dc" stroke="#2f6f5e" stroke-width="4" />
    <text x={W / 2} y={H + 28} text-anchor="middle">{figure.labelW}</text>
    <text x="-12" y={H / 2} text-anchor="end">{figure.labelH}</text>
    {#if figure.cutW}
      <text x={W - cw / 2} y={ch + 22} text-anchor="middle" font-size="15">{figure.cutW} cm</text>
      <text x={W - cw - 6} y={ch / 2 + 5} text-anchor="end" font-size="15">{figure.cutH} cm</text>
    {/if}
  </svg>
{/if}
