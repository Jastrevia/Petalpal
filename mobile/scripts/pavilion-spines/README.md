# The titled book spines of the reflection pavilion

`assets/reflection/spines/<book>-<zh|en>.webp` are the leather spines with their gold titles, 4x the size of the slots in
`pavilionMotion.ts`. The app used to paint them each time the pavilion opened, which stopped the page for over a second.

To change a title or a slot: put the code below back into `PavilionBook.tsx` (it needs `BLANK`
`pavilion-leather-v4.webp`, `APPROVED_TITLE_GLYPHS` `pavilion-approved-title-glyphs.png` and `SPINE_FONT_ZH`
`PavilionLabels-Serif.ttf`), open the pavilion in each language, save the four `uri` pictures, and convert each with
`cwebp -q 93 -m 6 -sharp_yuv -alpha_q 100`.

```tsx
/** One physical foil treatment for approved English shapes and live Song glyphs. */
function spineFoil(canvas: SkCanvas, mask: SkImage, width: number, height: number, id: PavilionBookId) {
  const ivory = id === 'collection';
  const paint = Skia.Paint(); paint.setAntiAlias(true);
  const gradient = Skia.Shader.MakeLinearGradient(
    { x: 0, y: 52 }, { x: 0, y: 103 },
    (ivory ? ['#74411F', '#B38443', '#8C592C', '#72431E', '#A57436']
      : ['#B98B47', '#F6D9A0', '#E4BE70', '#C89D52', '#EACB87']).map(c => Skia.Color(c)),
    [0, .24, .48, .74, 1], TileMode.Clamp
  );
  const rect = Skia.XYWHRect(0, 0, width, height);
  const source = Skia.XYWHRect(0, 0, mask.width(), mask.height());
  // SrcIn colors only the alpha stencil. No leather-colored rectangle, glow,
  // outline reinforcement or language-specific material can enter this layer.
  const layer = (dx: number, dy: number, color: string | null, alpha: number) => {
    canvas.saveLayer();
    paint.setBlendMode(BlendMode.SrcOver); paint.setShader(null); paint.setAlphaf(1);
    canvas.drawImageRectOptions(mask, source, Skia.XYWHRect(dx, dy, width, height), FilterMode.Linear, MipmapMode.Linear, paint);
    paint.setBlendMode(BlendMode.SrcIn);
    paint.setColor(Skia.Color(color ?? '#FFFFFF')); paint.setAlphaf(alpha);
    if (!color) paint.setShader(gradient);
    canvas.drawRect(rect, paint);
    canvas.restore();
  };
  layer(.28, .38, ivory ? '#4C2814' : '#463019', .64);
  layer(-.18, -.22, ivory ? '#D8B779' : '#FFE8B8', .42);
  layer(0, 0, null, .97);
  paint.dispose(); gradient.dispose();
}

/** Shelf textures rendered at 4x offscreen density for crisp high-DPI display. */
export function usePavilionSpines(locale: AppLocale) {
  const blank = useImage(BLANK), approvedGlyphs = useImage(APPROVED_TITLE_GLYPHS);
  const fontAsset = locale === 'zh-Hans' ? SPINE_FONT_ZH : PAVILION_LABEL_FONT;
  const font = useFont(fontAsset, 16);
  const spines = useMemo(() => {
    if (!blank || !approvedGlyphs || !font) return null;
    const result = {} as Record<PavilionBookId, TitledSpine>;
    for (const id of Object.keys(PAVILION_SLOTS) as PavilionBookId[]) {
      const r = PAVILION_SLOTS[id], density = 4;
      const surface = bakeSurface(r.width * density, r.height * density);
      if (!surface) return null;
      const canvas = surface.getCanvas(), paint = Skia.Paint();
      canvas.scale(density, density);

      // Both locales use the same continuous, unlettered leather material.
      canvas.clear(Skia.Color('transparent'));
      canvas.drawImageRectOptions(blank, Skia.XYWHRect(r.x, r.y, r.width, r.height), Skia.XYWHRect(0, 0, r.width, r.height), FilterMode.Linear, MipmapMode.Linear, paint);

      // The foil layer has genuine zero alpha outside the glyphs. It is baked
      // into the same spine texture used at rest and by the moving book mesh.
      const lettering = bakeSurface(r.width * density, r.height * density);
      if (!lettering) { paint.dispose(); surface.dispose(); return null; }
      const glyphs = lettering.getCanvas();
      glyphs.clear(Skia.Color('transparent'));
      glyphs.scale(density, density);
      if (locale === 'en') {
        // Recover the approved proportions and exact two-line Flower Language
        // layout instead of substituting another Latin font or shrinking it.
        glyphs.drawImageRectOptions(approvedGlyphs, Skia.XYWHRect(r.x, r.y, r.width, r.height), Skia.XYWHRect(0, 0, r.width, r.height), FilterMode.Linear, MipmapMode.Linear, paint);
      } else {
        const text = pavilionTitleLines(id, locale)[0];
        font.setSize(23.5);
        font.setSize(Math.min(23.5, 23.5 * r.width * .86 / Math.max(1, textWidth(font, text))));
        const x = (r.width - textWidth(font, text)) / 2;
        // Noto Serif SC title outlines are centered 0.38 em above baseline.
        // Use outline metrics rather than measureText (unsupported on web).
        const baseline = 78 + font.getSize() * .38;
        paint.setColor(Skia.Color('#FFFFFF'));
        glyphs.drawText(text, x, baseline, paint, font);
      }
      const glyphImage = rasterSnapshot(lettering);
      spineFoil(canvas, glyphImage, r.width, r.height, id);
      glyphImage.dispose();

      const image = rasterSnapshot(surface);
      paint.dispose();
      result[id] = { image, uri: `data:image/png;base64,${image.encodeToBase64(ImageFormat.PNG)}` };
    }
    return result;
  }, [blank, approvedGlyphs, font, locale]);
  useEffect(() => () => { if (spines) Object.values(spines).forEach(spine => spine.image.dispose()); }, [spines]);
  return spines;
}
```
