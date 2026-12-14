<script lang="ts">
  import { addStroke, canExport, confirmMask, cropRect, emptyMask, render, toImage, undo, validCrop, type Mask, type Point, type Rect } from '$lib/imageMask';
  import { t } from '$lib/i18n';

  /** Reçoit uniquement l'image retraitée ; l'original reste en mémoire locale et est libéré après l'export. */
  let { onexport }: { onexport: (image: Blob) => void } = $props();

  const MAX_EDGE = 1600;
  type Step = 'pick' | 'crop' | 'mask';
  let step = $state<Step>('pick');
  let source: ImageBitmap | undefined;
  let base: HTMLCanvasElement | undefined;
  let view = $state<HTMLCanvasElement>();
  let crop = $state<Rect | null>(null);
  let start: Point | null = null;
  let mask = $state<Mask>(emptyMask());
  let size = $state(4);
  let live: Point[] | null = null;
  let error = $state('');

  async function pick(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      source?.close();
      source = await createImageBitmap(file, { imageOrientation: 'from-image' });
      crop = null;
      error = '';
      step = 'crop';
      await Promise.resolve();
      drawCrop();
    } catch {
      error = t('mask.error');
    }
  }

  const rel = (e: PointerEvent): Point => {
    const box = view!.getBoundingClientRect();
    return toImage({ x: e.clientX - box.left, y: e.clientY - box.top }, { w: box.width, h: box.height }, { w: view!.width, h: view!.height });
  };

  function drawCrop() {
    if (!view || !source) return;
    view.width = source.width;
    view.height = source.height;
    const ctx = view.getContext('2d')!;
    ctx.drawImage(source, 0, 0);
    if (!crop) return;
    ctx.fillStyle = 'rgb(0 0 0 / 0.45)';
    ctx.fillRect(0, 0, view.width, crop.y);
    ctx.fillRect(0, crop.y + crop.h, view.width, view.height - crop.y - crop.h);
    ctx.fillRect(0, crop.y, crop.x, crop.h);
    ctx.fillRect(crop.x + crop.w, crop.y, view.width - crop.x - crop.w, crop.h);
    ctx.strokeStyle = '#ff7a59';
    ctx.lineWidth = Math.max(4, view.width / 200);
    ctx.strokeRect(crop.x, crop.y, crop.w, crop.h);
  }

  function cropDown(e: PointerEvent) {
    start = rel(e);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function cropMove(e: PointerEvent) {
    if (!start || !view) return;
    crop = cropRect(start, rel(e), view.width, view.height);
    drawCrop();
  }
  const cropUp = () => (start = null);

  /** Fige la zone cadrée dans un canvas de travail réduit : le reste de l'original n'est plus utilisé. */
  function validateCrop() {
    if (!validCrop(crop) || !source) return;
    const k = Math.min(1, MAX_EDGE / Math.max(crop.w, crop.h));
    base = document.createElement('canvas');
    base.width = Math.round(crop.w * k);
    base.height = Math.round(crop.h * k);
    base.getContext('2d')!.drawImage(source, crop.x, crop.y, crop.w, crop.h, 0, 0, base.width, base.height);
    source.close();
    source = undefined;
    mask = emptyMask();
    step = 'mask';
    void Promise.resolve().then(paint);
  }

  function paint() {
    if (!view || !base) return;
    view.width = base.width;
    view.height = base.height;
    const shown: Mask = live ? { ...mask, strokes: [...mask.strokes, { points: live, size: brush() }] } : mask;
    render(view.getContext('2d') as never, base, { x: 0, y: 0, w: base.width, h: base.height }, shown);
  }
  const brush = () => (size / 100) * (base?.width ?? 1000);

  function maskDown(e: PointerEvent) {
    live = [rel(e)];
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    paint();
  }
  function maskMove(e: PointerEvent) {
    if (!live) return;
    live.push(rel(e));
    paint();
  }
  function maskUp() {
    if (!live) return;
    mask = addStroke(mask, { points: live, size: brush() });
    live = null;
    paint();
  }
  function doUndo() {
    mask = undo(mask);
    paint();
  }

  function exportImage() {
    if (!canExport(mask) || !view) return;
    paint();
    view.toBlob((blob) => {
      if (!blob) return;
      onexport(blob);
      reset();
    }, 'image/png');
  }

  function reset() {
    source?.close();
    source = undefined;
    base = undefined;
    crop = null;
    mask = emptyMask();
    step = 'pick';
  }
</script>

<div class="card">
  {#if step === 'pick'}
    <p class="small">{t('mask.privacy')}</p>
    <input type="file" accept="image/*" onchange={pick} aria-label={t('mask.pick')} />
    {#if error}<p role="alert">{error}</p>{/if}
  {:else if step === 'crop'}
    <p>1/2 · {t('mask.crop')}</p>
    <canvas bind:this={view} class="work" onpointerdown={cropDown} onpointermove={cropMove} onpointerup={cropUp} onpointercancel={cropUp}></canvas>
    <p class="row">
      <button class="primary" disabled={!validCrop(crop)} onclick={validateCrop}>{t('mask.crop.ok')}</button>
      <button onclick={reset}>{t('mask.cancel')}</button>
    </p>
  {:else}
    <p>2/2 · {t('mask.brush')}</p>
    <canvas bind:this={view} class="work" onpointerdown={maskDown} onpointermove={maskMove} onpointerup={maskUp} onpointercancel={maskUp}></canvas>
    <p class="row">
      <label>{t('mask.size')} <input type="range" min="1" max="15" bind:value={size} /></label>
      <button disabled={mask.strokes.length === 0} onclick={doUndo}>↶ {t('mask.undo')}</button>
    </p>
    <label class="row"><input type="checkbox" checked={mask.confirmed} onchange={(e) => (mask = confirmMask(mask, e.currentTarget.checked))} /> {t('mask.confirm')}</label>
    <p class="row">
      <button class="primary" disabled={!canExport(mask)} onclick={exportImage}>{t('mask.export')}</button>
      <button onclick={reset}>{t('mask.cancel')}</button>
    </p>
  {/if}
</div>

<style>
  .work { max-width: 100%; height: auto; touch-action: none; border: 3px solid var(--line, #ccc); border-radius: 0.5rem; cursor: crosshair; }
</style>
