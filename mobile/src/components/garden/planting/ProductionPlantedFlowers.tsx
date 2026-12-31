import { CanonicalFlowerArt } from './CanonicalFlowerArt';
import { GardenMoodEffectsLayer } from '../flower-mood-effects/GardenMoodEffects';
import {runtimeAudit} from '../performance/runtimeAudit';
import { BlurMask, Circle, Group, Image, Oval, useImage, type SkImage } from '@shopify/react-native-skia';
import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useDerivedValue } from 'react-native-reanimated';
import { Snowy } from '../weather/SnowLayer';
import { gardenWeatherSeconds, gardenWind, useWindBendsFlowers, windGust } from '../weather/gardenWeather';
import { usePlanting } from './PlantingContext';
import { flowerInDepthPass, type FlowerDepthPass } from '../flowerOcclusion';
import GardenStaticPicture from '../GardenStaticPicture';
import { clusterDrawing, clusterFootprintRadius, hasClusterArt } from './flowerClusters';
import { FeelingLayer, FeelingsBehindFlowers, feelingSeed, useFeelings, type PlantedFeelings } from './FlowerFeelings';
import { feelingKind, flowerFeelings } from './feelingMotion';
import { awaitsPlanting, type FlowerPlacementRecord } from './plantingPersistence';

const ClusterLoader = memo(function ClusterLoader({ source, onLoad }: { source: number; onLoad: (source: number, image: SkImage) => void }) {
  const image = useImage(source);
  useEffect(() => { if (image) onLoad(source, image); }, [image, source, onLoad]);
  return null;
});

/** How far the wind bends what grows here now. */
function windBend(x: number, y: number, t: number) {
  'worklet';
  const wind = gardenWind.value, gust = windGust(x, y, t);
  const flutter = Math.sin(t * (2.1 + wind * 2.4) + x * 0.031 + y * 0.017);
  return wind * (0.05 + 0.2 * gust) + wind * (0.03 + 0.06 * gust) * flutter;
}

/**
 * A cluster bending in the wind from its root: the stems shear downwind (the base stays planted)
 * and spring back, and each gust band that crosses the Garden bends the beds it passes in turn.
 */
function Bending({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  const transform = useDerivedValue(() => {
    const bend = windBend(x, y, gardenWeatherSeconds.value);
    // Points above the root have negative y, so a negative skew carries the tops downwind (+x).
    return [{ skewX: -bend }, { scaleY: 1 - Math.abs(bend) * 0.12 }];
  });
  return <Group origin={{ x, y }} transform={transform}>{children}</Group>;
}

/** One painted cluster per planted flower, standing on its planting point, back to front. */
function ClusterBed({ flowers, cacheStatic = false }: { flowers: readonly FlowerPlacementRecord[]; cacheStatic?: boolean }) {
  const [images, setImages] = useState<Record<string, SkImage>>({});
  const onLoad = useCallback((source: number, image: SkImage) => setImages(previous =>
    previous[source] === image ? previous : { ...previous, [source]: image }), []);
  const drawn = useMemo(() => [...flowers].sort((a, b) => a.worldY - b.worldY || a.id.localeCompare(b.id))
    .map(flower => ({ flower, cluster: clusterDrawing(flower) })), [flowers]);
  const sources = useMemo(() => [...new Set(drawn.flatMap(({ cluster }) => cluster ? [cluster.source] : []))], [drawn]);
  const complete = sources.every(source => images[source]);
  const bending = useWindBendsFlowers();
  const drawing = useMemo(() => <Group>
    {drawn.map(({ flower, cluster }) => {
      if (!cluster) return flower.sourceType || flower.sourceEventId ? <CanonicalFlowerArt key={flower.id} flower={flower} />
        : __DEV__ ? <Circle key={flower.id} cx={flower.worldX} cy={flower.worldY} r={4} color="#a6643c" style="stroke" strokeWidth={1.5}/> : null;
      const image = images[cluster.source];
      const art = <Image image={image} x={cluster.x} y={cluster.y} width={cluster.width} height={cluster.height} fit="fill" />;
      return image ? <Group key={flower.id}>
        <Oval x={flower.worldX - cluster.width * .4} y={flower.worldY - cluster.width * .07} width={cluster.width * .8}
          height={cluster.width * .16} color="#2f3f22" opacity={.2}><BlurMask blur={2.5} style="normal"/></Oval>
        {bending ? <Bending x={flower.worldX} y={flower.worldY}>{art}</Bending> : art}
      </Group> : null;
    })}
  </Group>, [drawn, images, bending]);
  return <Group>
    {sources.map(source => <ClusterLoader key={source} source={source} onLoad={onLoad} />)}
    <Snowy>{cacheStatic && complete && !bending ? <GardenStaticPicture images={Object.values(images)}>{drawing}</GardenStaticPicture> : drawing}</Snowy>
  </Group>;
}

/** The owner's flowers with the feelings AI read in their Events. A visiting friend gets none (services/garden.ts). */
function feelingFlowers(flowers: readonly FlowerPlacementRecord[]): PlantedFeelings[] {
  return flowers.flatMap(flower => {
    const feelings = flowerFeelings(flower.secondaryEmotions), cluster = feelings.length ? clusterDrawing(flower) : null;
    return cluster ? [{ seed: feelingSeed(flower.id), x: flower.worldX, y: flower.worldY, width: cluster.width, height: cluster.height,
      tall: (flower.worldY - cluster.y) / cluster.width, source: cluster.source, kinds: feelings.map(feelingKind) }] : [];
  });
}

/**
 * The feelings while night or weather recolours the scene: drawn after that, like the lanterns, or their light would be
 * dimmed with everything else.
 */
export function GradedFlowerFeelings() {
  const { placements, activeMode, targetFlower, gardenOwnerUserId, currentUserId } = usePlanting();
  const own = !gardenOwnerUserId || gardenOwnerUserId === currentUserId;
  const plantingId = activeMode === 'planting' ? targetFlower?.flowerId : undefined;
  const flowers = useMemo(() => own ? feelingFlowers(placements.filter(p => p.flowerId !== plantingId && !awaitsPlanting(p))) : [], [own, placements, plantingId]);
  const feelings = useFeelings('graded', flowers, 'graded'), bending = useWindBendsFlowers();
  return feelings && <>
    <FeelingsBehindFlowers feelings={feelings} flowers={flowers} bend={bending ? windBend : null} />
    <FeelingLayer feelings={feelings} side="front" />
  </>;
}

export function ProductionPlantedFlowers({depthPass='all'}:{depthPass?:FlowerDepthPass}) {
  runtimeAudit.render('ProductionPlantedFlowers');
  const {placements,activeMode,targetFlower,previewCoords,validationResult,showDevFootprints,showDevHitboxes,
    accountTimeZone,gardenOwnerUserId,currentUserId}=usePlanting();
  // While a flower is being planted, it shows only as the ghost where the owner tapped; an Event
  // flower nobody has planted yet is not drawn at all.
  const plantingId=activeMode==='planting'?targetFlower?.flowerId:undefined;
  const planted=useMemo(()=>placements.filter(p=>flowerInDepthPass(p.month,depthPass)&&p.flowerId!==plantingId&&!awaitsPlanting(p)),
    [placements,depthPass,plantingId]);
  // The unconfirmed ghost is drawn on its own and never joins the planted bed.
  const pending=useMemo(()=>activeMode==='planting'&&targetFlower&&previewCoords&&flowerInDepthPass(targetFlower.month,depthPass)
    ?[{...targetFlower,...previewCoords}]:[],[activeMode,targetFlower,previewCoords,depthPass]);
  // Gold for a good spot; a soft rose (never an alarm red) where it can't grow.
  const color=validationResult?.isValid?'#C9A96E':'#D9A0B0';
  // The partner's mood effects, today only and on the owner's own Garden (account timezone).
  const own=!gardenOwnerUserId||gardenOwnerUserId===currentUserId;
  // A flower whose feelings are drawn needs no second effect.
  const moodFlowers=useMemo(()=>own?planted.filter(p=>(p.sourceType||p.sourceEventId)&&hasClusterArt(p.speciesCode,p.flowerName)&&!flowerFeelings(p.secondaryEmotions).length):[],
    [own,planted]);
  const felt=useMemo(()=>own?feelingFlowers(planted):[],[own,planted]);
  const feelings=useFeelings(depthPass,felt,'plain');
  return <Group>
    <GardenMoodEffectsLayer flowers={moodFlowers} timeZone={accountTimeZone} part="behind"/>
    <FeelingLayer feelings={feelings} side="behind"/>
    <ClusterBed flowers={planted} cacheStatic/>
    {pending.length>0&&<Group opacity={validationResult?.isValid ? .6 : .32}><ClusterBed flowers={pending}/></Group>}
    <GardenMoodEffectsLayer flowers={moodFlowers} timeZone={accountTimeZone} part="front"/>
    <FeelingLayer feelings={feelings} side="front"/>
    {pending.map(p=><Group key="preview-ring">
      <Circle cx={p.worldX} cy={p.worldY} r={clusterFootprintRadius(p.month)+4} color={color} opacity={.18}/>
      <Circle cx={p.worldX} cy={p.worldY} r={clusterFootprintRadius(p.month)} color={color} opacity={.85} style="stroke" strokeWidth={2}/>
    </Group>)}
    {__DEV__&&(showDevFootprints||showDevHitboxes)&&planted.map(p=><Circle key={p.id}
      cx={p.worldX} cy={p.worldY} r={clusterFootprintRadius(p.month)} color="#38bdf8" style="stroke" strokeWidth={1}/>)}
  </Group>;
}
