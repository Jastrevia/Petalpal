import Animated, {
  runOnJS,
  useAnimatedStyle,
  cancelAnimation,
  Easing,
  useAnimatedReaction,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GardenCameraApi } from '../onboarding/gardenCamera';
import { dispatchOnboarding } from '../onboarding/onboardingSignals';
import { onboardingActive } from '../onboarding/onboardingStore';
import { onboardingTarget } from '../onboarding/onboardingTargets';
import MonthlySignLayer from './month-signs/MonthlySignLayer';
import MonthlySignControls from './month-signs/MonthlySignControls';
import { GardenImageScope } from './gardenImageScope';
import { useMonthlySigns } from './month-signs/useMonthlySigns';
import FireflyLayer from './fireflies/FireflyLayer';
import RainLayer from './weather/RainLayer';
import { readWeatherPreview } from './weather/weatherPreview';
import { composeColorMatrix } from './weather/rainGrade';
import { flashMatrix, lookFor, nightSnowMatrix, needsGrade, useWeatherClock, useWeatherLook, weatherMatrix, FLOWER_WIND, LOOKS } from './weather/gardenWeather';
import { CloudShadowLayer, MistLayer } from './weather/SkyLayers';
import { SnowFlakesLayer, SnowGroundCover, SnowProvider, Snowy } from './weather/SnowLayer';
import { LeavesLayer } from './weather/LeavesLayer';
import { useLightning } from './weather/lightning';
import WeatherPreviewControls from './weather/WeatherPreviewControls';
import FireflyPreviewControls from './fireflies/FireflyPreviewControls';
import { DEFAULT_FIREFLIES } from './fireflies/fireflyMotion';
import ExistingWindowLights from './lanterns/ExistingWindowLights';
import { useNightLighting } from './lanterns/nightLighting';
import { router, useFocusEffect, useLocalSearchParams, usePathname } from 'expo-router';
import LanternLayer from './lanterns/LanternLayer';
import LanternPlacementEditor from './lanterns/LanternPlacementEditor';
import { useLanternPlacements } from './lanterns/useLanternPlacements';
import { hitsMailbox } from './fairy/mailboxDestination';
import { hitsTreehouse } from './fairy/treehouseDestination';
import {hitsTeaArea} from './fairy/teaDestination';
import { hitsMoonBed } from './fairy/moonDestination';
import { hitsSwing } from './fairy/swingDestination';
import { AMBIENT_LINES, AMBIENT_TIMING, ambientDelay, pickTapLine, RECENT_TAP_LINES, tapActivity, zhHans } from './fairy/tapLines';
import type { FairyState } from './fairy/FairyNavigation';
import { constrainGardenCamera, zoomGardenAt, GARDEN_WORLD_BOUNDS } from './rendering/gardenWorldBounds';
import GardenFairy, { type FairyHandle } from './fairy/GardenFairy';
import { useFairySchedule } from './fairy/useFairySchedule';
import { noteFairyInteraction } from '../../services/fairyCloseness';
import { GardenCalendar } from './GardenCalendar';
import { DailyCheckInIntro } from './DailyCheckInIntro';
import type { FlowerSession } from './planting/flowerDetailApi';
import { Circle, ColorMatrix, Paint, Group, Image, Path, Rect, useCanvasRef, useImage, type Transforms3d } from '@shopify/react-native-skia';
import { forwardRef, useImperativeHandle, type Ref, useCallback, useEffect, useMemo, useRef, useState, type SetStateAction } from 'react';
import { isGardenGroundBlocked, isOnMonthLawn, monthLawnBounds } from './fairy/gardenGround';
import { WALK_NETWORK } from './fairy/walkNetwork';
import {GardenProfile,GardenRuntimePanel} from './performance/GardenRuntimePanel';
import {DEFAULT_ISOLATION,type GardenIsolation,runtimeAudit} from './performance/runtimeAudit';
import { productionQARecords } from './planting/productionGrowthQAData';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { GardenLoadingOverlay, WhenGardenShown } from './loading/GardenLoadingOverlay';
import { createGardenLoadStore } from './loading/gardenReadiness';
import Canvas from './GardenCanvas';
import PlantingRegionOverlay from './planting/PlantingRegionOverlay';
import PlantingRegionCalibrationEditor, {
  type CalDisplayMode,
  type CalDragMode,
} from './planting/PlantingRegionCalibrationEditor';
import ManualMaskPaintEditor, {
  type PaintInteractionMode,
} from './planting/ManualMaskPaintEditor';
import {
  type MonthRegionCalibration,
  PLANTING_REGION_CALIBRATION,
  getCalibratedCentroid,
  getParentLand,
  loadCalibrationFromStorage,
  resetCalibrationStorage,
  saveCalibrationToStorage,
  worldToLandLocal,
} from './planting/plantingRegionCalibration';
import {
  type MaskStroke,
  type MaskTool,
  type MaskEditHistory,
  type MaskEditState,
  commitMaskEdit,
  createMaskEditHistory,
  createMaskStroke,
  isPointInRefinedMaskLandLocal,
  landLocalToRefinementLocal,
  loadMonthMaskRefinement,
  redoMaskEdit,
  resetMaskEditToLockedBase,
  saveMonthMaskRefinement,
  undoMaskEdit,
} from './planting/plantingMaskRefinement';
import { FeelingsStage } from './planting/FlowerFeelings';
import { GradedFlowerFeelings } from './planting/ProductionPlantedFlowers';
import PlantedFlowerLayer from './planting/PlantedFlowerLayer';
import { USE_MONTHLY_GARDEN_GROWTH_V1_1 } from './planting/productionGrowth';
import { hasClusterArt, hitCluster } from './planting/flowerClusters';
import PlantingPlacementControls from './planting/PlantingPlacementControls';
import FlowerDetailModal from './planting/FlowerDetailModal';
import {
  PlantingProvider,
  usePlanting,
} from './planting/PlantingContext';
import { getFlowerPlacementDefinition } from './planting/flowerFootprintConfig';
import { MONTH_CENTROIDS, MONTH_REGION_METAS } from './planting/plantingRegionData';
import { getApprovedMonthCentroid } from './planting/approvedPlantingMasks';
import { FlowerPlacementRecord, awaitsPlanting } from './planting/plantingPersistence';
import GardenReferenceLayer from './GardenReferenceLayer';
import NativeLandCalibrationEditor from './NativeLandCalibrationEditor';
import SwingCalibrationEditor, { type SwingMapPlacement } from './SwingCalibrationEditor';
import MoonBedMapCalibrationEditor, { type MoonBedMapPlacement } from './MoonBedMapCalibrationEditor';
import StaticLandmarkCalibrationEditor from './StaticLandmarkCalibrationEditor';
import DogHousePlacer, { placingDogHouse, savedDogHousePlacement } from './DogHousePlacer';
import TeaSetMapCalibrationEditor, { type TeaSetMapPlacement } from './TeaSetMapCalibrationEditor';
import WaterfallMapCalibrationEditor from './WaterfallMapCalibrationEditor';
import { INITIAL_WATERFALL_PLACEMENT } from './waterfallMapPlacement';
import WaterfallImpactOverlay from './WaterfallImpactOverlay';
import WaterfallImpactCalibrationEditor from './WaterfallImpactCalibrationEditor';
import {
  INITIAL_WATERFALL_IMPACT_PLACEMENT,
  type WaterfallImpactPlacement,
} from './waterfallImpactPlacement';
import TreehouseCalibrationEditor, { type TreehousePlacement } from './TreehouseCalibrationEditor';
import LandLayer, { GardenLandResources } from './LandLayer';
import GardenStaticRun from './GardenStaticRun';
import { noteGardenMotion } from './gardenNativeFrames';
import Letterwing from './Letterwing';
import MemoryOtter from './spirits/MemoryOtter';
import Bluebird from './spirits/Bluebird';
import Butterfly from './critters/Butterfly';
import HolidayGlow from './critters/HolidayGlow';
import DogHouseBubble, { dogBubbleBox } from './critters/DogHouseBubble';
import GardenCritters, { type GardenPetsHandle, type PetHit } from './critters/GardenCritters';
import { SilktailNote } from './SilktailNote';
import { DogsAsleepCard } from './DogsAsleepCard';
import { dogHouse, dogsBedtime } from './dogHouseState';
import { DOG_HOUSE_HEIGHT, DOG_HOUSE_WIDTH } from './StaticLandmarkEntities';
import type { FoxReason } from './critters/silktailDays';
import { useSilktailReason } from '../../services/silktail';
import { useAuth } from '@/services/auth';
import { useGardenLamb } from '@/services/gardenLamb';
import { dogsShelterIn, useLiveWeather } from '../../services/gardenWeather';
import PetRingMenu from './critters/PetRingMenu';
import { petCloseUp, stepAside, type PetNearness, type PetSpot } from './critters/petRing';
import { useGardenPausedByOverlay } from './gardenOverlayPause';
import { useUnreadMail } from '../mailbox/mailboxReadState';
import GardenConnectionLayer from './GardenConnectionLayer';
import GardenLand09InterfaceLayer from './GardenLand09InterfaceLayer';
import GardenInfrastructureLayer from './GardenInfrastructureLayer';
import GardenRoadApproachLayer from './GardenRoadApproachLayer';
import GardenEnvironmentLayer from './GardenEnvironmentLayer';
import GardenOuterBasin from './GardenOuterBasin';
import GardenBridge, { BridgeDebugOverlay } from './GardenBridge';
import BridgeTestEditor from './BridgeTestEditor';
import { INITIAL_BRIDGE_TEST } from './bridgeTestPlacement';
import LandmarkLayer from './LandmarkLayer';
import WaterfallV2Entity from './WaterfallV2Entity';
import { type WaterfallVersion } from './waterfallV2Placement';
import SurfaceRippleLayer from './water/SurfaceRippleLayer';
import FloatingPetalLayer from './water/FloatingPetalLayer';
import GardenWaterField from './water/GardenWaterField';
import WaterfallImpactUnderlay from './water/WaterfallImpactUnderlay';
import FishLayer, { type FishDensity, type FishMotionPreset } from './water/FishLayer';
import LotusLayer, { type LotusRenderMode, type LotusOccluder, type LotusOccluderListener } from './water/LotusLayer';
import { useWaterTopFlow, type TopWaterMotionMode } from './water/WaterTopAssembly';
import WaterTopCalibrationEditor, { type TopWaterDisplayPreset } from './WaterTopCalibrationEditor';
import { INITIAL_WATER_TOP_PLACEMENT, type WaterTopPlacement } from './waterTopPlacement';

import { WATER_ASSETS } from './water/waterAssets';
import { GARDEN_LANDS, GARDEN_WATER_COLOR, GARDEN_WORLD_HEIGHT, GARDEN_WORLD_WIDTH } from './gardenMapLayout';
import {
  SWING_MAP_ROTATION, SWING_MAP_SCALE, SWING_MAP_X, SWING_MAP_Y,
} from './swingMapPlacement';
import { TREEHOUSE_MAP_SCALE, TREEHOUSE_MAP_X, TREEHOUSE_MAP_Y } from './treehouseMapPlacement';
import {
  MOON_BED_MAP_ROTATION, MOON_BED_MAP_SCALE, MOON_BED_MAP_X, MOON_BED_MAP_Y,
} from './moonBedMapPlacement';
import { STATIC_LANDMARK_MAP_PLACEMENTS, type StaticLandmarkMapPlacement } from './staticLandmarkMapPlacements';
import { onGardenTeaOver, openGardenPanel } from './gardenPanelBus';
import { afterTeaHold, TEA_HOLD_MS } from './fairy/fairySchedule';
import { TEA_SET_MAP_ROTATION, TEA_SET_MAP_SCALE, TEA_SET_MAP_X, TEA_SET_MAP_Y } from './teaSetMapPlacement';
import { type WorldTimeOverride, useWorldTime } from './world-time';
import { gardenZoomBottom } from './zoomPlacement';

function cyclicWeight(phase: number, index: number, count: number): number {
  'worklet';
  let distance = Math.abs(phase - index);
  if (distance > count / 2) distance = count - distance;
  if (distance >= 1) return 0;
  const cosine = Math.cos((distance * Math.PI) / 2);
  return cosine * cosine;
}

function WakeOverlay({ active }: { active: boolean }) {
  const wakeA = useImage(WATER_ASSETS.wake[0]);
  const wakeB = useImage(WATER_ASSETS.wake[1]);
  const wakeC = useImage(WATER_ASSETS.wake[2]);
  const wakeD = useImage(WATER_ASSETS.wake[3]);
  const wakeImages = [wakeA, wakeB, wakeC, wakeD] as const;
  const phase = useSharedValue(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    cancelAnimation(phase);
    if (active && !reducedMotion) {
      phase.value = withRepeat(
        withTiming(4, { duration: 5200, easing: Easing.linear }),
        -1,
        false,
      );
    }
    return () => cancelAnimation(phase);
  }, [active, reducedMotion, phase]);

  const op0 = useDerivedValue(() => cyclicWeight(phase.value, 0, 4) * 0.9);
  const op1 = useDerivedValue(() => cyclicWeight(phase.value, 1, 4) * 0.9);
  const op2 = useDerivedValue(() => cyclicWeight(phase.value, 2, 4) * 0.9);
  const op3 = useDerivedValue(() => cyclicWeight(phase.value, 3, 4) * 0.9);
  const ops = [op0, op1, op2, op3] as const;

  return (
    <Group>
      {wakeImages.map((img, i) =>
        img ? (
          <Image
            key={i}
            image={img}
            x={0}
            y={0}
            width={GARDEN_WORLD_WIDTH}
            height={GARDEN_WORLD_HEIGHT}
            opacity={ops[i]}
            fit="fill"
          />
        ) : null,
      )}
    </Group>
  );
}

const CHECKED_IN_TREEHOUSE: TreehousePlacement = {
  x: TREEHOUSE_MAP_X, y: TREEHOUSE_MAP_Y, scale: TREEHOUSE_MAP_SCALE,
};
const CHECKED_IN_SWING: SwingMapPlacement = {
  x: SWING_MAP_X, y: SWING_MAP_Y, scale: SWING_MAP_SCALE, rotation: SWING_MAP_ROTATION,
};
const CHECKED_IN_MOON_BED: MoonBedMapPlacement = {
  x: MOON_BED_MAP_X, y: MOON_BED_MAP_Y,
  scale: MOON_BED_MAP_SCALE, rotation: MOON_BED_MAP_ROTATION,
};
const CHECKED_IN_GARDEN_ARCH = STATIC_LANDMARK_MAP_PLACEMENTS.gardenArch;
const CHECKED_IN_PAVILION = STATIC_LANDMARK_MAP_PLACEMENTS.pavilion;
const CHECKED_IN_TEA_SET: TeaSetMapPlacement = {
  x: TEA_SET_MAP_X, y: TEA_SET_MAP_Y, scale: TEA_SET_MAP_SCALE, rotation: TEA_SET_MAP_ROTATION,
};



export type MailboxInteractionPhase =
  | 'idle'
  | 'walking'
  | 'retrieving'
  | 'transitioning';

export type GardenSceneHandle = {
  focusFairy: () => void;
  returnFromTreehouse: () => boolean;
  returnFromMailbox: () => boolean;
  visitMailbox: () => boolean;
  isMailboxBusy: () => boolean;
};

export type GardenSceneProps = {
  children?: import('react').ReactNode;
  showDevControls?: boolean;
  session?: FlowerSession;
  backendMode?: boolean;
  /** Fired after the front-facing opened-letter pose and its 800 ms hold. */
  onMailboxOpened?: () => void;
  /** Notifies when the mailbox interaction phase changes. */
  onMailboxPhaseChange?: (phase: MailboxInteractionPhase) => void;
  /** Future interior scene handoff. Entry is complete and the fairy is hidden. */
  onTreehouseEntered?: () => void;
  onTreehouseExited?: () => void;
  enableFairyWalk?: boolean;
  initialPreviewMode?: boolean;
  initialWaterfallVersion?: WaterfallVersion;
  gardenOwnerUserId?: string;
  readOnly?: boolean;
  onOpenBookhouse?: () => void;
  // Tapping a lawn that has flowers: the lawn glows, the camera leans in, then this.
  onOpenEvents?: (month: number) => void;
  // The owner's Garden: any tap on this month's lawn opens Events, flowers or not, and another
  // month's lawn says whose land it is instead.
  monthLawnOpensEvents?: boolean;
  onOpenReflection?: (month?: number) => void;
  showCalendar?: boolean;
  /** The owner's language ('en' | 'zh-Hans' …) for the Fairy's in-Garden hints. */
  locale?: string | null;
  /** Partner preview alias: 'player' hides the same DEV controls as showDevControls={false}. */
  mode?: 'development' | 'player';
  /** First-time tour layer, drawn above the Garden with eased access to the existing camera. */
  renderOverlay?: (camera: GardenCameraApi) => import('react').ReactNode;
  /** The first-time tour is loading or running: the daily check-in card waits until it has finished. */
  holdIntroCards?: boolean;
};

// The month whose lawn is at (x, y), when that lawn has flowers.
function plantedLawnAt(placements: readonly { month: number }[], x: number, y: number) {
  const months = new Set(placements.map(p => p.month));
  for (const month of months) if (isOnMonthLawn(month, { x, y })) return month;
  return null;
}
function monthLawnAt(x: number, y: number) {
  for (let month = 1; month <= 12; month++) if (isOnMonthLawn(month, { x, y })) return month;
  return null;
}
const LAWN_NOTE_MS = 2800;
// How long the camera takes to walk up to a tapped pet, and back.
const PET_WALK_MS = 520;
const FAIRY_POINTS = WALK_NETWORK.nodes.filter(node => !isGardenGroundBlocked(node));

function GardenSceneContent({ enableFairyWalk = false, initialPreviewMode = true, initialWaterfallVersion = 'legacy', showDevControls = true, readOnly = false, onOpenBookhouse, onOpenEvents, monthLawnOpensEvents = false, onOpenReflection, showCalendar = false, locale, children, onTreehouseEntered, onTreehouseExited, onMailboxOpened, onMailboxPhaseChange, interactionRef, mode = 'development', renderOverlay, holdIntroCards = false }: GardenSceneProps & {interactionRef?:Ref<GardenSceneHandle>} = {}) {
  const isDev = showDevControls && mode === 'development';
  runtimeAudit.render('GardenScene');
  const planting = usePlanting();
  const [perfFlags,setPerfFlags]=useState<GardenIsolation>({...DEFAULT_ISOLATION});
  const [perfCount,setPerfCount]=useState<number|null>(null);
  const perf=__DEV__&&isDev?perfFlags:{...DEFAULT_ISOLATION,DebugUI:false};
  const fixtureParents=useMemo(()=>__DEV__&&perfCount!==null?productionQARecords(perfCount):null,[perfCount]);
  const drawnPlanting=fixtureParents?{...planting,placements:fixtureParents,activeMode:'normal' as const,
    targetFlower:null,previewCoords:null,validationResult:null}:planting;
  const [useMonthlyGrowth, setUseMonthlyGrowth] = useState(USE_MONTHLY_GARDEN_GROWTH_V1_1);
  const {
    placements,
    activeMode,
    targetFlower,
    selectedFlower,
    showDevPlantingRegions,
    showDevFootprints,
    showDevHitboxes,
    showPlacementDebug,
    startPlanting,
    updatePreview,
    cancelPlacement,
    openFlowerDetail,
    resetAllPlacements,
    setShowDevPlantingRegions,
    setShowDevFootprints,
    setShowDevHitboxes,
    setShowPlacementDebug,
  } = planting;

  const unresolvedGardenArt = useMemo(() => [...new Set(placements.filter(p => !hasClusterArt(p.speciesCode, p.flowerName))
    .map(p => p.speciesCode || p.flowerName || 'UNKNOWN'))], [placements]);

  const activeModeRef = useRef(activeMode);
  // The month being planted (planting only), for taps and the camera.
  const plantingMonth = activeMode === 'planting' ? targetFlower?.month ?? null : null;
  const onOpenEventsRef = useRef(onOpenEvents); onOpenEventsRef.current = onOpenEvents;
  const perfFixtureRef=useRef(false);perfFixtureRef.current=fixtureParents!==null;
  const placementsRef = useRef(placements);
  useEffect(() => {
    activeModeRef.current = activeMode;
    // Taps reach planted flowers and lawns only; an unplanted Event flower is not in the Garden yet.
    placementsRef.current = placements.filter(p => !awaitsPlanting(p));
  }, [activeMode, placements]);

  const searchParams = useLocalSearchParams<{
    editSigns?: string;
    mode?: string;
    flowerId?: string;
    journalEntryId?: string;
    plantedDate?: string;
    month?: string;
    flowerName?: string;
    speciesCode?: string;
    mood?: string;
    calMode?: string;
    subMode?: string;
  }>();

  const fairyRef = useRef<FairyHandle>(null);
  const fairyPress = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const fairySeconds=useSharedValue(0);
  const [fairyState, setFairyState] = useState<FairyState>('idle');
  // Read by the memoized tap handler without re-creating it on every Fairy state.
  const fairyStateRef = useRef<FairyState>('idle'); fairyStateRef.current = fairyState;
  // Her own day (server schedule), for owners the server enables; a user's tap holds it off a minute.
  const noteFairyUser = useFairySchedule(fairyRef, enableFairyWalk && !readOnly);
  // The treehouse and the mailbox are the owner's doors: a tap goes straight inside, and she stays
  // out of it. (Read through refs by the memoized tap handler.)
  const tapTreehouse = useRef(() => {});
  tapTreehouse.current = () => { if (!readOnly) onOpenBookhouse?.(); };
  const tapMailbox = useRef(() => {});
  tapMailbox.current = () => { if (!readOnly) onMailboxOpened?.(); };
  // The tea table: she takes her chair first, then tea with her opens by itself (the same as in Activities). Tapping
  // anything else on her way there calls it off.
  const teaAsked = useRef(false);
  const openTea = useRef(() => {});
  openTea.current = () => { noteFairyUser(TEA_HOLD_MS); openGardenPanel('tea'); };
  const tapTea = useRef(() => {});
  tapTea.current = () => {
    if (fairyState === 'seatedAtTea' || fairyState === 'drinkingTea' || fairyRef.current?.visitTea() === false) openTea.current();
    else teaAsked.current = true;
  };
  useEffect(() => {
    if (!teaAsked.current || fairyState !== 'seatedAtTea') return;
    const sat = setTimeout(() => { if (teaAsked.current) { teaAsked.current = false; openTea.current(); } }, 600);
    return () => clearTimeout(sat);
  }, [fairyState]);
  useEffect(() => readOnly ? undefined : onGardenTeaOver(() => noteFairyUser(afterTeaHold(Math.random))), [readOnly, noteFairyUser]);
  const mailboxPhase: MailboxInteractionPhase = useMemo(() => {
    if (fairyState === 'movingToMailbox' || fairyState === 'flyingToMailbox') return 'walking';
    if (
      fairyState === 'aligningToMailbox' ||
      fairyState === 'retrievingMail' ||
      fairyState === 'turningWithMail' ||
      fairyState === 'presentingMail'
    )
      return 'retrieving';
    if (fairyState === 'mailboxTransition') return 'transitioning';
    return 'idle';
  }, [fairyState]);

  useEffect(() => {
    onMailboxPhaseChange?.(mailboxPhase);
  }, [mailboxPhase, onMailboxPhaseChange]);
  const fairyOnMoonBed = fairyState === 'sleepingOnMoonBed';
  const fairyOnSwing = fairyState === 'sittingOnSwing';
  const fairyInTreehouse = fairyState === 'insideTreehouse';
  const [fairyDebug, setFairyDebug] = useState(false);
  const [fairyStatus, setFairyStatus] = useState("Tap dry ground to move");
  // Now and then, while she rests, PPL says a line that fits what she is doing (not on a tap).
  const [fairyBubble, setFairyBubble] = useState<{ key: number; text: string } | null>(null);
  const fairyBubblePoint = useSharedValue({ x: 0, y: 0 });
  const recentFairyLines = useRef<string[]>([]);
  // When she last spoke, so moving between activities never shortens the quiet between lines.
  const fairyLineAt = useRef(-Infinity);
  const fairyBubbleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (fairyBubbleTimer.current) clearTimeout(fairyBubbleTimer.current); }, []);
  const handledParamRef = useRef<string | null>(null);

  const [waterfallVersion, setWaterfallVersion] = useState<WaterfallVersion>(initialWaterfallVersion);
  const worldTime = useWorldTime();
  const [weather, setWeather] = useState(readWeatherPreview);
  const weatherPreview = __DEV__ && weather.preview;
  const nightLighting = useNightLighting(worldTime.isTreehouseLightingTime);
  // The dogs' own night, asleep in their house (dogHouseState.ts). A phase chosen in development goes by its name.
  const dogsNight = worldTime.override === 'auto' ? dogsBedtime(worldTime.localHour) : worldTime.isNight;
  // The weather as one eased description every layer reads (weather/gardenWeather.ts).
  const { look: weatherLook, shown: weatherShown } = useWeatherLook(weather);
  const raining = weatherShown.rain > 0;
  // Rain or snow falling: small flying creatures (fireflies, the butterfly, the bluebird) shelter.
  const weatherSheltering = lookFor(weather).rain > 0 || lookFor(weather).flakes > 0;
  const weatherGraded = needsGrade(weatherShown);
  const lightning = useLightning(weather.state === 'STORM');
  const dayLight = useDerivedValue(() => 1 - nightLighting.amount.value);
  const nightAmount = nightLighting.amount;
  // The weather re-lights the whole painting first, then night, then any lightning, in the scene's one colour layer.
  const nightMatrix = nightLighting.matrix;
  const nightOn = nightLighting.active;
  const sceneMatrix = useDerivedValue(() => {
    let m = weatherGraded ? weatherMatrix(weatherLook.value) : null;
    if (nightOn) m = m ? composeColorMatrix(m, nightMatrix.value) : nightMatrix.value;
    if (m && nightOn && weatherLook.value.snow > 0) m = composeColorMatrix(m, nightSnowMatrix(weatherLook.value.snow, nightAmount.value));
    if (lightning.value > 0.001) m = m ? composeColorMatrix(m, flashMatrix(lightning.value)) : flashMatrix(lightning.value);
    return m ?? [1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 0,0,0,1,0];
  }, [weatherGraded, nightOn, nightMatrix]);
  const weatherRain = useDerivedValue(() => Math.min(1, weatherLook.value.rain / LOOKS.RAIN.rain));
  const weatherWind = useDerivedValue(() => Math.max(0, weatherLook.value.wind - LOOKS.CLEAR.wind));
  const waterWeather = useMemo(() => ({
    rain: weatherRain, wind: weatherWind, flash: lightning,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [lightning]);
  const lanternPathname = usePathname();
  const fireflyPreview = __DEV__ && lanternPathname === '/firefly-preview';
  const [fireflySettings, setFireflySettings] = useState(DEFAULT_FIREFLIES);
  const fireflies = fireflyPreview ? fireflySettings : DEFAULT_FIREFLIES;
  const lanternEditorEnabled = __DEV__ && lanternPathname === '/lantern-preview' && isDev && !readOnly;
  const lanterns = useLanternPlacements(lanternEditorEnabled);
  const signEditorEnabled = __DEV__ && lanternPathname === '/monthly-sign-preview' && searchParams.editSigns === '1' && !readOnly;
  const monthlySigns = useMonthlySigns(signEditorEnabled);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  // The zoom buttons sit above the bottom dock (GardenHud: insets.bottom + 8 on phones, + 24 on tablets,
  // about 66 / 80 pt tall), never under it; 90 pt stays the floor where there is no inset (web).
  const safeArea = useSafeAreaInsets();
  const zoomBottom = gardenZoomBottom(viewport.width, viewport.height, safeArea.bottom);
  const [previewMode, setPreviewMode] = useState(isDev ? initialPreviewMode : true);
  const [treehouseStatus, setTreehouseStatus] = useState('Waiting for TreehouseEntity effect');
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [infrastructureEnabled, setInfrastructureEnabled] = useState(true);
  const [environmentEnabled, setEnvironmentEnabled] = useState(false);
  const [referenceOpacity, setReferenceOpacity] = useState(0);
  const [waterfallReferenceOpacity, setWaterfallReferenceOpacity] = useState(0.5);
  const [moonBedIntegrationEnabled, setMoonBedIntegrationEnabled] = useState(true);
  const [moonBedShadowOpacity, setMoonBedShadowOpacity] = useState(0.5);
  const [calibrationLayout, setCalibrationLayout] = useState(() => GARDEN_LANDS.map((land) => ({ ...land })));
  const [selectedLandId, setSelectedLandId] = useState('central');
  const [calibrationMode, setCalibrationMode] = useState<
    | 'land'
    | 'treehouse'
    | 'swing'
    | 'moon-bed'
    | 'garden-arch'
    | 'pavilion'
    | 'tea-set'
    | 'waterfall'
    | 'impact'
    | 'water-top'
    | 'bridge'
    | 'planting-regions'
  >('land');
  const [plantingCalibrationMap, setPlantingCalibrationMap] = useState<
    Record<number, MonthRegionCalibration>
  >(() => loadCalibrationFromStorage());
  const [selectedCalMonth, setSelectedCalMonth] = useState<number>(1);
  const [calDisplayMode, setCalDisplayMode] = useState<CalDisplayMode>('all');
  const [calOpacity, setCalOpacity] = useState<number>(0.5);
  const [calDragMode, setCalDragMode] = useState<CalDragMode>('region');
  const [showLandBounds, setShowLandBounds] = useState<boolean>(true);
  const [calSubMode, setCalSubMode] = useState<'transform' | 'mask-paint'>('transform');
  const [paintTool, setPaintTool] = useState<MaskTool>('add');
  const [paintBrushSize, setPaintBrushSize] = useState<number>(40);
  const [paintInteractionMode, setPaintInteractionMode] = useState<PaintInteractionMode>('paint');
  const [paintOpacity, setPaintOpacity] = useState<number>(0.55);
  const [showBaseMask, setShowBaseMask] = useState<boolean>(false);
  const [showAdditions, setShowAdditions] = useState<boolean>(false);
  const [showErasures, setShowErasures] = useState<boolean>(false);
  const [showFinalMask, setShowFinalMask] = useState<boolean>(true);
  const [maskHistory, setMaskHistory] = useState<MaskEditHistory>(() => createMaskEditHistory());
  const maskHistoryRef = useRef(maskHistory);
  maskHistoryRef.current = maskHistory;
  const paintStrokes = maskHistory.current.strokes;
  const maskOffset = maskHistory.current;
  const undoStack = maskHistory.undo;
  const redoStack = maskHistory.redo;
  const setPaintStrokes = useCallback((value: SetStateAction<MaskStroke[]>) => {
    setMaskHistory((prev) => ({ ...prev, current: {
      ...prev.current, strokes: typeof value === 'function' ? value(prev.current.strokes) : value,
    } }));
  }, []);
  const setUndoStack = useCallback((value: SetStateAction<MaskEditState[]>) => {
    setMaskHistory((prev) => ({ ...prev, undo: typeof value === 'function' ? value(prev.undo) : value }));
  }, []);
  const setRedoStack = useCallback((value: SetStateAction<MaskEditState[]>) => {
    setMaskHistory((prev) => ({ ...prev, redo: typeof value === 'function' ? value(prev.redo) : value }));
  }, []);
  const [isMovingMask, setIsMovingMask] = useState(false);
  const moveMaskDragRef = useRef<{
    start: MaskEditState;
    pointer: { x: number; y: number };
    committed: boolean;
  } | null>(null);
  const [brushCursor, setBrushCursor] = useState<{
    lx: number;
    ly: number;
    radius: number;
    tool: MaskTool;
  } | null>(null);
  const currentStrokePointsRef = useRef<{ x: number; y: number }[]>([]);
  const [bridgePlacement, setBridgePlacement] = useState(() => ({ ...INITIAL_BRIDGE_TEST }));
  const [showBridgeDebug, setShowBridgeDebug] = useState(false);
  const [showBridgeWalkPath, setShowBridgeWalkPath] = useState(false);
  const [treehousePlacement, setTreehousePlacement] = useState<TreehousePlacement>(() => ({ ...CHECKED_IN_TREEHOUSE }));
  const [swingPlacement, setSwingPlacement] = useState<SwingMapPlacement>(() => ({ ...CHECKED_IN_SWING }));
  const [moonBedPlacement, setMoonBedPlacement] = useState<MoonBedMapPlacement>(
    () => ({ ...CHECKED_IN_MOON_BED }),
  );
  const [gardenArchPlacement, setGardenArchPlacement] = useState<StaticLandmarkMapPlacement>(
    () => ({ ...CHECKED_IN_GARDEN_ARCH }),
  );
  // Dev placing mode for the dog house (?place=doghouse): starts from the last confirmed spot in this browser.
  const [placingDogHouseMode] = useState(placingDogHouse);
  const [dogHousePlacement, setDogHousePlacement] = useState<StaticLandmarkMapPlacement>(
    () => (placingDogHouseMode && savedDogHousePlacement()) || { ...STATIC_LANDMARK_MAP_PLACEMENTS.dogHouse });
  const [pavilionPlacement, setPavilionPlacement] = useState<StaticLandmarkMapPlacement>(
    () => ({ ...CHECKED_IN_PAVILION }),
  );
  const [teaSetPlacement, setTeaSetPlacement] = useState<TeaSetMapPlacement>(
    () => ({ ...CHECKED_IN_TEA_SET }),
  );
  const [waterfallPlacement, setWaterfallPlacement] = useState(() => ({ ...INITIAL_WATERFALL_PLACEMENT }));
  const [waterfallImpactPlacement, setWaterfallImpactPlacement] = useState<WaterfallImpactPlacement>(
    () => ({ ...INITIAL_WATERFALL_IMPACT_PLACEMENT })
  );
  const [waterTopPlacement, setWaterTopPlacement] = useState<WaterTopPlacement>(
    () => ({ ...INITIAL_WATER_TOP_PLACEMENT })
  );
  const [waterTopPreset, setWaterTopPreset] = useState<TopWaterDisplayPreset>('all');
  const [waterTopFrontBankEnabled, setWaterTopFrontBankEnabled] = useState(true);
  const [impactOverlayVisible, setImpactOverlayVisible] = useState(true);
  const [impactWaterStrength, setImpactWaterStrength] = useState(1.0);
  const [underlayDebugMode, setUnderlayDebugMode] = useState<'off' | 'current-z' | 'top-z'>('off');
  const [runtimeUnderlayStrength, setRuntimeUnderlayStrength] = useState(1.5);
  const [gardenActive, setGardenActive] = useState(true);
  const canvasRef = useCanvasRef();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const overlayPaused = useGardenPausedByOverlay();
  const worldActive = gardenActive && foreground && !overlayPaused;
  // The sky where the Garden's owner is (Me → Garden weather; a friend's on a visit). The dev web
  // ?weather= preview wins over it.
  const liveWeather = useLiveWeather(gardenActive && foreground, { signedIn: Boolean(planting.currentUserId),
    friendId: readOnly && planting.gardenOwnerUserId !== planting.currentUserId ? planting.gardenOwnerUserId : undefined });
  useEffect(() => {
    if (!liveWeather || weather.preview) return;
    if (liveWeather.state !== weather.state || liveWeather.windy !== weather.windy) setWeather(liveWeather);
  }, [liveWeather, weather]);
  // The Silktail Fox's days (14 days of Events, holidays) in the owner's own Garden only.
  const foxGarden = enableFairyWalk && !readOnly;
  // The Year of the Goat lamb the owner let out: in their own Garden only.
  const { session } = useAuth();
  const { lamb: gardenLamb, mates: gardenLambMates } = useGardenLamb(foxGarden ? session?.user.id : undefined, worldActive);
  const { reason: foxToday, date: foxDate } = useSilktailReason(foxGarden && worldActive, true);
  // The dogs asleep in their house (DogsAsleepCard), opened by a tap on it while they are in.
  const [dogsAsleep, setDogsAsleep] = useState(false);
  const [foxArrival, setFoxArrival] = useState<{ reason: FoxReason; date: string; at: number } | null>(null);
  const onFoxArrive = useCallback((reason: FoxReason) => setFoxArrival({ reason, date: foxDate, at: Date.now() }), [foxDate]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);

  // Approved Water System integration states
  const [waterBaseVisible, setWaterBaseVisible] = useState(true);
  const [waterRipplesVisible, setWaterRipplesVisible] = useState(true);
  const [waterRippleOpacity, setWaterRippleOpacity] = useState(0.35);
  const [fishVisible, setFishVisible] = useState(true);
  const [fishDensity] = useState<FishDensity>('normal');
  const [fishMotionPreset] = useState<FishMotionPreset>('normal');
  const [lotusVisible, setLotusVisible] = useState(true);
  // Register on image arrival/removal only; sway stays on the UI thread and
  // never updates React state. The mask reads each cluster's live transform.
  const [lotusOccluders, setLotusOccluders] = useState<LotusOccluder[]>([]);
  const registerLotusOccluder = useCallback<LotusOccluderListener>((id, occluder) => {
    setLotusOccluders(current => {
      const others = current.filter(item => item.id !== id);
      return occluder ? [...others, occluder] : others;
    });
  }, []);
  const [lotusMode] = useState<LotusRenderMode>('sway');
  const [foamVisible, setFoamVisible] = useState(true);
  const [topWaterAssemblyEnabled, setTopWaterAssemblyEnabled] = useState(true);
  const [topWaterMotionMode, setTopWaterMotionMode] = useState<TopWaterMotionMode>('animate');

  const unreadMail = useUnreadMail();
  const surfaceFlow = useWaterTopFlow(worldActive && perf.Water && perf.WaterAnimation, waterRipplesVisible && perf.WaterAnimation);

  // This scene's own load progress; a friend's Garden keeps a separate one.
  const [loadStore] = useState(createGardenLoadStore);
  const reportWaterFailure = useCallback(() => { loadStore.publishWater('failed'); loadStore.reportFailure('water'); }, [loadStore]);
  const calmBaseImage = useImage(WATER_ASSETS.calmBase, reportWaterFailure);
  useEffect(() => { loadStore.publishWater(calmBaseImage ? 'ready' : 'loading'); }, [loadStore, calmBaseImage]);


  useFocusEffect(useCallback(() => {
    setGardenActive(true);
    return () => setGardenActive(false);
  }, []));
  const waterfallFocus = __DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'waterfall';
  const fit = Math.min(viewport.width / GARDEN_WORLD_WIDTH, viewport.height / GARDEN_WORLD_HEIGHT);
  const baseX = (viewport.width - GARDEN_WORLD_WIDTH * fit) / 2;
  const baseY = (viewport.height - GARDEN_WORLD_HEIGHT * fit) / 2;
  const cameraX = useSharedValue(0);
  const cameraY = useSharedValue(0);
  const cameraZoom = useSharedValue(1);
  // Partner camera contract: the Garden always covers the screen on any device.
  // Clamp programmatic focus, resize and reset as well as direct gestures.
  useAnimatedReaction(
    () => constrainGardenCamera(viewport.width, viewport.height, fit, baseX, baseY,
      cameraX.value, cameraY.value, cameraZoom.value),
    next => {
      if (cameraX.value !== next.x) cameraX.value = next.x;
      if (cameraY.value !== next.y) cameraY.value = next.y;
      if (cameraZoom.value !== next.zoom) cameraZoom.value = next.zoom;
    }, [viewport.width, viewport.height, fit, baseX, baseY]);
  const petalZoom = useMemo(() => ({ value: cameraZoom, widest: fit > 0 ? Math.max(viewport.width / GARDEN_WORLD_BOUNDS.width, viewport.height / GARDEN_WORLD_BOUNDS.height) / fit : 1 }),
    [cameraZoom, fit, viewport.width, viewport.height]);
  const maximumCameraZoom = Math.max(3, fit > 0 ? Math.max(viewport.width / GARDEN_WORLD_BOUNDS.width, viewport.height / GARDEN_WORLD_BOUNDS.height) / fit * 3 : 3);
  // How many times the camera has been put back to the whole view; the tour frames its target again after each.
  const [cameraResets, setCameraResets] = useState(0);
  useEffect(() => {
    if (fit <= 0) return;
    setCameraResets(count => count + 1);
    const minimum = constrainGardenCamera(viewport.width, viewport.height, fit, baseX, baseY, 0, 0, 1).minimumZoom;
    cameraZoom.value = minimum;
    cameraX.value = viewport.width / 2 - baseX - (GARDEN_WORLD_BOUNDS.x + GARDEN_WORLD_BOUNDS.width / 2) * fit * minimum;
    cameraY.value = viewport.height / 2 - baseY - (GARDEN_WORLD_BOUNDS.y + GARDEN_WORLD_BOUNDS.height / 2) * fit * minimum;
  }, [viewport.width, viewport.height, fit, baseX, baseY, cameraX, cameraY, cameraZoom]);
  const checkCamera = useMemo(() => ({ x: cameraX, y: cameraY, zoom: cameraZoom, baseX, baseY, fit }),
    [cameraX, cameraY, cameraZoom, baseX, baseY, fit]);
  const sceneElement = useRef<View>(null);
  // Web fallback: a restored session can mount the scene without a non-zero
  // onLayout event, leaving fit at 0 and no canvas. Measure the element directly.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof ResizeObserver === 'undefined') return;
    const element = sceneElement.current as unknown as HTMLElement | null;
    if (!element?.getBoundingClientRect) return;
    const apply = () => {
      const { width, height } = element.getBoundingClientRect();
      if (width > 0 && height > 0) setViewport(previous =>
        previous.width === width && previous.height === height ? previous : { width, height });
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  // Development only: where the camera is, so a test can find what it taps.
  useEffect(() => {
    if (!__DEV__ || Platform.OS !== 'web') return;
    (window as unknown as { __gardenCamera?: unknown }).__gardenCamera = () => ({ x: cameraX.value, y: cameraY.value, zoom: cameraZoom.value, baseX, baseY, fit });
  }, [cameraX, cameraY, cameraZoom, baseX, baseY, fit]);
  const cameraProgress = useSharedValue(0); // of an eased move (cameraApi.animateTo); a gesture stops it
  const zoomRequest = useRef({ time: 0, zoom: 1 });
  const reducedCameraMotion = useReducedMotion();
  const zoomAt = useCallback((factor: number, focalX = viewport.width / 2, focalY = viewport.height / 2) => {
    if (fit <= 0) return;
    petCamera.current = null;
    cancelAnimation(cameraProgress);
    const now = Date.now();
    const previous = now - zoomRequest.current.time < 180 ? zoomRequest.current.zoom : cameraZoom.value;
    const next = zoomGardenAt(viewport.width, viewport.height, fit, baseX, baseY,
      cameraX.value, cameraY.value, cameraZoom.value, previous * factor, focalX, focalY);
    zoomRequest.current = { time: now, zoom: next.zoom };
    const timing = { duration: reducedCameraMotion ? 0 : 140, easing: Easing.out(Easing.cubic) };
    cameraX.value = withTiming(next.x, timing);
    cameraY.value = withTiming(next.y, timing);
    cameraZoom.value = withTiming(next.zoom, timing);
  }, [viewport.width, viewport.height, fit, baseX, baseY, cameraX, cameraY, cameraZoom, cameraProgress, reducedCameraMotion]);
  // Eased camera moves for the first-time tour. One progress value drives zoom (geometric) and
  // the world point at the screen centre (linear), and every frame is clamped by the same
  // camera contract as gestures, so a move never fights the clamp or leaves the Garden.
  // `id` names the move: a move cut short by a newer one must not end the newer one when its own callback arrives.
  const cameraTween = useSharedValue({ id: 0, active: 0, fromX: 0, fromY: 0, fromZ: 1, toX: 0, toY: 0, toZ: 1 });
  const cameraMoveId = useRef(0);
  useAnimatedReaction(() => cameraProgress.value, t => {
    const a = cameraTween.value;
    if (!a.active || fit <= 0) return;
    const z = a.fromZ * Math.pow(a.toZ / a.fromZ, t);
    const cx = a.fromX + (a.toX - a.fromX) * t, cy = a.fromY + (a.toY - a.fromY) * t;
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(z) || z <= 0) return;
    const next = constrainGardenCamera(viewport.width, viewport.height, fit, baseX, baseY,
      viewport.width / 2 - baseX - cx * fit * z, viewport.height / 2 - baseY - cy * fit * z, z);
    if (Number.isFinite(next.x) && Number.isFinite(next.y) && Number.isFinite(next.zoom)) {
      cameraX.value = next.x; cameraY.value = next.y; cameraZoom.value = next.zoom;
    }
  }, [viewport.width, viewport.height, fit, baseX, baseY]);
  const cameraApi = useMemo<GardenCameraApi>(() => {
    const minimum = fit > 0 ? constrainGardenCamera(viewport.width, viewport.height, fit, baseX, baseY, 0, 0, 1).minimumZoom : 1;
    const centre = (x: number, y: number, zoom: number) => {
      const denom = fit * zoom;
      if (denom <= 0 || !Number.isFinite(denom)) return { x: 0, y: 0 };
      return {
        x: (viewport.width / 2 - baseX - x) / denom,
        y: (viewport.height / 2 - baseY - y) / denom,
      };
    };
    return {
      x: cameraX, y: cameraY, zoom: cameraZoom, fit, baseX, baseY, viewport, resets: cameraResets,
      limits: { min: minimum, max: Math.max(3, minimum * 3) },
      animateTo: (frame, durationMs, brisk = false) => new Promise<boolean>(resolve => {
        if (fit <= 0 || viewport.width <= 0 || viewport.height <= 0 || !Number.isFinite(frame.x) || !Number.isFinite(frame.y) || !Number.isFinite(frame.zoom)) {
          resolve(false);
          return;
        }
        const target = constrainGardenCamera(viewport.width, viewport.height, fit, baseX, baseY, frame.x, frame.y, frame.zoom);
        const from = centre(cameraX.value, cameraY.value, cameraZoom.value), to = centre(target.x, target.y, target.zoom);
        if (!Number.isFinite(from.x) || !Number.isFinite(from.y) || !Number.isFinite(to.x) || !Number.isFinite(to.y)) {
          resolve(false);
          return;
        }
        cancelAnimation(cameraX); cancelAnimation(cameraY); cancelAnimation(cameraZoom);
        const id = ++cameraMoveId.current;
        cameraTween.value = { id, active: 1, fromX: from.x, fromY: from.y, fromZ: cameraZoom.value, toX: to.x, toY: to.y, toZ: target.zoom };
        cameraProgress.value = 0;
        cameraProgress.value = withTiming(1, { duration: reducedCameraMotion ? 0 : durationMs, easing: brisk ? Easing.bezier(0.3, 0.1, 0.15, 1) : Easing.inOut(Easing.cubic) },
          finished => {
            if (cameraTween.value.id === id) {
              // A move that ran to its end lands exactly on its frame, even where frames were dropped on the way.
              if (finished) { cameraX.value = target.x; cameraY.value = target.y; cameraZoom.value = target.zoom; }
              cameraTween.value = { id, active: 0, fromX: 0, fromY: 0, fromZ: 1, toX: 0, toY: 0, toZ: 1 };
            }
            runOnJS(resolve)(Boolean(finished));
          });
      }),
    };
  }, [fit, baseX, baseY, viewport, cameraResets, cameraX, cameraY, cameraZoom, cameraTween, cameraProgress, reducedCameraMotion]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = sceneElement.current as unknown as HTMLElement | null;
    if (!element?.addEventListener) return;
    const wheel = (event: WheelEvent) => {
      // Capture only this Garden's wheel/pinch events, never browser-page zoom.
      if ((event.target as Element)?.closest('button, input, textarea, select')) return;
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1);
      zoomAt(Math.exp(-Math.max(-180, Math.min(180, pixels)) * .0025), event.clientX - rect.left, event.clientY - rect.top);
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  }, [zoomAt]);
  const maskScreenScale = useDerivedValue(() => fit * cameraZoom.value, [fit]);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const startZoom = useSharedValue(1);
  const focalWorldX = useSharedValue(0);
  const focalWorldY = useSharedValue(0);
  const cameraTransform = useDerivedValue<Transforms3d>(() => [
    { translateX: baseX + cameraX.value },
    { translateY: baseY + cameraY.value },
    { scale: fit * cameraZoom.value },
  ]);
  useAnimatedReaction(() => cameraTransform.value, () => { noteGardenMotion(); });
  // For weather layers drawn inside a group that already carries the camera.
  const identityTransform = useSharedValue<Transforms3d>([{ translateX: 0 }]);
  // Weather that moves on its own (clouds, mist, snow, leaves, bending flowers) runs on one clock.
  const weatherMoving = weatherShown.clouds > 0 || weatherShown.fog > 0 || weatherShown.flakes > 0 || weatherShown.wind > FLOWER_WIND;
  const weatherClock = useWeatherClock(worldActive && weatherMoving, weatherLook);
  // The entry hit areas laid over the Garden (pavilion, treehouse, month signs) are invisible, and a finger
  // that is dragging the Garden cannot press them. Following the camera on every frame of a drag made the
  // native views lay out and commit each frame, so during a drag or pinch they stay where they were and
  // catch up in the frame the fingers lift. Camera moves that are not a gesture are followed as before.
  const panning = useSharedValue(false), pinching = useSharedValue(false);
  const feelingCamera = useMemo(() => ({ x: cameraX, y: cameraY, zoom: cameraZoom }), [cameraX, cameraY, cameraZoom]);
  const feelingBusy = useMemo(() => [panning, pinching] as const, [panning, pinching]);
  const sceneGraded = nightLighting.active || weatherGraded || Boolean(weatherPreview);
  const hitX = useSharedValue(0), hitY = useSharedValue(0), hitZoom = useSharedValue(1);
  useAnimatedReaction(() => panning.value || pinching.value ? null : { x: cameraX.value, y: cameraY.value, zoom: cameraZoom.value }, now => {
    if (!now) return;
    hitX.value = now.x; hitY.value = now.y; hitZoom.value = now.zoom;
  });
  // The layers that never move, each between things that do. See gardenStaticRuns.ts.
  const staticLayout = __DEV__ ? calibrationLayout : undefined;
  const shoreRun = useMemo(() => <GardenStaticRun cameraTransform={cameraTransform} width={viewport.width} height={viewport.height} order={0}><LandLayer renderPass="shore" layout={staticLayout} /></GardenStaticRun>, [cameraTransform, staticLayout, viewport.width, viewport.height]);
  const outerBasinRun = useMemo(() => <GardenStaticRun cameraTransform={cameraTransform} width={viewport.width} height={viewport.height} order={1}><GardenOuterBasin /></GardenStaticRun>, [cameraTransform, viewport.width, viewport.height]);
  const selectedStaticLand = __DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'land' ? selectedLandId : null;
  const landRun = useMemo(() => <GardenProfile name="Land" enabled={perf.Land}><GardenStaticRun cameraTransform={cameraTransform} width={viewport.width} height={viewport.height} order={2}><LandLayer layout={staticLayout} selectedLandId={selectedStaticLand} /></GardenStaticRun></GardenProfile>,
    [cameraTransform, perf.Land, staticLayout, selectedStaticLand, viewport.width, viewport.height]);
  const infrastructureRun = useMemo(() => <GardenStaticRun cameraTransform={cameraTransform} width={viewport.width} height={viewport.height} order={3}>
    {environmentEnabled && <GardenEnvironmentLayer />}
    {/* Approved world-aligned artwork is shared by development and production. */}
    {infrastructureEnabled && <GardenLand09InterfaceLayer />}
    <GardenConnectionLayer />
    {infrastructureEnabled && <GardenInfrastructureLayer />}
    {__DEV__ && !infrastructureEnabled && <GardenBridge placement={bridgePlacement} />}
  </GardenStaticRun>, [cameraTransform, environmentEnabled, infrastructureEnabled, bridgePlacement, viewport.width, viewport.height]);
  // Hit area follows the existing landmark and camera; the painted scene is unchanged.
  const [pavilionSelected, setPavilionSelected] = useState(false);
  const pavilionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (pavilionTimer.current) clearTimeout(pavilionTimer.current); }, []);
  const pavilionEntryStyle = useAnimatedStyle(() => ({
    left: baseX + hitX.value + pavilionPlacement.x * fit * hitZoom.value,
    top: baseY + hitY.value + pavilionPlacement.y * fit * hitZoom.value,
    width: Math.max(44, 1214 * pavilionPlacement.scale * fit * hitZoom.value),
    height: Math.max(44, 1295 * pavilionPlacement.scale * fit * hitZoom.value),
  }));
  const treehouseEntryStyle = useAnimatedStyle(() => ({
    left: baseX + hitX.value + (treehousePlacement.x + 870 * treehousePlacement.scale) * fit * hitZoom.value - 28,
    top: baseY + hitY.value + (treehousePlacement.y + 690 * treehousePlacement.scale) * fit * hitZoom.value - 28,
    width: 56, height: 56,
  }));
  const fairyBubbleStyle = useAnimatedStyle(() => ({
    left: baseX + cameraX.value + fairyBubblePoint.value.x * fit * cameraZoom.value - 75,
    top: baseY + cameraY.value + (fairyBubblePoint.value.y - 150) * fit * cameraZoom.value - 50,
    width: 150,
  }));
  const sayFairyLine = useCallback((state: FairyState, at: { x: number; y: number }) => {
    const line = pickTapLine(state, locale, recentFairyLines.current, Math.random, AMBIENT_LINES);
    if (!line) return;
    recentFairyLines.current = [line.id, ...recentFairyLines.current].slice(0, RECENT_TAP_LINES);
    fairyBubblePoint.value = { x: at.x, y: at.y };
    setFairyBubble(previous => ({ key: (previous?.key ?? 0) + 1, text: line.text }));
    if (fairyBubbleTimer.current) clearTimeout(fairyBubbleTimer.current);
    fairyBubbleTimer.current = setTimeout(() => setFairyBubble(null), AMBIENT_TIMING.showMs);
    fairyLineAt.current = Date.now();
  }, [locale, fairyBubblePoint]);
  // A new activity clears the old line and restarts the wait; she is quiet while travelling,
  // hidden indoors, or while the Garden is in the background.
  useEffect(() => {
    setFairyBubble(null);
    if (!enableFairyWalk || readOnly || !worldActive || !tapActivity(fairyState)) return;
    let timer = setTimeout(function speak() {
      const at = fairyRef.current?.getPosition();
      if (at) sayFairyLine(fairyStateRef.current, at);
      timer = setTimeout(speak, ambientDelay(false, Math.random, Date.now() - fairyLineAt.current));
    }, ambientDelay(true, Math.random, Date.now() - fairyLineAt.current));
    return () => clearTimeout(timer);
  }, [enableFairyWalk, readOnly, worldActive, fairyState, sayFairyLine]);
  const focusCoords = useCallback((worldX: number, worldY: number, targetZoom = 1.8) => {
    if (viewport.width === 0 || viewport.height === 0 || fit <= 0) return;
    cameraZoom.value = targetZoom;
    cameraX.value = viewport.width / 2 - baseX - worldX * fit * targetZoom;
    cameraY.value = viewport.height / 2 - baseY - worldY * fit * targetZoom;
  }, [baseX, baseY, fit, viewport.width, viewport.height, cameraX, cameraY, cameraZoom]);

  const calendarHighlight = useSharedValue(0);
  const calendarPoint = useSharedValue({ x: 0, y: 0 });
  const calendarReducedMotion = useReducedMotion();
  const calendarHighlightStyle = useAnimatedStyle(() => {
    // The ring follows the camera while it can be seen; hidden, it waits like the hit areas above.
    const seen = calendarHighlight.value > 0;
    const x = seen ? cameraX.value : hitX.value, y = seen ? cameraY.value : hitY.value, zoom = seen ? cameraZoom.value : hitZoom.value;
    return {
      left: baseX + x + calendarPoint.value.x * fit * zoom - 22,
      top: baseY + y + calendarPoint.value.y * fit * zoom - 22,
      opacity: calendarHighlight.value,
    };
  });
  useImperativeHandle(interactionRef,()=>({
    focusFairy:()=>{
      if (activeModeRef.current !== 'normal' || selectedFlower) return;
      const point = fairyRef.current?.getPosition();
      if (point) focusCoords(point.x, point.y, cameraZoom.value);
    },
    returnFromTreehouse:()=>{noteFairyUser();return fairyRef.current?.returnFromTreehouse()??false;},
    returnFromMailbox:()=>{noteFairyUser();return fairyRef.current?.returnFromMailbox()??false;},
    visitMailbox:()=>{noteFairyUser();return fairyRef.current?.visitMailbox()??false;},
    isMailboxBusy:()=>fairyRef.current?.isMailboxBusy()??false,
  }),[focusCoords,cameraZoom,selectedFlower]);

  const focusCalendarFlower = (flower: typeof placements[number]) => {
    // An Event flower not planted yet is planted from here: tap its lawn, then ✓.
    if (awaitsPlanting(flower)) { void startPlanting({ ...flower, flowerName: flower.flowerName || '' }); return; }
    const duration = calendarReducedMotion ? 0 : 500;
    cameraZoom.value = withTiming(1.8, { duration });
    cameraX.value = withTiming(viewport.width / 2 - baseX - flower.worldX * fit * 1.8, { duration });
    cameraY.value = withTiming(viewport.height / 2 - baseY - flower.worldY * fit * 1.8, { duration });
    calendarPoint.value = { x: flower.worldX, y: flower.worldY };
    calendarHighlight.value = .45;
    calendarHighlight.value = withTiming(0, { duration: calendarReducedMotion ? 400 : 1700 });
  };
  // Planting: the camera eases in until the flower's month lawn fills the view, and back out to
  // where it was once the flower is planted or the planting is left.
  const plantingCamera = useRef<{ x: number; y: number; zoom: number } | null>(null);
  useEffect(() => {
    if (viewport.width === 0 || viewport.height === 0 || fit <= 0) return;
    const duration = calendarReducedMotion ? 0 : 550;
    const glide = (x: number, y: number, zoom: number) => {
      cameraZoom.value = withTiming(zoom, { duration });
      cameraX.value = withTiming(x, { duration });
      cameraY.value = withTiming(y, { duration });
    };
    if (plantingMonth !== null) {
      if (!plantingCamera.current) plantingCamera.current = { x: cameraX.value, y: cameraY.value, zoom: cameraZoom.value };
      if (!onboardingActive()) {
        const b = monthLawnBounds(plantingMonth);
        const zoom = Math.max(1.2, Math.min(3, 0.72 * Math.min(viewport.width / ((b.maxX - b.minX) * fit), viewport.height / ((b.maxY - b.minY) * fit))));
        glide(viewport.width / 2 - baseX - (b.minX + b.maxX) / 2 * fit * zoom, viewport.height / 2 - baseY - (b.minY + b.maxY) / 2 * fit * zoom, zoom);
      }
    } else if (plantingCamera.current) {
      const back = plantingCamera.current;
      plantingCamera.current = null;
      if (!onboardingActive()) glide(back.x, back.y, back.zoom);
    }
  }, [plantingMonth, viewport.width, viewport.height, fit, baseX, baseY, calendarReducedMotion, cameraX, cameraY, cameraZoom]);

  const prevActiveModeRef = useRef(activeMode);
  useEffect(() => {
    const wasPlanting = prevActiveModeRef.current === 'planting';
    prevActiveModeRef.current = activeMode;
    if (wasPlanting && activeMode === 'normal' && searchParams.mode === 'plant') {
      router.setParams({ mode: undefined, flowerId: undefined });
    }
  }, [activeMode, searchParams.mode]);
  // A lawn with flowers was tapped: it glows where the finger touched, the camera leans towards
  // it, and Events opens as the lean finishes.
  const openLawnEvents = useCallback((month: number, worldX: number, worldY: number) => {
    const duration = calendarReducedMotion ? 0 : 380;
    const zoom = Math.min(3, cameraZoom.value * 1.25);
    calendarPoint.value = { x: worldX, y: worldY };
    calendarHighlight.value = .55;
    calendarHighlight.value = withTiming(0, { duration: calendarReducedMotion ? 300 : 900 });
    cameraZoom.value = withTiming(zoom, { duration });
    cameraX.value = withTiming(viewport.width / 2 - baseX - worldX * fit * zoom, { duration });
    cameraY.value = withTiming(viewport.height / 2 - baseY - worldY * fit * zoom, { duration });
    setTimeout(() => onOpenEventsRef.current?.(month), duration + 40);
  }, [calendarReducedMotion, cameraZoom, cameraX, cameraY, calendarPoint, calendarHighlight, viewport.width, viewport.height, baseX, baseY, fit]);
  // Another month's lawn: a small note says whose land it is, then goes by itself.
  const [lawnNote, setLawnNote] = useState<{ key: number; month: number } | null>(null);
  // A tapped pet's ring menu (critters/PetRingMenu.tsx): it sits where it was until it closes.
  const gardenPets = useRef<GardenPetsHandle | null>(null);
  const [petRing, setPetRing] = useState<(PetSpot & { id: 'puppy' | 'maltese'; settle: number }) | null>(null);
  const petRingRef = useRef(petRing); petRingRef.current = petRing;
  // The camera walks up to a tapped pet (petCloseUp), nearer still while it is dressed, and back to where it was once the
  // menu closes, unless it was moved meanwhile (then `petCamera` is empty). It goes by cameraApi.animateTo: the Garden's edge clamp would
  // stop three separate timings. `from`: where the owner was looking; `to`: where the walk left the camera.
  const petCamera = useRef<{ from: { x: number; y: number; zoom: number }; to: { x: number; y: number; zoom: number }; pet: PetHit } | null>(null);
  const petReturn = useRef<{ x: number; y: number; zoom: number; until: number } | null>(null);
  const approachPet = useCallback((pet: PetHit, nearness: PetNearness) => {
    if (fit <= 0) return;
    // Tapped again while the camera is still on its way back: the way back stays the same.
    const back = petReturn.current && Date.now() < petReturn.current.until ? petReturn.current : null, held = petCamera.current;
    const now = back ? { x: back.x, y: back.y, zoom: back.zoom } : { x: cameraX.value, y: cameraY.value, zoom: cameraZoom.value };
    const wanted = petCloseUp(pet, pet.size, nearness, { width: viewport.width, height: viewport.height, fit, baseX, baseY, zoom: (held?.to ?? now).zoom, limits: cameraApi.limits });
    const to = constrainGardenCamera(viewport.width, viewport.height, fit, baseX, baseY, wanted.x, wanted.y, wanted.zoom), scale = fit * to.zoom;
    petCamera.current = { from: held?.from ?? now, to: { x: to.x, y: to.y, zoom: to.zoom }, pet };
    void cameraApi.animateTo(to, PET_WALK_MS, true);
    setPetRing({ id: pet.id === 'maltese' ? 'maltese' : 'puppy', x: baseX + to.x + pet.x * scale, y: baseY + to.y + pet.y * scale, body: pet.size * scale,
      settle: reducedCameraMotion ? 120 : PET_WALK_MS * 0.85 });
  }, [fit, baseX, baseY, viewport.width, viewport.height, cameraX, cameraY, cameraZoom, cameraApi, reducedCameraMotion]);
  const nearPetToDress = useCallback(() => { if (petCamera.current) approachPet(petCamera.current.pet, 'dress'); }, [approachPet]);
  const closePetRing = useCallback(() => {
    if (petRingRef.current) gardenPets.current?.release(petRingRef.current.id);
    setPetRing(null);
    const walked = petCamera.current;
    petCamera.current = null;
    if (!walked) return;
    petReturn.current = { ...walked.from, until: Date.now() + PET_WALK_MS };
    void cameraApi.animateTo(walked.from, PET_WALK_MS, true);
  }, [cameraApi]);
  // The Garden's size changed (a turned phone): its camera is back at the whole view, and the menu's place is gone.
  useEffect(() => { petCamera.current = null; closePetRing(); }, [cameraResets, closePetRing]);
  useEffect(() => {
    if (!petRing || (worldActive && activeMode === 'normal' && !selectedFlower)) return;
    if (activeMode !== 'normal' || selectedFlower) petCamera.current = null; // those move the camera themselves
    closePetRing();
  }, [petRing, worldActive, activeMode, selectedFlower, closePetRing]);
  const lawnNoteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showLawnNote = useCallback((month: number) => {
    setLawnNote(previous => ({ key: (previous?.key ?? 0) + 1, month }));
    if (lawnNoteTimer.current) clearTimeout(lawnNoteTimer.current);
    lawnNoteTimer.current = setTimeout(() => setLawnNote(null), LAWN_NOTE_MS);
  }, []);
  useEffect(() => () => { if (lawnNoteTimer.current) clearTimeout(lawnNoteTimer.current); }, []);
  const focusCalMonth = useCallback((month: number) => {
    if (fit <= 0) return;
    const centroid = getCalibratedCentroid(month, plantingCalibrationMap, calibrationLayout);
    focusCoords(centroid.x, centroid.y, 2.0);
  }, [fit, plantingCalibrationMap, calibrationLayout, focusCoords]);

  useEffect(() => {
    if (readOnly || (!searchParams.mode && !searchParams.calMode)) {
      handledParamRef.current = null;
      return;
    }
    const paramKey = `${searchParams.mode || ''}-${searchParams.flowerId || ''}-${searchParams.calMode || ''}`;
    if (handledParamRef.current === paramKey) return;
    handledParamRef.current = paramKey;

    if (searchParams.calMode === 'planting-regions' || searchParams.mode === 'calibrate') {
      setPreviewMode(false);
      setCalibrationMode('planting-regions');
      if (searchParams.subMode === 'mask-paint') {
        setCalSubMode('mask-paint');
      } else {
        setCalSubMode('transform');
      }
      focusCalMonth(1);
    } else if (searchParams.mode === 'plant' && searchParams.flowerId) {
      const monthNum = parseInt(searchParams.month || '1', 10);
      startPlanting({
        flowerId: searchParams.flowerId,
        journalEntryId: searchParams.journalEntryId,
        plantedDate: searchParams.plantedDate,
        month: monthNum,
        flowerName: searchParams.flowerName || 'pink',
        speciesCode: searchParams.speciesCode,
        mood: searchParams.mood,
      });
      if (!onboardingActive()) {
        const c = getApprovedMonthCentroid(monthNum);
        focusCoords(c.x, c.y);
      }
      setPreviewMode(true);
    } else if (searchParams.mode === 'focus') {
      // A planted flower never moves; this only brings it into view.
      const flower = placements.find((p) => p.flowerId === searchParams.flowerId || p.id === searchParams.flowerId);
      if (flower) focusCoords(flower.worldX, flower.worldY);
      else handledParamRef.current = ''; // Try again once the Garden has loaded it.
    }
  }, [readOnly, searchParams, placements, startPlanting, focusCoords, focusCalMonth]);

  const handleCalibrationNudge = useCallback((field: keyof MonthRegionCalibration, delta: number) => {
    setPlantingCalibrationMap((prev) => {
      const current = prev[selectedCalMonth] || PLANTING_REGION_CALIBRATION[selectedCalMonth];
      const updated = {
        ...current,
        [field]: Number(((current[field] as number) + delta).toFixed(4)),
      };
      return {
        ...prev,
        [selectedCalMonth]: updated,
      };
    });
  }, [selectedCalMonth]);

  const handleResetSelectedMonth = useCallback(() => {
    setPlantingCalibrationMap((prev) => ({
      ...prev,
      [selectedCalMonth]: { ...PLANTING_REGION_CALIBRATION[selectedCalMonth] },
    }));
  }, [selectedCalMonth]);

  const handleResetAllMonths = useCallback(() => {
    resetCalibrationStorage();
    setPlantingCalibrationMap({ ...PLANTING_REGION_CALIBRATION });
  }, []);

  const handleSaveCalibration = useCallback(() => {
    saveCalibrationToStorage(plantingCalibrationMap);
  }, [plantingCalibrationMap]);

  useEffect(() => {
    if (calibrationMode === 'planting-regions') {
      const refinement = loadMonthMaskRefinement(selectedCalMonth);
      setMaskHistory(createMaskEditHistory(refinement));
      setBrushCursor(null);
      moveMaskDragRef.current = null;
      setIsMovingMask(false);
    }
  }, [selectedCalMonth, calibrationMode]);

  const handleUndoMask = useCallback(() => {
    setMaskHistory(undoMaskEdit);
    setBrushCursor(null);
  }, []);

  const handleRedoMask = useCallback(() => {
    setMaskHistory(redoMaskEdit);
    setBrushCursor(null);
  }, []);

  const handleClearUnsavedMask = useCallback(() => {
    const refinement = loadMonthMaskRefinement(selectedCalMonth);
    setMaskHistory(createMaskEditHistory(refinement));
    setBrushCursor(null);
  }, [selectedCalMonth]);

  const handleResetMaskToLockedBase = useCallback(() => {
    setMaskHistory(resetMaskEditToLockedBase);
    setBrushCursor(null);
  }, []);

  const handleCancelMaskEdit = useCallback(() => {
    const refinement = loadMonthMaskRefinement(selectedCalMonth);
    setMaskHistory(createMaskEditHistory(refinement));
    setBrushCursor(null);
    setCalSubMode('transform');
  }, [selectedCalMonth]);

  const handleSaveMask = useCallback(() => {
    const cal =
      plantingCalibrationMap[selectedCalMonth] ||
      PLANTING_REGION_CALIBRATION[selectedCalMonth];
    const land = getParentLand(cal.parentLandAsset, calibrationLayout);
    saveMonthMaskRefinement(
      selectedCalMonth,
      paintStrokes,
      land.id,
      cal.parentLandAsset,
      maskOffset
    );
  }, [plantingCalibrationMap, selectedCalMonth, calibrationLayout, paintStrokes, maskOffset]);

  const handleMaskOffsetNudge = useCallback((axis: 'offsetX' | 'offsetY', amount: number) => {
    setMaskHistory((prev) => commitMaskEdit(prev, {
      ...prev.current, [axis]: prev.current[axis] + amount,
    }));
    setBrushCursor(null);
  }, []);

  const handleMaskInteractionMode = useCallback((mode: PaintInteractionMode) => {
    moveMaskDragRef.current = null;
    currentStrokePointsRef.current = [];
    setIsMovingMask(false);
    setBrushCursor(null);
    if (mode === 'move') setShowFinalMask(true);
    setPaintInteractionMode(mode);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && __DEV__) {
      (window as any).__plantingDebug = {
        setPaintTool,
        setPaintBrushSize,
        setPaintStrokes,
        setShowBaseMask,
        setShowAdditions,
        setShowErasures,
        setShowFinalMask,
        setUndoStack,
        setRedoStack,
        setSelectedCalMonth,
        focusCalMonth,
        focusCoords,
        getCamera: () => ({
          cameraX: cameraX.value,
          cameraY: cameraY.value,
          cameraZoom: cameraZoom.value,
          fit,
          baseX,
          baseY,
          viewport,
        }),
        paintStrokes,
        showErasures,
        showFinalMask,
        addStroke: (tool: MaskTool, radius: number, points: { x: number; y: number }[]) => {
          const stroke = createMaskStroke(tool, radius, points);
          setPaintStrokes((prev) => [...prev, stroke]);
        },
      };
    }
  }, [
    setPaintTool,
    setPaintBrushSize,
    setPaintStrokes,
    setShowBaseMask,
    setShowAdditions,
    setShowErasures,
    setShowFinalMask,
    setUndoStack,
    setRedoStack,
    setSelectedCalMonth,
    focusCalMonth,
    focusCoords,
    cameraX,
    cameraY,
    cameraZoom,
    fit,
    baseX,
    baseY,
    viewport,
    paintStrokes,
    showErasures,
    showFinalMask,
  ]);

  const handlePointerMove = useCallback(
    (e: any) => {
      if (
        !__DEV__ ||
        previewMode ||
        calibrationMode !== 'planting-regions' ||
        calSubMode !== 'mask-paint' ||
        paintInteractionMode !== 'paint'
      ) {
        setBrushCursor(null);
        return;
      }
      const nativeEvent = e.nativeEvent;
      if (!nativeEvent) return;
      const screenX = nativeEvent.locationX ?? nativeEvent.clientX;
      const screenY = nativeEvent.locationY ?? nativeEvent.clientY;
      if (screenX === undefined || screenY === undefined) return;
      const currentZoom = cameraZoom.value;
      const currentCamX = cameraX.value;
      const currentCamY = cameraY.value;
      const worldX = (screenX - baseX - currentCamX) / (fit * currentZoom);
      const worldY = (screenY - baseY - currentCamY) / (fit * currentZoom);
      const cal =
        plantingCalibrationMap[selectedCalMonth] ||
        PLANTING_REGION_CALIBRATION[selectedCalMonth];
      const land = getParentLand(cal.parentLandAsset, calibrationLayout);
      const landLocal = landLocalToRefinementLocal(
        worldToLandLocal(worldX, worldY, land), maskHistoryRef.current.current
      );
      setBrushCursor({
        lx: landLocal.x,
        ly: landLocal.y,
        radius: paintBrushSize / 2,
        tool: paintTool,
      });
    },
    [
      previewMode,
      calibrationMode,
      calSubMode,
      cameraZoom,
      cameraX,
      cameraY,
      baseX,
      baseY,
      fit,
      plantingCalibrationMap,
      selectedCalMonth,
      calibrationLayout,
      paintBrushSize,
      paintTool,
      paintInteractionMode,
    ]
  );

  const handleGardenTap = useCallback((screenX: number, screenY: number) => {
    // A friend's Garden (readOnly) still opens its flowers, so visitors can support them and leave
    // a message; planting, calibration and the Fairy stay with the owner.
    if (fit <= 0) return;
    if (selectedFlower) return;
    const currentZoom = cameraZoom.value;
    const currentCamX = cameraX.value;
    const currentCamY = cameraY.value;
    const worldX = (screenX - baseX - currentCamX) / (fit * currentZoom);
    const worldY = (screenY - baseY - currentCamY) / (fit * currentZoom);

    if (__DEV__ && !readOnly && perf.DebugUI && !previewMode && calibrationMode === 'planting-regions') {
      if (calSubMode === 'mask-paint') {
        return;
      }
      let closestMonth = selectedCalMonth;
      let closestDist = Infinity;
      for (let m = 1; m <= 12; m++) {
        const c = getCalibratedCentroid(m, plantingCalibrationMap, calibrationLayout);
        const d = Math.hypot(worldX - c.x, worldY - c.y);
        if (d < closestDist) {
          closestDist = d;
          closestMonth = m;
        }
      }
      if (closestDist < 160) {
        setSelectedCalMonth(closestMonth);
        return;
      }
    }

    if(perfFixtureRef.current)return;
    if (activeModeRef.current !== 'normal') {
      if (readOnly) return;
      // A tap anywhere keeps planting on: outside the glowing bed the banner says why and the flower
      // (with its Event) waits. Only Cancel leaves planting, so nothing is dropped by a stray tap.
      updatePreview(worldX, worldY);
    } else {
      teaAsked.current = false;
      // A pet (drawn over the flowers) answers first: its ring menu opens beside it. A little
      // grace around its body keeps it easy to tap on a phone.
      // The dogs in their house (rain, or night): a tap on it, or on the bubble over it, looks in on them, asleep.
      if (!readOnly && dogHouse.get().phase === 'inside') {
        const house = dogHouse.placement(), w = DOG_HOUSE_WIDTH * house.scale, h = DOG_HOUSE_HEIGHT * house.scale;
        const on = (box: { x: number; y: number; w: number; h: number }) => worldX >= box.x && worldX <= box.x + box.w && worldY >= box.y && worldY <= box.y + box.h;
        if (on({ x: house.x, y: house.y, w, h }) || on(dogBubbleBox(house))) { setDogsAsleep(true); return; }
      }
      const pet = readOnly ? null : gardenPets.current?.petAt({ x: worldX, y: worldY }, 14 / (fit * currentZoom));
      if (pet) {
        gardenPets.current?.hold(pet.id);
        const doing = fairyRef.current?.getState();
        const aside = doing === 'idle' || doing === 'walking' ? stepAside(fairyRef.current!.getPosition(), pet, FAIRY_POINTS, doing === 'walking') : null;
        if (aside) fairyRef.current?.move(aside);
        approachPet(pet, 'ring');
        return;
      }
      // The lamb answers a tap with a play head-butt.
      if (!readOnly && gardenPets.current?.poke({ x: worldX, y: worldY }, 10 / (fit * currentZoom))) return;
      const currentPlacements = placementsRef.current;
      let hitFlower: FlowerPlacementRecord | null = useMonthlyGrowth?hitCluster(currentPlacements,worldX,worldY):null;
      for (let i = currentPlacements.length - 1; !useMonthlyGrowth && i >= 0; i--) {
        const p = currentPlacements[i];
        const def = getFlowerPlacementDefinition(p.flowerName);
        const hitCenterY = p.worldY - def.visualHeight * 0.35;
        const dx = worldX - p.worldX;
        const dy = worldY - hitCenterY;
        if (dx * dx + dy * dy <= def.hitboxRadius * def.hitboxRadius) {
          hitFlower = p;
          break;
        }
      }
      if (hitFlower) {
        openFlowerDetail(hitFlower);
        return;
      }
      if (readOnly) return;
      // Placement and flower details own taps before any Fairy destination.
      if (enableFairyWalk && fairyRef.current?.isMailboxBusy()) return;
      // A place she goes (landmarks first), else a lawn with flowers (which opens its Events and
      // leaves her be), else a spot on the paths.
      const at = { x: worldX, y: worldY };
      if (enableFairyWalk && hitsMailbox(at, treehousePlacement)) { tapMailbox.current(); return; }
      if (enableFairyWalk && hitsTreehouse(at, treehousePlacement)) { tapTreehouse.current(); return; }
      const destination = !enableFairyWalk ? null
        : hitsSwing(at, swingPlacement) ? () => fairyRef.current?.visitSwing()
        : hitsTeaArea(at, teaSetPlacement) ? () => tapTea.current()
        : hitsMoonBed(at, moonBedPlacement) ? () => fairyRef.current?.visitMoonBed()
        : null;
      if (!destination && monthLawnOpensEvents && onOpenEventsRef.current) {
        const month = monthLawnAt(worldX, worldY);
        if (month !== null) {
          if (month === new Date().getMonth() + 1) openLawnEvents(month, worldX, worldY); else showLawnNote(month);
          return;
        }
      }
      const lawn = !destination && !monthLawnOpensEvents && onOpenEventsRef.current ? plantedLawnAt(placementsRef.current, worldX, worldY) : null;
      if (lawn !== null) { openLawnEvents(lawn, worldX, worldY); return; }
      if (enableFairyWalk) noteFairyUser();
      if (enableFairyWalk && !readOnly) noteFairyInteraction();
      if (destination) { destination(); return; }
      if (enableFairyWalk) {
        const accepted = fairyRef.current?.move({ x: worldX, y: worldY });
        if (accepted && Platform.OS === 'web') canvasRef.current?.redraw();
      }
    }
  }, [readOnly, selectedFlower, fit, baseX, baseY, cameraZoom, cameraX, cameraY, updatePreview, openFlowerDetail, cancelPlacement, openLawnEvents, approachPet, showLawnNote, monthLawnOpensEvents, previewMode, calibrationMode, calSubMode, selectedCalMonth, plantingCalibrationMap, calibrationLayout, useMonthlyGrowth, enableFairyWalk, swingPlacement, moonBedPlacement, teaSetPlacement, treehousePlacement]);

  const startMaskPos = useRef({ localX: 0, localY: 0 });

  const maskPan = useMemo(() => {
    return Gesture.Pan()
      .maxPointers(1)
      .runOnJS(true)
      .onStart(() => {
        const cal =
          plantingCalibrationMap[selectedCalMonth] ||
          PLANTING_REGION_CALIBRATION[selectedCalMonth];
        startMaskPos.current = { localX: cal.localX, localY: cal.localY };
      })
      .onUpdate((event) => {
        const currentZoom = cameraZoom.value;
        const cal =
          plantingCalibrationMap[selectedCalMonth] ||
          PLANTING_REGION_CALIBRATION[selectedCalMonth];
        const land = getParentLand(cal.parentLandAsset, calibrationLayout);
        const rotRad = (land.rotation * Math.PI) / 180;
        const dxW = event.translationX / (fit * currentZoom);
        const dyW = event.translationY / (fit * currentZoom);
        const cos = Math.cos(rotRad);
        const sin = Math.sin(rotRad);
        const dxL = dxW * cos + dyW * sin;
        const dyL = -dxW * sin + dyW * cos;
        setPlantingCalibrationMap((prev) => {
          const cur =
            prev[selectedCalMonth] || PLANTING_REGION_CALIBRATION[selectedCalMonth];
          return {
            ...prev,
            [selectedCalMonth]: {
              ...cur,
              localX: Number((startMaskPos.current.localX + dxL).toFixed(2)),
              localY: Number((startMaskPos.current.localY + dyL).toFixed(2)),
            },
          };
        });
      });
  }, [selectedCalMonth, plantingCalibrationMap, calibrationLayout, fit, cameraZoom]);

  const paintPan = useMemo(() => {
    return Gesture.Pan()
      .maxPointers(1)
      .minDistance(0)
      .runOnJS(true)
      .onStart((event) => {
        const currentZoom = cameraZoom.value;
        const currentCamX = cameraX.value;
        const currentCamY = cameraY.value;
        const worldX = (event.x - baseX - currentCamX) / (fit * currentZoom);
        const worldY = (event.y - baseY - currentCamY) / (fit * currentZoom);
        const cal =
          plantingCalibrationMap[selectedCalMonth] ||
          PLANTING_REGION_CALIBRATION[selectedCalMonth];
        const land = getParentLand(cal.parentLandAsset, calibrationLayout);
        const landLocal = landLocalToRefinementLocal(
          worldToLandLocal(worldX, worldY, land), maskHistoryRef.current.current
        );

        currentStrokePointsRef.current = [{ x: landLocal.x, y: landLocal.y }];
        const newStroke = createMaskStroke(
          paintTool,
          paintBrushSize / 2,
          currentStrokePointsRef.current
        );
        setMaskHistory((prev) => commitMaskEdit(prev, {
          ...prev.current, strokes: [...prev.current.strokes, newStroke],
        }));
        setBrushCursor({
          lx: landLocal.x,
          ly: landLocal.y,
          radius: paintBrushSize / 2,
          tool: paintTool,
        });
      })
      .onUpdate((event) => {
        const currentZoom = cameraZoom.value;
        const currentCamX = cameraX.value;
        const currentCamY = cameraY.value;
        const worldX = (event.x - baseX - currentCamX) / (fit * currentZoom);
        const worldY = (event.y - baseY - currentCamY) / (fit * currentZoom);
        const cal =
          plantingCalibrationMap[selectedCalMonth] ||
          PLANTING_REGION_CALIBRATION[selectedCalMonth];
        const land = getParentLand(cal.parentLandAsset, calibrationLayout);
        const landLocal = landLocalToRefinementLocal(
          worldToLandLocal(worldX, worldY, land), maskHistoryRef.current.current
        );

        setBrushCursor({
          lx: landLocal.x,
          ly: landLocal.y,
          radius: paintBrushSize / 2,
          tool: paintTool,
        });

        const pts = currentStrokePointsRef.current;
        if (pts.length === 0) return;
        const lastPt = pts[pts.length - 1];
        const dx = landLocal.x - lastPt.x;
        const dy = landLocal.y - lastPt.y;
        if (dx * dx + dy * dy >= 4) {
          pts.push({ x: landLocal.x, y: landLocal.y });
          const updatedStroke = createMaskStroke(paintTool, paintBrushSize / 2, pts);
          setPaintStrokes((prev) => [...prev.slice(0, -1), updatedStroke]);
        }
      })
      .onEnd(() => {
        currentStrokePointsRef.current = [];
        setBrushCursor(null);
      })
      .onFinalize(() => {
        currentStrokePointsRef.current = [];
        setBrushCursor(null);
      });
  }, [
    baseX,
    baseY,
    fit,
    cameraZoom,
    cameraX,
    cameraY,
    plantingCalibrationMap,
    selectedCalMonth,
    calibrationLayout,
    paintTool,
    paintBrushSize,
  ]);

  const moveMaskPan = useMemo(() => {
    const pointerInLand = (x: number, y: number) => {
      const cal = plantingCalibrationMap[selectedCalMonth] || PLANTING_REGION_CALIBRATION[selectedCalMonth];
      const land = getParentLand(cal.parentLandAsset, calibrationLayout);
      return worldToLandLocal(
        (x - baseX - cameraX.value) / (fit * cameraZoom.value),
        (y - baseY - cameraY.value) / (fit * cameraZoom.value), land
      );
    };
    return Gesture.Pan()
      .maxPointers(1)
      .minDistance(0)
      .runOnJS(true)
      .onBegin((event) => {
        moveMaskDragRef.current = null;
        const pointer = pointerInLand(event.x, event.y);
        const start = maskHistoryRef.current.current;
        const cal = plantingCalibrationMap[selectedCalMonth] || PLANTING_REGION_CALIBRATION[selectedCalMonth];
        // Begin only on the actual final silhouette, including adds and holes.
        if (!isPointInRefinedMaskLandLocal(selectedCalMonth, pointer.x, pointer.y,
          start.strokes, cal, MONTH_REGION_METAS[selectedCalMonth], start)) return;
        moveMaskDragRef.current = { start, pointer, committed: false };
        setIsMovingMask(true);
        setBrushCursor(null);
      })
      .onUpdate((event) => {
        const drag = moveMaskDragRef.current;
        if (!drag) return;
        const pointer = pointerInLand(event.x, event.y);
        const dx = pointer.x - drag.pointer.x;
        const dy = pointer.y - drag.pointer.y;
        if (!drag.committed && dx === 0 && dy === 0) return;
        const current = {
          ...drag.start, offsetX: drag.start.offsetX + dx, offsetY: drag.start.offsetY + dy,
        };
        const firstUpdate = !drag.committed;
        drag.committed = true;
        setMaskHistory((prev) => firstUpdate ? commitMaskEdit(prev, current) : { ...prev, current });
      })
      .onFinalize(() => {
        moveMaskDragRef.current = null;
        setIsMovingMask(false);
      });
  }, [baseX, baseY, fit, cameraX, cameraY, cameraZoom,
    plantingCalibrationMap, selectedCalMonth, calibrationLayout]);

  const cameraGesture = useMemo(() => {
    const pan = Gesture.Pan()
      .maxPointers(1)
      .onStart(() => {
        cancelAnimation(cameraProgress); cancelAnimation(cameraX); cancelAnimation(cameraY); cancelAnimation(cameraZoom);
        startX.value = cameraX.value;
        startY.value = cameraY.value;
        panning.value = true;
      })
      .onUpdate((event) => {
        const next = constrainGardenCamera(viewport.width, viewport.height, fit, baseX, baseY,
          startX.value + event.translationX, startY.value + event.translationY, cameraZoom.value);
        cameraX.value = next.x;
        cameraY.value = next.y;
      })
      .onFinalize(() => { panning.value = false; });
    const pinch = Gesture.Pinch()
      .onStart((event) => {
        cancelAnimation(cameraProgress); cancelAnimation(cameraX); cancelAnimation(cameraY); cancelAnimation(cameraZoom);
        startZoom.value = cameraZoom.value;
        startX.value = cameraX.value;
        startY.value = cameraY.value;
        focalWorldX.value = (event.focalX - baseX - startX.value) / (fit * startZoom.value);
        focalWorldY.value = (event.focalY - baseY - startY.value) / (fit * startZoom.value);
        pinching.value = true;
      })
      .onUpdate((event) => {
        const nextZoom = constrainGardenCamera(viewport.width, viewport.height, fit, baseX, baseY, 0, 0, startZoom.value * event.scale).zoom;
        cameraZoom.value = nextZoom;
        const next = constrainGardenCamera(viewport.width, viewport.height, fit, baseX, baseY,
          event.focalX - baseX - focalWorldX.value * fit * nextZoom,
          event.focalY - baseY - focalWorldY.value * fit * nextZoom, nextZoom);
        cameraX.value = next.x;
        cameraY.value = next.y;
      })
      .onFinalize(() => { pinching.value = false; });
    const tap = Gesture.Tap()
      .enabled(!((enableFairyWalk || readOnly || activeMode !== 'normal') && Platform.OS === 'web'))
      .maxDuration(250)
      .runOnJS(true)
      .onEnd((event) => {
        handleGardenTap(event.x, event.y);
      });
    const isPlantingCal = __DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'planting-regions';
    let effectivePan = pan;
    if (isPlantingCal) {
      if (calSubMode === 'mask-paint') {
        if (paintInteractionMode === 'move') {
          // Keep the view stationary while a mask translation is being edited.
          return Gesture.Simultaneous(moveMaskPan, tap);
        }
        effectivePan = paintInteractionMode === 'paint' ? paintPan : pan;
      } else {
        effectivePan = calDragMode === 'region' ? maskPan : pan;
      }
    }
    return Gesture.Simultaneous(effectivePan, pinch, tap);
  }, [cameraProgress, baseX, baseY, fit, cameraX, cameraY, cameraZoom, focalWorldX, focalWorldY, panning, pinching,
    viewport.width, viewport.height, startX, startY, startZoom, handleGardenTap, enableFairyWalk, readOnly, activeMode, previewMode, calibrationMode, calSubMode, calDragMode, paintInteractionMode, maskPan, paintPan, moveMaskPan]);
  const resetView = useCallback(() => {
    const minimum = constrainGardenCamera(viewport.width, viewport.height, fit, baseX, baseY, 0, 0, 1).minimumZoom;
    cameraZoom.value = minimum;
    cameraX.value = viewport.width / 2 - baseX - (GARDEN_WORLD_BOUNDS.x + GARDEN_WORLD_BOUNDS.width / 2) * fit * minimum;
    cameraY.value = viewport.height / 2 - baseY - (GARDEN_WORLD_BOUNDS.y + GARDEN_WORLD_BOUNDS.height / 2) * fit * minimum;
  }, [viewport.width, viewport.height, fit, baseX, baseY, cameraX, cameraY, cameraZoom]);

  const focusImpactView = useCallback(() => {
    if (viewport.width === 0 || viewport.height === 0 || fit <= 0) return;
    const targetZoom = 2.6;
    const targetX = 1040;
    const targetY = 240;
    cameraZoom.value = targetZoom;
    cameraX.value = viewport.width / 2 - baseX - targetX * fit * targetZoom;
    cameraY.value = viewport.height * 0.38 - baseY - targetY * fit * targetZoom;
  }, [baseX, baseY, fit, viewport.width, viewport.height, cameraX, cameraY, cameraZoom]);

  // Camera-only framing keeps the bridge above its numeric editor.
  const focusBridge = () => {
    if (fit <= 0) return;
    const zoom = Math.min(maximumCameraZoom, viewport.width * 0.9 / (fit * 800), viewport.height * 0.48 / (fit * 700));
    cameraZoom.value = zoom;
    cameraX.value = viewport.width / 2 - baseX - bridgePlacement.x * fit * zoom;
    cameraY.value = viewport.height * 0.27 - baseY - bridgePlacement.y * fit * zoom;
  };

  const focusWaterTopView = useCallback(() => {
    if (viewport.width === 0 || viewport.height === 0 || fit <= 0) return;
    // Fit the complete raw image above the calibration panel, including y < 0.
    // Camera only: approved world placement stays unchanged.
    const p = INITIAL_WATER_TOP_PLACEMENT;
    const targetZoom = Math.min(3, viewport.width * 0.9 / (fit * 530), viewport.height * 0.42 / (fit * 360));
    const targetX = p.x + 1536 * p.scale / 2;
    const targetY = p.y + 1024 * p.scale / 2;
    cameraZoom.value = targetZoom;
    cameraX.value = viewport.width / 2 - baseX - targetX * fit * targetZoom;
    cameraY.value = viewport.height * 0.25 - baseY - targetY * fit * targetZoom;
  }, [baseX, baseY, fit, viewport.width, viewport.height, cameraX, cameraY, cameraZoom]);

  useEffect(() => {
    if (calibrationMode === 'impact') {
      focusImpactView();
    } else if (calibrationMode === 'water-top') {
      focusWaterTopView();
    } else if (calibrationMode === 'planting-regions' && viewport.width > 0 && fit > 0) {
      focusCalMonth(selectedCalMonth);
    }
  }, [calibrationMode, focusImpactView, focusWaterTopView, focusCalMonth, selectedCalMonth, viewport.width, fit]);

  const handleDoneImpactCalibration = useCallback(() => {
    setCalibrationMode('land');
    setPreviewMode(true);
    resetView();
  }, [resetView]);

  // The bed the flower may be planted in shows whenever planting is on (not only in DEV). By day it lies on the
  // land under the flowers; at night it is drawn after the night grade, like the lanterns, so it still reads as gold.
  const plantingOverlay = <GardenProfile name="Planting overlays" enabled={perf.DebugUI || (activeMode !== 'normal' && Boolean(targetFlower))}><PlantingRegionOverlay
      screenScale={maskScreenScale}
      highlightedMonth={activeMode !== 'normal' && targetFlower ? targetFlower.month : null}
      showAllRegions={showDevPlantingRegions}
      isCalibrating={__DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'planting-regions'}
      calibrationMap={plantingCalibrationMap}
      selectedMonth={selectedCalMonth}
      displayMode={calDisplayMode}
      opacity={calSubMode === 'mask-paint' ? paintOpacity : calOpacity}
      showLandBounds={showLandBounds}
      layout={calibrationLayout}
      isPaintingMask={__DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'planting-regions' && calSubMode === 'mask-paint'}
      paintingMonth={selectedCalMonth}
      activeStrokes={paintStrokes}
      activeOffset={maskOffset}
      brushCursor={brushCursor}
      showBaseMask={showBaseMask}
      showAdditions={showAdditions}
      showErasures={showErasures}
      showFinalMask={showFinalMask}
    /></GardenProfile>;
  const isWaterTopCalibrating = __DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'water-top';
  const topWaterShowWater = true;
  const topWaterShowCliff = !isWaterTopCalibrating || (waterTopPreset !== 'water-only');
  const topWaterShowBank = !isWaterTopCalibrating || (waterTopFrontBankEnabled || waterTopPreset === 'bank' || waterTopPreset === 'all');
  const waterfallVisible = !isWaterTopCalibrating || (waterTopPreset === 'waterfall' || waterTopPreset === 'all');
  const impactFoamEffective = foamVisible && (!isWaterTopCalibrating || waterTopPreset === 'all');

  return (
    <View
      ref={sceneElement}
      testID="garden-scene"
      style={styles.scene}
      // Web Fairy taps should not expire with the shared camera gesture's
      // 250ms timer. Only canvas presses qualify; controls, drags and pinches do not.
      onPointerDown={(event) => {
        // A friend's Garden (readOnly) and active planting mode use the same path on web.
        if (!(enableFairyWalk || readOnly || (typeof activeModeRef !== 'undefined' && activeModeRef.current !== 'normal')) || Platform.OS !== 'web') return;
        const e = event.nativeEvent;
        fairyPress.current = e.isPrimary && e.button === 0 &&
          (event.target as unknown as { tagName?: string }).tagName === 'CANVAS'
          ? { x: e.clientX, y: e.clientY, pointerId: e.pointerId } : null;
      }}
      onPointerUp={(event) => {
        const press = fairyPress.current;
        fairyPress.current = null;
        const e = event.nativeEvent;
        if (!press || press.pointerId !== e.pointerId || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) return;
        const bounds = (event.currentTarget as unknown as { getBoundingClientRect: () => { left: number; top: number } }).getBoundingClientRect();
        handleGardenTap(e.clientX - bounds.left, e.clientY - bounds.top);
      }}
      onPointerCancel={() => { fairyPress.current = null; }}
      onPointerMove={(event) => {
        const press = fairyPress.current;
        if (press && Math.hypot(event.nativeEvent.clientX - press.x, event.nativeEvent.clientY - press.y) > 8) fairyPress.current = null;
        handlePointerMove(event);
        if (!enableFairyWalk || !fairyDebug || fit <= 0) return;
        const e = event.nativeEvent;
        const element = event.currentTarget as unknown as { getBoundingClientRect?: () => { left: number; top: number } };
        const bounds = element.getBoundingClientRect?.();
        const px = bounds ? e.clientX - bounds.left : e.offsetX;
        const py = bounds ? e.clientY - bounds.top : e.offsetY;
        fairyRef.current?.pointer({ x: (px - baseX - cameraX.value) / (fit * cameraZoom.value),
          y: (py - baseY - cameraY.value) / (fit * cameraZoom.value) });
      }}
      onLayout={({ nativeEvent: { layout } }) => {
        // Preserve camera framing through hidden stack screens' zero layouts.
        if (layout.width > 0 && layout.height > 0) setViewport({ width: layout.width, height: layout.height });
      }}
    >
      {planting.detailError ? <Text accessibilityRole="alert" style={{ position: "absolute", bottom: 90, left: 16, right: 16, zIndex: 30, backgroundColor: "white", padding: 12 }}>{planting.detailError}</Text> : null}
      {/* Direct Waterfall gestures remain disabled while the stable numeric editor is active. */}
      {fit > 0 && (
        <GestureDetector gesture={cameraGesture}>
        <Canvas ref={canvasRef} style={styles.scene} active={worldActive} covered={gardenActive && foreground && overlayPaused} loadStore={loadStore}>
          {/* One decode per image for this Garden only (gardenImageScope.tsx). */}
          <GardenImageScope>
          <GardenLandResources loadStore={loadStore}>
          <PlantingProvider value={drawnPlanting}>
          <SnowProvider value={weatherShown.snow > 0 ? weatherLook : null}>
          {/* While the weather can change on screen, this layer must stay put: adding or removing it mid-session
              dropped the islands' static snapshot on web (the land vanished until reload). */}
          <FeelingsStage active={worldActive} graded={sceneGraded} night={nightAmount} width={viewport.width} height={viewport.height}
            fit={fit} baseX={baseX} baseY={baseY} camera={feelingCamera} busy={feelingBusy}>
          <Group layer={sceneGraded ? <Paint><ColorMatrix matrix={sceneMatrix} /></Paint> : undefined}>
          {/* Shared camera only. Neither sibling inherits an individual land transform. */}
          <Group transform={cameraTransform}>
            {/* 1. Solid fallback, only while the water field is not drawn: the field fills this same rectangle opaquely
                (and draws its own backdrop while its textures load), so drawing both repainted the whole screen twice. */}
            {!(perf.Water && waterBaseVisible && calmBaseImage) && <Rect x={-2400} y={-2400} width={7200} height={6600} color={GARDEN_WATER_COLOR} />}

            {/* 2. Calm water base */}
            {perf.Water && waterBaseVisible && calmBaseImage && (
              <GardenProfile name="Water field" enabled={perf.Water}><GardenWaterField flow={surfaceFlow} weather={waterWeather} image={calmBaseImage} active={worldActive && perf.WaterAnimation} animated={waterRipplesVisible && perf.WaterAnimation} /></GardenProfile>
            )}

            {/* The water field also draws the submerged stones: approved receiving-water floor/contact, below fish and all terrain. */}
          </Group>
          {perf.Water && waterBaseVisible && perf.Land && shoreRun}
          <Group transform={cameraTransform}>
            {/* 3. Fish (below ripples & surface disturbance) */}
            <GardenProfile name="Fish" enabled={perf.Fish}><FishLayer
              active={worldActive && perf.WaterAnimation}
              enabled={fishVisible}
              opacity={0.84}
              density={fishDensity}
              motionPreset={fishMotionPreset}
            /></GardenProfile>

            {/* 4. Surface ripples */}
            <GardenProfile name="Surface ripples" enabled={perf.Water}><SurfaceRippleLayer
              flow={surfaceFlow}
              softWorldEdges
              active={worldActive && perf.WaterAnimation}
              enabled={waterRipplesVisible}
              opacity={waterRippleOpacity}
            /></GardenProfile>

            {/* Sparse floating petals sit on the surface, below lotus and terrain. */}
            {perf.Water && waterBaseVisible && <FloatingPetalLayer flow={surfaceFlow} fit={fit} zoom={petalZoom} impactPlacement={waterfallImpactPlacement} />}

            {/* 5. Waterfall Impact Underlay (disturbed turquoise water & wake, above fish/ripples, below lotus/land/landmarks) */}
            <GardenProfile name="Impact underlay" enabled={perf.Waterfall}><WaterfallImpactUnderlay
              strength={__DEV__ ? impactWaterStrength : 1.0}
              active={worldActive && perf.WaterAnimation}
              enabled={foamVisible && waterfallVersion === 'legacy'}
              opacity={1.0}
              placement={waterfallImpactPlacement}
              onRuntimeStrength={__DEV__ ? setRuntimeUnderlayStrength : undefined}
            /></GardenProfile>
            {__DEV__ && underlayDebugMode === 'current-z' && (
              <WaterfallImpactDebugShape placement={waterfallImpactPlacement} />
            )}

          </Group>
          {/* Continuous outer cliffs; original water and landmarks are retained. */}
          {perf.Land && outerBasinRun}
          <Group transform={cameraTransform}>
            {/* 6. Lotus */}
            <GardenProfile name="Lotus" enabled={perf.Lotus}><LotusLayer
              onOccluder={registerLotusOccluder}
              flow={surfaceFlow}
              active={worldActive && perf.WaterAnimation}
              visible={lotusVisible}
              opacity={1.0}
              mode={perf.WaterAnimation?lotusMode:'static'}
            /></GardenProfile>


            {/* V2 is one independent terrain; islands and treehouse occlude it naturally. */}
            {perf.Waterfall && showLandmarks && waterfallVersion === 'v2' && (
              <WaterfallV2Entity active={worldActive && perf.WaterAnimation} animated={topWaterMotionMode === 'animate' && perf.WaterAnimation} />
            )}
          </Group>
          {/* 7. LandLayer */}
          {landRun}
          <Group transform={cameraTransform}>
            {/* Month Planting Region Overlay (by day; at night it is drawn after the night grade, below). */}
            {nightLighting.active ? null : plantingOverlay}

          </Group>
          {infrastructureRun}
          <Group transform={cameraTransform}>
            {/* 8. Reference overlay when enabled */}
            {__DEV__ && (waterfallFocus ? waterfallReferenceOpacity : referenceOpacity) > 0 && (
              <GardenReferenceLayer opacity={waterfallFocus ? waterfallReferenceOpacity : referenceOpacity} />
            )}
          </Group>
          <Group transform={cameraTransform}>
            {showLandmarks && (
              <LandmarkLayer fairyOnMoonBed={fairyOnMoonBed} fairyOnSwing={fairyOnSwing} fairyInTreehouse={fairyInTreehouse} renderPass="motion"
                landmarksVisible={perf.Landmarks}
                waterEnabled={perf.Water}
                waterAnimationEnabled={perf.WaterAnimation}
                landmarkAnimationEnabled={worldActive && perf.LandmarkAnimation}
                waterfallVersion={waterfallVersion}
                showDiagnostics={__DEV__ && perf.DebugUI && !previewMode && !waterfallFocus && showDiagnostics}
                showBounds={__DEV__ && perf.DebugUI && !previewMode && !waterfallFocus && calibrationMode !== 'land' && calibrationMode !== 'impact' && calibrationMode !== 'water-top'}
                waterfallImpactPlacement={waterfallImpactPlacement}
                impactFoamEnabled={impactFoamEffective && perf.Waterfall}
                treehousePlacement={treehousePlacement}
                swingPlacement={swingPlacement}
                moonBedPlacement={moonBedPlacement}
                gardenArchPlacement={gardenArchPlacement}
                pavilionPlacement={pavilionPlacement}
                dogHousePlacement={dogHousePlacement}
                teaSetPlacement={teaSetPlacement}
                waterfallPlacement={waterfallPlacement}
                waterfallActive={worldActive && perf.WaterAnimation}
                moonBedIntegrationEnabled={moonBedIntegrationEnabled}
                moonBedShadowOpacity={moonBedShadowOpacity}
                treehouseLightingEnabled={worldTime.isTreehouseLightingTime}
                swingLightingEnabled={worldTime.isTreehouseLightingTime}
                topWaterAssemblyEnabled={topWaterAssemblyEnabled}
                suppressLegacyWaterTop
                topWaterMotionMode={perf.WaterAnimation?topWaterMotionMode:'static'}
                waterTopPlacement={waterTopPlacement}
                topWaterShowWater={topWaterShowWater}
                topWaterShowCliff={topWaterShowCliff}
                topWaterShowBank={topWaterShowBank}
                waterfallVisible={waterfallVisible && perf.Waterfall}
                onDebugStatus={__DEV__ ? setTreehouseStatus : undefined}
              />
            )}
            {/* Ground and entrance slabs belong below the walking fairy. */}
            {infrastructureEnabled && showLandmarks && <GardenRoadApproachLayer />}
            {/* Lying snow on everything painted so far; later artwork carries its own (weather/SnowLayer.tsx). */}
            {weatherShown.snow > 0 && <SnowGroundCover look={weatherLook} cameraTransform={identityTransform} />}
            {/* Planted flowers & placement preview sit below the walking fairy, so PPL standing on a
                stone among them is never covered by the bloom behind her. The arch, pavilion and tea
                set (static-front pass) still draw above her. */}
            {!monthlySigns.editing && <MonthlySignLayer placements={monthlySigns.placements} />}
            <GardenProfile name="Flower foreground" enabled={perf.Flowers}><PlantedFlowerLayer depthPass={showLandmarks ? 'foreground' : 'all'} useMonthlyGrowth={useMonthlyGrowth} /></GardenProfile>
            {showLandmarks && <GardenCritters clock={surfaceFlow.seconds} active={worldActive && activeMode === 'normal'} pets={gardenPets} shelter={dogsNight || dogsShelterIn(weather.state)} fox={foxGarden ? foxToday : null} lamb={gardenLamb} lambMates={gardenLambMates} onFoxArrive={onFoxArrive} loadStore={loadStore} />}
            {/* In rain or snow the bluebird and the butterfly keep under cover. */}
            {showLandmarks && !weatherSheltering && <Bluebird clock={surfaceFlow.seconds} active={worldActive && activeMode === 'normal'} />}
            {showLandmarks && !weatherSheltering && <Butterfly clock={surfaceFlow.seconds} active={worldActive && activeMode === 'normal'} />}
            {enableFairyWalk && !readOnly && showLandmarks && <Letterwing placement={treehousePlacement} clock={surfaceFlow.seconds} unread={unreadMail} />}
          </Group>
          {enableFairyWalk && <Group transform={cameraTransform}>
            <GardenFairy motionClock={fairySeconds} onMailboxOpened={() => {
              onMailboxOpened?.();
            }} onTreehouseExited={() => {
              onTreehouseExited?.();
            }} onTreehouseEntered={() => {
              onTreehouseEntered?.();
            }} pixelsPerUnit={()=>fit*cameraZoom.value} onStateChange={setFairyState} ref={fairyRef} debug={fairyDebug} onStatus={setFairyStatus}
              active={worldActive && perf.Land && perf.Infrastructure && infrastructureEnabled && activeMode === 'normal' && !selectedFlower && previewMode}
              blocked={isGardenGroundBlocked} />
          </Group>}
          <Group transform={cameraTransform}>
            {showLandmarks && (
              <LandmarkLayer fairySeconds={fairySeconds} fairyAtTea={fairyState==='seatedAtTea'||fairyState==='drinkingTea'?fairyState:null} renderPass="static-front" dogHouseClock={readOnly ? undefined : surfaceFlow.seconds}
                behindTeaSet={<GardenProfile name="Flowers behind Tea Set" enabled={perf.Flowers}><PlantedFlowerLayer depthPass="behind-tea-set" useMonthlyGrowth={useMonthlyGrowth} /></GardenProfile>}
                landmarksVisible={perf.Landmarks}
                waterEnabled={perf.Water}
                waterAnimationEnabled={perf.WaterAnimation}
                landmarkAnimationEnabled={worldActive && perf.LandmarkAnimation}
                waterfallVersion={waterfallVersion}
                showDiagnostics={__DEV__ && perf.DebugUI && !previewMode && !waterfallFocus && showDiagnostics}
                showBounds={__DEV__ && perf.DebugUI && !previewMode && !waterfallFocus && calibrationMode !== 'land' && calibrationMode !== 'impact' && calibrationMode !== 'water-top'}
                waterfallImpactPlacement={waterfallImpactPlacement}
                impactFoamEnabled={impactFoamEffective && perf.Waterfall}
                treehousePlacement={treehousePlacement}
                swingPlacement={swingPlacement}
                moonBedPlacement={moonBedPlacement}
                gardenArchPlacement={gardenArchPlacement}
                pavilionPlacement={pavilionPlacement}
                dogHousePlacement={dogHousePlacement}
                teaSetPlacement={teaSetPlacement}
                waterfallPlacement={waterfallPlacement}
                waterfallActive={worldActive && perf.WaterAnimation}
                moonBedIntegrationEnabled={moonBedIntegrationEnabled}
                moonBedShadowOpacity={moonBedShadowOpacity}
                treehouseLightingEnabled={worldTime.isTreehouseLightingTime}
                swingLightingEnabled={worldTime.isTreehouseLightingTime}
                topWaterAssemblyEnabled={topWaterAssemblyEnabled}
                suppressLegacyWaterTop
                topWaterMotionMode={perf.WaterAnimation?topWaterMotionMode:'static'}
                waterTopPlacement={waterTopPlacement}
                topWaterShowWater={topWaterShowWater}
                topWaterShowCliff={topWaterShowCliff}
                topWaterShowBank={topWaterShowBank}
                waterfallVisible={waterfallVisible && perf.Waterfall}
                onDebugStatus={isDev && __DEV__ ? setTreehouseStatus : undefined}
              />
            )}
            {isDev && __DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'impact' && (
              <WaterfallImpactOverlay placement={waterfallImpactPlacement} />
            )}
            {/* TOP Z Diagnostic Copy: above LandmarkLayer / above WaterfallEntity */}
            {isDev && __DEV__ && perf.DebugUI && <BridgeDebugOverlay placement={bridgePlacement}
              debug={showBridgeDebug} walkPath={showBridgeWalkPath} />}
            {isDev && __DEV__ && underlayDebugMode === 'top-z' && (
              <WaterfallImpactDebugShape placement={waterfallImpactPlacement} />
            )}
          </Group>
          {/* Wind-blown leaves, graded with the painting. */}
          {weatherShown.wind > 0.32 && <LeavesLayer look={weatherLook} seconds={weatherClock.seconds} day={dayLight} cameraTransform={cameraTransform} />}
          </Group>
          <Group transform={cameraTransform}>
            {nightLighting.active ? plantingOverlay : null}
            {/* A glowing spirit: drawn after the night grade, like the lanterns, or the grade dims it into the dark water. */}
            {showLandmarks && <MemoryOtter clock={surfaceFlow.seconds} active={worldActive && activeMode === 'normal'} night={worldTime.phase !== 'day'} lotusOccluders={lotusVisible && perf.Lotus ? lotusOccluders : undefined} />}
            {showLandmarks && perf.Landmarks && nightLighting.active && <ExistingWindowLights light={nightLighting.amount} treehouse={treehousePlacement} swing={swingPlacement} />}
            {/* The dogs' holiday star and bell, glowing after dark. */}
            {showLandmarks && nightLighting.active && <HolidayGlow clock={surfaceFlow.seconds} light={nightLighting.amount} />}
            {showLandmarks && perf.Landmarks && <DogHouseBubble clock={surfaceFlow.seconds} />}
            {nightLighting.active && worldActive && !weatherSheltering && fireflies.enabled && fireflies.count > 0 && fireflies.brightness > 0 &&
              <FireflyLayer clock={surfaceFlow.seconds} light={nightLighting.amount} settings={fireflies} fit={fit} zoom={petalZoom} />}
            {perf.Flowers && useMonthlyGrowth && <GradedFlowerFeelings />}
            {monthlySigns.editing && <MonthlySignLayer placements={monthlySigns.placements} />}
            <Snowy cap={3}><LanternLayer placements={lanterns.placements} lit={nightLighting.active} light={nightLighting.amount}
              nightMatrix={weatherGraded ? sceneMatrix : nightLighting.matrix} graded={weatherGraded} waterFlow={surfaceFlow} /></Snowy>
          </Group>
          {/* Cloud shadows fall on everything on the ground, lanterns included (only by day). */}
          {weatherShown.clouds > 0 && <CloudShadowLayer look={weatherLook} seconds={weatherClock.seconds} travel={weatherClock.travel}
            cameraTransform={cameraTransform} day={dayLight} />}
          {/* Mist hangs in front of everything on the ground, lanterns and their glow included; it carries its own night tint. */}
          {weatherShown.fog > 0 && <MistLayer look={weatherLook} seconds={weatherClock.seconds} travel={weatherClock.travel} cameraTransform={cameraTransform} night={nightAmount} />}
          {raining && <RainLayer width={viewport.width} height={viewport.height}
            cameraTransform={cameraTransform} clock={surfaceFlow.enabled ? surfaceFlow.seconds : undefined} active={worldActive} night={worldTime.phase !== 'day'}
            look={weatherLook} flash={lightning} />}
          {weatherShown.flakes > 0 && <SnowFlakesLayer seconds={weatherClock.seconds} look={weatherLook} cameraTransform={cameraTransform} night={nightAmount} />}
          </FeelingsStage>
          </SnowProvider>
          </PlantingProvider>
          </GardenLandResources>
          </GardenImageScope>
        </Canvas>
        </GestureDetector>
      )}
      {!readOnly && activeMode === 'normal' && !selectedFlower && onOpenReflection && <MonthlySignControls {...monthlySigns}
        canEdit={signEditorEnabled} onOpen={onOpenReflection}
        baseX={baseX} baseY={baseY} fit={fit} cameraX={monthlySigns.editing ? cameraX : hitX} cameraY={monthlySigns.editing ? cameraY : hitY} cameraZoom={monthlySigns.editing ? cameraZoom : hitZoom}
        focus={(x,y) => { focusCoords(x,y,2.2); cameraX.value -= viewport.width*.35; }} />}
      {lanternEditorEnabled && <LanternPlacementEditor {...lanterns}
        baseX={baseX} baseY={baseY} fit={fit} cameraX={cameraX} cameraY={cameraY} cameraZoom={cameraZoom}
        focus={(x, y) => {
          focusCoords(x, y, 2.2);
          // Leave the focused sprite clear of the editor, including narrow web viewports.
          cameraX.value -= viewport.width * 0.3;
          cameraY.value += viewport.height * 0.25;
        }} />}
      {/* 39: under the bottom navigation (layer 40), which stays above every Garden layer (a5c98513). */}
      {petRing && <View style={[StyleSheet.absoluteFill, { zIndex: 39 }]}>
        <PetRingMenu key={petRing.id} petId={petRing.id} pet={petRing} viewport={viewport} locale={zhHans(locale) ? 'zh-Hans' : 'en'} onClose={closePetRing}
          onDressing={nearPetToDress} settle={petRing.settle}
          onAction={kind => gardenPets.current?.act(petRing.id, kind) ?? 0} />
      </View>}
      {__DEV__ && placingDogHouseMode && fit > 0 && <DogHousePlacer placement={dogHousePlacement}
        initial={STATIC_LANDMARK_MAP_PLACEMENTS.dogHouse} onChange={setDogHousePlacement}
        baseX={baseX} baseY={baseY} fit={fit} cameraX={cameraX} cameraY={cameraY} cameraZoom={cameraZoom} />}
      {fireflyPreview && <FireflyPreviewControls settings={fireflySettings} onChange={setFireflySettings} />}
      {weatherPreview && <WeatherPreviewControls weather={weather} onChange={setWeather} />}
      <GardenLoadingOverlay store={loadStore} title={readOnly ? (zhHans(locale) ? '正在走进朋友的花园…' : 'Walking into your friend’s Garden…') : undefined} />
      {/* A phone zooms with two fingers, so it shows no − and + (the same phone rule as the Garden's
          navigation); the onboarding zoom step then shows its card on its own (its copy says pinch).
          left clears the notch / Dynamic Island on a phone held sideways (it covered the − button). */}
      {viewport.width < 600 || (viewport.width < 900 && viewport.height < 500) ? null : <View {...onboardingTarget('garden.zoom')} style={{position:'absolute',left:safeArea.left + 12,bottom:zoomBottom,flexDirection:'row',gap:6,zIndex:30}}>
        <Pressable accessibilityRole="button" accessibilityLabel="Zoom out Garden" onPress={() => { zoomAt(1 / 1.25); dispatchOnboarding({ type: 'zoom' }); }}
          style={styles.zoomButton}><Text style={styles.zoomButtonText}>−</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Zoom in Garden" onPress={() => { zoomAt(1.25); dispatchOnboarding({ type: 'zoom' }); }}
          style={styles.zoomButton}><Text style={styles.zoomButtonText}>+</Text></Pressable>
      </View>}
      {isDev && __DEV__ && <GardenRuntimePanel flags={perfFlags} onFlags={setPerfFlags} count={perfCount} onCount={setPerfCount}
        canChangeFixture={activeMode==='normal'} metadata={{realParentCount:placements.length,renderedParentCount:drawnPlanting.placements.length,
          viewport,waterfallVersion,growthV11:useMonthlyGrowth,previewMode,environmentEnabled,worldPhase:worldTime.phase}}/>}
      {/* Planting Placement Controls Banner & Action Bar */}
      {!readOnly && fixtureParents===null&&<PlantingPlacementControls camera={checkCamera} />}

      {/* Flower Detail Modal */}
      {fixtureParents===null && <FlowerDetailModal />}

      {!readOnly && onOpenReflection && activeMode === 'normal' && !selectedFlower && (
        <Animated.View style={[{ position: 'absolute' }, pavilionEntryStyle]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Enter Reflection pavilion"
            onPress={() => {
              if (pavilionTimer.current) return;
              setPavilionSelected(true);
              pavilionTimer.current = setTimeout(() => {
                setPavilionSelected(false); pavilionTimer.current = null; onOpenReflection();
              }, 160);
            }} style={{ flex: 1, borderRadius: 28, backgroundColor: pavilionSelected ? '#FFE8AF22' : 'transparent',
              borderWidth: pavilionSelected ? 1 : 0, borderColor: '#F4D59277' }} />
        </Animated.View>
      )}
      {!readOnly && onOpenBookhouse && activeMode === 'normal' && !selectedFlower && (
        <Animated.View style={[{ position: 'absolute' }, treehouseEntryStyle]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Enter Treehouse Bookhouse"
            accessibilityHint="Open your private journals and flower history" onPress={onOpenBookhouse}
            style={({ pressed }) => ({ flex: 1, borderRadius: 28, backgroundColor: pressed ? '#FFF4DC22' : 'transparent' })} />
        </Animated.View>
      )}
      {enableFairyWalk && !readOnly && activeMode === 'normal' && !selectedFlower && fairyBubble && (
        <Animated.View key={fairyBubble.key} testID="fairy-bubble" pointerEvents="none" accessibilityLiveRegion="polite"
          style={[{ position: 'absolute', alignItems: 'center', zIndex: 25 }, fairyBubbleStyle]}>
          <View style={styles.treehouseHint}>
            <Text style={styles.treehouseHintText}>{fairyBubble.text}</Text>
          </View>
          <View style={styles.treehouseHintTail} />
        </Animated.View>
      )}
      {enableFairyWalk && !readOnly && activeMode === 'normal' && !selectedFlower &&
        fairyState === 'mailboxTransition' && (
        <View testID="fairy-interaction-controls" style={{position:'absolute',right:16,bottom:110,gap:8,zIndex:30}}>
          <Pressable accessibilityRole="button" accessibilityLabel="Return from mailbox" style={styles.fairyAction}
            onPress={() => fairyRef.current?.returnFromMailbox()}><Text style={styles.fairyActionText}>Return from mailbox</Text></Pressable>
        </View>
      )}
      {dogsAsleep && activeMode === 'normal' && <DogsAsleepCard locale={zhHans(locale) ? 'zh-Hans' : 'en'} night={dogsNight} onClose={() => setDogsAsleep(false)} />}
      {foxGarden && activeMode === 'normal' && <SilktailNote arrival={foxArrival} locale={zhHans(locale) ? 'zh-Hans' : 'en'} />}
      {lawnNote && activeMode === 'normal' && !selectedFlower && (
        <View key={lawnNote.key} testID="lawn-note" pointerEvents="none" accessibilityLiveRegion="polite" style={styles.lawnNote}>
          <Text accessibilityRole="alert" style={styles.lawnNoteText}>{zhHans(locale)
            ? `这是 ${lawnNote.month} 月的草地，不能在这里种花哟`
            : `${new Date(2024, lawnNote.month - 1, 1).toLocaleDateString('en', { month: 'long' })}'s land: no planting here`}</Text>
        </View>
      )}
      {children}
      {showCalendar && !readOnly && activeMode === 'normal' && !selectedFlower && <GardenCalendar onFocusFlower={focusCalendarFlower} />}
      {showCalendar && !readOnly && !holdIntroCards && <DailyCheckInIntro />}
      {showCalendar && <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: '#F5E8B3', backgroundColor: '#FFF2C518' }, calendarHighlightStyle]} />}

      {/* Floating button when in Preview Mode */}
      {enableFairyWalk && isDev && __DEV__ && <View style={{ position: 'absolute', top: 12, left: 12, padding: 10, borderRadius: 8, backgroundColor: '#f6f2e7', maxWidth: 260 }}>
        <Text style={{ color: '#365b42', fontSize: 12 }}>{fairyStatus}</Text>
        {__DEV__ && <Pressable accessibilityRole="button" accessibilityLabel="Toggle fairy path debug" onPress={() => { setFairyDebug(v => !v); setFairyStatus("Tap dry ground to move"); }}>
          <Text style={{ color: '#365b42', fontSize: 12, marginTop: 6 }}>Path debug: {fairyDebug ? 'ON' : 'OFF'}</Text>
        </Pressable>}
      </View>}
      {__DEV__ && isDev && perf.DebugUI && previewMode && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setPreviewMode(false)}
          style={styles.floatingToggleButton}
        >
          <Text style={styles.floatingToggleText}>⚙️ DEV Controls</Text>
        </Pressable>
      )}

      {/* Full DEV Control Panels when Preview Mode is OFF */}
      {isDev && __DEV__ && perf.DebugUI && !previewMode && !waterfallFocus && calibrationMode !== 'impact' && calibrationMode !== 'water-top' && calibrationMode !== 'bridge' && calibrationMode !== 'planting-regions' && (
        <View style={styles.controls}>
          <View style={styles.controlRow}>
            <ToggleButton
              label="👁️ Preview Mode (Hide Panels)"
              enabled
              onPress={() => setPreviewMode(true)}
            />
            <ToggleButton label="Reset View" enabled={false} onPress={resetView} />
            {([
              ['B01 feet', 1740, 1364], ['B02 feet', 1680, 570],
              ['ST01 feet', 1650, 935], ['Road junctions', 790, 740],
              ['Upper path junction', 1340, 390], ['Lower path junction', 1160, 1040],
              ['Treehouse road', 640, 485], ['Entrance road junction', 1440, 1490],
              ['Environment Central', 1190, 650], ['Environment West', 425, 890],
              ['Environment Land0405', 1430, 205], ['Environment Land06', 1930, 445],
              ['Environment Land07', 2100, 740], ['Environment Land08', 2050, 1275],
              ['Environment Land09', 1230, 1280], ['Environment Shoreline', 320, 1240],
            ] as const).map(([label, x, y]) => <ToggleButton key={label} label={label} enabled={false}
              onPress={() => {
                cameraZoom.value = 3;
                cameraX.value = viewport.width / 2 - baseX - x * fit * 3;
                cameraY.value = viewport.height / 2 - baseY - y * fit * 3;
                setPreviewMode(true);
              }} />)}
            <ToggleButton label="BRIDGE TEST" enabled={false} onPress={() => {
              setCalibrationMode('bridge');
              focusBridge();
            }} />
            {([
              ['Roads medium west', 685, 600], ['Roads medium upper', 1340, 390],
              ['Roads medium lower', 1260, 1080], ['Roads medium entrance', 1440, 1490],
            ] as const).map(([label, x, y]) => <ToggleButton key={label} label={label} enabled={false}
              onPress={() => {
                cameraZoom.value = 1.65;
                cameraX.value = viewport.width / 2 - baseX - x * fit * 1.65;
                cameraY.value = viewport.height / 2 - baseY - y * fit * 1.65;
                setPreviewMode(true);
              }} />)}
            <ToggleButton label="Land calibration" enabled={calibrationMode === 'land'} onPress={() => setCalibrationMode('land')} />
            <ToggleButton
              label="Planting Region calibration"
              enabled={(calibrationMode as string) === 'planting-regions'}
              onPress={() => {
                setCalibrationMode('planting-regions');
                focusCalMonth(selectedCalMonth);
              }}
            />
                <ToggleButton label="Treehouse calibration" enabled={calibrationMode === 'treehouse'} onPress={() => {
                  setCalibrationMode('treehouse');
                  setShowLandmarks(true);
                }} />
            <ToggleButton label="Swing calibration" enabled={calibrationMode === 'swing'} onPress={() => {
              setCalibrationMode('swing');
              setShowLandmarks(true);
            }} />
            <ToggleButton label="Moon Bed calibration" enabled={calibrationMode === 'moon-bed'} onPress={() => {
              setCalibrationMode('moon-bed');
              setShowLandmarks(true);
            }} />
            <ToggleButton label="Garden Arch calibration" enabled={calibrationMode === 'garden-arch'} onPress={() => {
              setCalibrationMode('garden-arch');
              setShowLandmarks(true);
            }} />
            <ToggleButton label="Pavilion calibration" enabled={calibrationMode === 'pavilion'} onPress={() => {
              setCalibrationMode('pavilion');
              setShowLandmarks(true);
            }} />
            <ToggleButton label="Tea Set calibration" enabled={calibrationMode === 'tea-set'} onPress={() => {
              setCalibrationMode('tea-set');
              setShowLandmarks(true);
            }} />
            <ToggleButton label="Legacy Waterfall calibration" enabled={calibrationMode === 'waterfall'} onPress={() => {
              setWaterfallVersion('legacy');
              setCalibrationMode('waterfall');
              setShowLandmarks(true);
            }} />
            <ToggleButton label="Legacy Water Top calibration" enabled={false} onPress={() => {
              setWaterfallVersion('legacy');
              setCalibrationMode('water-top');
              setShowLandmarks(true);
              setTopWaterAssemblyEnabled(true);
              setTopWaterMotionMode('static');
              setWaterTopPreset('all');
              setWaterTopFrontBankEnabled(true);
              focusWaterTopView();
            }} />
            <ToggleButton label="Impact calibration" enabled={false} onPress={() => {
              setWaterfallVersion('legacy');
              setCalibrationMode('impact');
              setShowLandmarks(true);
              focusImpactView();
            }} />
          </View>
          {/* 🌿 Production Flower Planting System DEV Controls */}
          <View style={[styles.controlRow, { alignItems: 'center', backgroundColor: '#ECFDF5', padding: 4, borderRadius: 6 }]}>
            <Text style={[styles.diagnosticText, { fontWeight: '700', color: '#065F46' }]}>Planting DEV:</Text>
            <ToggleButton label={`Growth V1.1 ${useMonthlyGrowth?'ON':'OFF'}`} enabled={useMonthlyGrowth}
              onPress={()=>setUseMonthlyGrowth(v=>!v)} />
            {useMonthlyGrowth && unresolvedGardenArt.length > 0 && <Text style={styles.diagnosticText}>
              Garden art unavailable: {unresolvedGardenArt.join(', ')} (DEV anchor markers)
            </Text>}
            <ToggleButton
              label={`Calibrate Regions ${(calibrationMode as string) === 'planting-regions' ? 'ON' : 'OFF'}`}
              enabled={(calibrationMode as string) === 'planting-regions'}
              onPress={() => {
                setCalibrationMode((prev) => (prev === 'planting-regions' ? 'land' : 'planting-regions'));
                if ((calibrationMode as string) !== 'planting-regions') {
                  focusCalMonth(selectedCalMonth);
                }
              }}
            />
            <ToggleButton
              label={`Regions ${showDevPlantingRegions ? 'ON' : 'OFF'}`}
              enabled={showDevPlantingRegions}
              onPress={() => setShowDevPlantingRegions((v) => !v)}
            />
            <ToggleButton
              label={`Footprints ${showDevFootprints ? 'ON' : 'OFF'}`}
              enabled={showDevFootprints}
              onPress={() => setShowDevFootprints((v) => !v)}
            />
            <ToggleButton
              label={`Hitboxes ${showDevHitboxes ? 'ON' : 'OFF'}`}
              enabled={showDevHitboxes}
              onPress={() => setShowDevHitboxes((v) => !v)}
            />
            <ToggleButton
              label={`Debug Info ${showPlacementDebug ? 'ON' : 'OFF'}`}
              enabled={showPlacementDebug}
              onPress={() => setShowPlacementDebug((v) => !v)}
            />
            <ToggleButton
              label="Plant Jan"
              enabled={false}
              onPress={() => {
                startPlanting({ flowerId: `dev-fl-${Date.now()}`, month: 1, flowerName: 'pink', mood: 'Peaceful' });
                focusCoords(MONTH_CENTROIDS[1].x, MONTH_CENTROIDS[1].y);
              }}
            />
            <ToggleButton
              label="Plant Jun"
              enabled={false}
              onPress={() => {
                startPlanting({ flowerId: `dev-fl-${Date.now()}`, month: 6, flowerName: 'sunflower', mood: 'Sunny' });
                focusCoords(MONTH_CENTROIDS[6].x, MONTH_CENTROIDS[6].y);
              }}
            />
            <ToggleButton
              label="Reset Flowers"
              enabled={false}
              onPress={resetAllPlacements}
            />
          </View>
          <View style={styles.controlRow}>
            <ToggleButton label={`Infrastructure ${infrastructureEnabled ? 'ON' : 'OFF'}`}
              enabled={infrastructureEnabled} onPress={() => setInfrastructureEnabled((value) => !value)} />
            <ToggleButton label={`Environment ${environmentEnabled ? 'ON' : 'OFF'}`}
              enabled={environmentEnabled} onPress={() => setEnvironmentEnabled((value) => !value)} />
            <ToggleButton label="Landmarks" enabled={showLandmarks} onPress={() => setShowLandmarks((value) => !value)} />
            <ToggleButton label="Diagnostics" enabled={showDiagnostics} onPress={() => setShowDiagnostics((value) => !value)} />
            <ToggleButton label="Reference" enabled={referenceOpacity > 0}
              onPress={() => setReferenceOpacity((value) => value > 0 ? 0 : 0.5)} />
          </View>
          <View style={styles.controlRow}>
            <ToggleButton
              label={`Water ${waterBaseVisible ? 'ON' : 'OFF'}`}
              enabled={waterBaseVisible}
              onPress={() => setWaterBaseVisible((v) => !v)}
            />
            <ToggleButton
              label={`Ripples ${waterRipplesVisible ? 'ON' : 'OFF'}`}
              enabled={waterRipplesVisible}
              onPress={() => setWaterRipplesVisible((v) => !v)}
            />
            <ToggleButton
              label={`Fish ${fishVisible ? 'ON' : 'OFF'}`}
              enabled={fishVisible}
              onPress={() => setFishVisible((v) => !v)}
            />
            <ToggleButton
              label={`Lotus ${lotusVisible ? 'ON' : 'OFF'}`}
              enabled={lotusVisible}
              onPress={() => setLotusVisible((v) => !v)}
            />
            <ToggleButton
              label={`Impact Overlay ${impactOverlayVisible ? 'ON' : 'OFF'}`}
              enabled={impactOverlayVisible}
              onPress={() => setImpactOverlayVisible((v) => !v)}
            />
            <ToggleButton
              label={`Impact Foam ${foamVisible ? 'ON' : 'OFF'}`}
              enabled={foamVisible}
              onPress={() => setFoamVisible((v) => !v)}
            />
          </View>
          <View style={styles.controlRow}>
            <ToggleButton
              label={`Legacy Source ${topWaterAssemblyEnabled ? 'ON' : 'OFF'}`}
              enabled={topWaterAssemblyEnabled}
              onPress={() => setTopWaterAssemblyEnabled((v) => !v)}
            />
            <ToggleButton label="Waterfall V2" enabled={waterfallVersion === 'v2'}
              onPress={() => { setWaterfallVersion('v2'); setShowLandmarks(true); }} />
            <ToggleButton label="Old Waterfall" enabled={waterfallVersion === 'legacy'}
              onPress={() => setWaterfallVersion('legacy')} />
            <ToggleButton label={`Waterfall Flow ${topWaterMotionMode === 'animate' ? 'ON' : 'OFF'}`}
              enabled={topWaterMotionMode === 'animate'}
              onPress={() => setTopWaterMotionMode(m => m === 'animate' ? 'static' : 'animate')} />
          </View>
          <View style={[styles.controlRow, { alignItems: 'center' }]}>
            <Text style={[styles.diagnosticText, { fontWeight: '700' }]}>Impact Water:</Text>
            {[
              { label: 'OFF', val: 0 },
              { label: 'NORMAL', val: 1.0 },
              { label: 'STRONG', val: 1.5 },
            ].map(({ label, val }) => (
              <ToggleButton
                key={`impact-water-${label}`}
                label={label}
                enabled={impactWaterStrength === val}
                onPress={() => setImpactWaterStrength(val)}
              />
            ))}
          </View>
          <View style={[styles.controlRow, { alignItems: 'center' }]}>
            <Text style={[styles.diagnosticText, { fontWeight: '700' }]}>Impact Underlay Debug:</Text>
            {(['off', 'current-z', 'top-z'] as const).map((mode) => (
              <ToggleButton
                key={`underlay-debug-${mode}`}
                label={mode === 'off' ? 'OFF' : mode === 'current-z' ? 'CURRENT Z' : 'TOP Z'}
                enabled={underlayDebugMode === mode}
                onPress={() => setUnderlayDebugMode(mode)}
              />
            ))}
          </View>
          <Text style={styles.diagnosticText}>
            Impact Water: {impactWaterStrength === 0 ? 'OFF' : impactWaterStrength === 1.0 ? 'NORMAL (1.0x)' : 'STRONG (1.5x)'} · Runtime: {runtimeUnderlayStrength}x
          </Text>
          {waterRipplesVisible && (
            <View style={styles.controlRow}>
              {[0.2, 0.35, 0.5, 0.7].map((opacity) => (
                <ToggleButton
                  key={`ripple-${opacity}`}
                  label={`Ripple ${Math.round(opacity * 100)}%`}
                  enabled={waterRippleOpacity === opacity}
                  onPress={() => setWaterRippleOpacity(opacity)}
                />
              ))}
            </View>
          )}
          <View style={styles.controlRow}>
            <ToggleButton label={`Moon Bed Integration ${moonBedIntegrationEnabled ? 'ON' : 'OFF'}`}
              enabled={moonBedIntegrationEnabled}
              onPress={() => setMoonBedIntegrationEnabled((value) => !value)} />
            {[0, 0.3, 0.5, 0.7].map((opacity) => (
              <ToggleButton key={`moon-shadow-${opacity}`} label={`Shadow ${opacity * 100}%`}
                enabled={moonBedShadowOpacity === opacity}
                onPress={() => setMoonBedShadowOpacity(opacity)} />
            ))}
          </View>
          <View style={styles.controlRow}>
            {[0, 0.3, 0.5, 0.7].map((opacity) => (
              <ToggleButton key={opacity} label={`${opacity * 100}%`}
                enabled={referenceOpacity === opacity} onPress={() => setReferenceOpacity(opacity)} />
            ))}
          </View>
          <View style={styles.controlRow}>
            {([
              ['auto', 'AUTO'],
              ['day', 'FORCE DAY'],
              ['evening', 'FORCE EVENING'],
              ['night', 'FORCE NIGHT'],
            ] as const).map(([override, label]) => (
              <ToggleButton key={override} label={label}
                enabled={worldTime.override === override}
                onPress={() => worldTime.setOverride(override as WorldTimeOverride)} />
            ))}
          </View>
          <Text style={styles.diagnosticText}>
            World Time: {worldTime.override === 'auto'
              ? 'AUTO'
              : `FORCE ${worldTime.override.toUpperCase()}`}
            {' → '}{worldTime.phase.toUpperCase()}
          </Text>
          {showDiagnostics && (
            <View pointerEvents="none">
              <Text style={styles.diagnosticText}>Reference: 1448×1086 → 2400×1800 · scale 1.65745856 · offset 0,0</Text>
              <Text style={styles.diagnosticText}>Landmark anchor: {String(treehousePlacement.x)},{String(treehousePlacement.y)} · scale {String(treehousePlacement.scale)} · viewport fit {fit.toFixed(4)}</Text>
              <Text style={styles.diagnosticText}>Swing anchor: {String(swingPlacement.x)},{String(swingPlacement.y)} · scale {String(swingPlacement.scale)} · rotation {String(swingPlacement.rotation)}°</Text>
              <Text style={styles.diagnosticText}>Moon Bed anchor: {String(moonBedPlacement.x)},{String(moonBedPlacement.y)} · scale {String(moonBedPlacement.scale)} · rotation {String(moonBedPlacement.rotation)}°</Text>
              <Text style={styles.diagnosticText}>Garden Arch anchor: {String(gardenArchPlacement.x)},{String(gardenArchPlacement.y)} · scale {String(gardenArchPlacement.scale)} · rotation {String(gardenArchPlacement.rotation)}°</Text>
              <Text style={styles.diagnosticText}>Pavilion anchor: {String(pavilionPlacement.x)},{String(pavilionPlacement.y)} · scale {String(pavilionPlacement.scale)} · rotation {String(pavilionPlacement.rotation)}°</Text>
              <Text style={styles.diagnosticText}>Tea Set anchor: {String(teaSetPlacement.x)},{String(teaSetPlacement.y)} · scale {String(teaSetPlacement.scale)} · rotation {String(teaSetPlacement.rotation)}°</Text>
              <Text style={styles.diagnosticText}>Waterfall impact: {String(waterfallImpactPlacement.x)},{String(waterfallImpactPlacement.y)} · size {String(waterfallImpactPlacement.width)}×{String(waterfallImpactPlacement.height)} · rot {String(waterfallImpactPlacement.rotation)}°</Text>
              <Text style={styles.diagnosticText}>{treehouseStatus}</Text>
            </View>
          )}
        </View>
      )}
      {__DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'bridge' && (
        <BridgeTestEditor placement={bridgePlacement} onChange={setBridgePlacement}
          debug={showBridgeDebug} onDebug={() => setShowBridgeDebug(v => !v)}
          walkPath={showBridgeWalkPath} onWalkPath={() => setShowBridgeWalkPath(v => !v)}
          onReset={() => {
            setBridgePlacement({ ...INITIAL_BRIDGE_TEST });
            setShowBridgeDebug(false);
            setShowBridgeWalkPath(false);
          }}
          onDone={() => { setCalibrationMode('land'); setPreviewMode(true); }} />
      )}
      {__DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'land' && (
        <NativeLandCalibrationEditor
          layout={calibrationLayout}
          selectedId={selectedLandId}
          onSelect={setSelectedLandId}
          onNudge={(field, amount) => setCalibrationLayout((current) => current.map((land) =>
            land.id === selectedLandId
              ? { ...land, [field]: field === 'width' ? Math.max(1, land.width + amount) : land[field] + amount }
              : land))}
          onResetSelected={() => setCalibrationLayout((current) => current.map((land) => {
            const initial = GARDEN_LANDS.find((item) => item.id === selectedLandId);
            return land.id === selectedLandId && initial ? { ...initial } : land;
          }))}
          onResetAll={() => setCalibrationLayout(GARDEN_LANDS.map((land) => ({ ...land })))}
        />
      )}
      {__DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'treehouse' && (
        <TreehouseCalibrationEditor
          placement={treehousePlacement}
          onNudge={(field, amount) => setTreehousePlacement((current) => ({
            ...current,
            [field]: field === 'scale' ? Math.max(0.01, current.scale + amount) : current[field] + amount,
          }))}
          onReset={() => setTreehousePlacement({ ...CHECKED_IN_TREEHOUSE })}
        />
      )}
      {__DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'swing' && (
        <SwingCalibrationEditor
          placement={swingPlacement}
          onNudge={(field, amount) => setSwingPlacement((current) => ({
            ...current,
            [field]: field === 'scale' ? Math.max(0.01, current.scale + amount) : current[field] + amount,
          }))}
          onReset={() => setSwingPlacement({ ...CHECKED_IN_SWING })}
        />
      )}
      {__DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'moon-bed' && (
        <MoonBedMapCalibrationEditor
          placement={moonBedPlacement}
          onNudge={(field, amount) => setMoonBedPlacement((current) => ({
            ...current,
            [field]: field === 'scale' ? Math.max(0.01, current.scale + amount) : current[field] + amount,
          }))}
          onReset={() => setMoonBedPlacement({ ...CHECKED_IN_MOON_BED })}
        />
      )}
      {__DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'garden-arch' && (
        <StaticLandmarkCalibrationEditor
          title="Garden Arch"
          placement={gardenArchPlacement}
          exportPlacements={{ gardenArch: gardenArchPlacement, pavilion: pavilionPlacement }}
          onNudge={(field, amount) => setGardenArchPlacement((current) => ({
            ...current,
            [field]: field === 'scale' ? Math.max(0.01, current.scale + amount) : current[field] + amount,
          }))}
          onReset={() => setGardenArchPlacement({ ...CHECKED_IN_GARDEN_ARCH })}
        />
      )}
      {__DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'pavilion' && (
        <StaticLandmarkCalibrationEditor
          title="Pavilion"
          placement={pavilionPlacement}
          exportPlacements={{ gardenArch: gardenArchPlacement, pavilion: pavilionPlacement }}
          onNudge={(field, amount) => setPavilionPlacement((current) => ({
            ...current,
            [field]: field === 'scale' ? Math.max(0.01, current.scale + amount) : current[field] + amount,
          }))}
          onReset={() => setPavilionPlacement({ ...CHECKED_IN_PAVILION })}
        />
      )}
      {__DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'waterfall' && (
        <WaterfallMapCalibrationEditor
          placement={waterfallPlacement}
          referenceOpacity={waterfallReferenceOpacity}
          onReferenceOpacityChange={setWaterfallReferenceOpacity}
          onExit={() => setCalibrationMode('land')}
          onNudge={(field, amount) => setWaterfallPlacement((current) => ({
            ...current,
            [field]: Number((field === 'scale'
              ? Math.max(0.01, current.scale + amount)
              : field === 'scaleX' || field === 'scaleY'
                ? Math.max(0.9, Math.min(1.1, current[field]+amount)) : current[field] + amount).toFixed(6)),
          }))}
          onReset={() => setWaterfallPlacement({ ...INITIAL_WATERFALL_PLACEMENT })}
        />
      )}
      {__DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'tea-set' && (
        <TeaSetMapCalibrationEditor
          placement={teaSetPlacement}
          onNudge={(field, amount) => setTeaSetPlacement((current) => ({
            ...current,
            [field]: field === 'scale' ? Math.max(0.01, current.scale + amount) : current[field] + amount,
          }))}
          onReset={() => setTeaSetPlacement({ ...CHECKED_IN_TEA_SET })}
        />
      )}
      {__DEV__ && calibrationMode === 'impact' && (
        <WaterfallImpactCalibrationEditor
          placement={waterfallImpactPlacement}
          onDone={handleDoneImpactCalibration}
          onFocusImpact={focusImpactView}
          onNudge={(field, amount) => setWaterfallImpactPlacement((current) => ({
            ...current,
            [field]: Number((field === 'rotation' ? current[field] + amount : Math.max(1, current[field] + amount)).toFixed(2)),
          }))}
          onReset={() => setWaterfallImpactPlacement({ ...INITIAL_WATERFALL_IMPACT_PLACEMENT })}
        />
      )}
      {__DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'water-top' && (
        <WaterTopCalibrationEditor
          rawFinal
          placement={waterTopPlacement}
          motionMode={topWaterMotionMode}
          displayPreset={waterTopPreset}
          frontBankEnabled={waterTopFrontBankEnabled}
          onNudge={(field, amount) =>
            setWaterTopPlacement((current) => ({
              ...current,
              [field]:
                field === 'scale' || field === 'cliffScale' || field === 'bankScale'
                  ? Math.max(0.01, Number((current[field] + amount).toFixed(6)))
                  : Number((current[field] + amount).toFixed(6)),
            }))
          }
          onMotionModeChange={setTopWaterMotionMode}
          onDisplayPresetChange={(preset) => {
            setWaterTopPreset(preset);
            if (preset === 'bank' || preset === 'all') {
              setWaterTopFrontBankEnabled(true);
            } else if (preset === 'water-only' || preset === 'cliff') {
              setWaterTopFrontBankEnabled(false);
            }
          }}
          onFrontBankToggle={() => setWaterTopFrontBankEnabled((v) => !v)}
          onReset={() => setWaterTopPlacement({ ...INITIAL_WATER_TOP_PLACEMENT })}
          onExit={() => {
            setCalibrationMode('land');
            setPreviewMode(true);
            resetView();
          }}
        />
      )}
      {__DEV__ && perf.DebugUI && !previewMode && calibrationMode === 'planting-regions' && (
        calSubMode === 'mask-paint' ? (
          <ManualMaskPaintEditor
            selectedMonth={selectedCalMonth}
            tool={paintTool}
            brushSize={paintBrushSize}
            interactionMode={paintInteractionMode}
            maskOffset={maskOffset}
            isMovingMask={isMovingMask}
            onNudgeOffset={handleMaskOffsetNudge}
            opacity={paintOpacity}
            showBaseMask={showBaseMask}
            showAdditions={showAdditions}
            showErasures={showErasures}
            showFinalMask={showFinalMask}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            strokeCount={paintStrokes.length}
            onSelectMonth={(m) => {
              setSelectedCalMonth(m);
              focusCalMonth(m);
            }}
            onChangeTool={setPaintTool}
            onChangeBrushSize={setPaintBrushSize}
            onChangeInteractionMode={handleMaskInteractionMode}
            onChangeOpacity={setPaintOpacity}
            onToggleShowBaseMask={() => setShowBaseMask((v) => !v)}
            onToggleShowAdditions={() => setShowAdditions((v) => !v)}
            onToggleShowErasures={() => setShowErasures((v) => !v)}
            onToggleShowFinalMask={() => setShowFinalMask((v) => !v)}
            onUndo={handleUndoMask}
            onRedo={handleRedoMask}
            onClearUnsaved={handleClearUnsavedMask}
            onResetToLockedBase={handleResetMaskToLockedBase}
            onCancel={handleCancelMaskEdit}
            onSaveMask={handleSaveMask}
          />
        ) : (
          <PlantingRegionCalibrationEditor
            calibrationMap={plantingCalibrationMap}
            selectedMonth={selectedCalMonth}
            displayMode={calDisplayMode}
            opacity={calOpacity}
            dragMode={calDragMode}
            showLandBounds={showLandBounds}
            onSelectMonth={(m) => {
              setSelectedCalMonth(m);
              focusCalMonth(m);
            }}
            onChangeDisplayMode={setCalDisplayMode}
            onChangeOpacity={setCalOpacity}
            onChangeDragMode={setCalDragMode}
            onToggleLandBounds={() => setShowLandBounds((v) => !v)}
            onNudge={handleCalibrationNudge}
            onResetSelected={handleResetSelectedMonth}
            onResetAll={handleResetAllMonths}
            onSave={handleSaveCalibration}
            onDone={() => {
              setCalibrationMode('land');
              setPreviewMode(true);
            }}
            onOpenMaskEditor={() => setCalSubMode('mask-paint')}
          />
        )
      )}
      {renderOverlay && !readOnly ? <WhenGardenShown store={loadStore}>{() => renderOverlay(cameraApi)}</WhenGardenShown> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Clipped: the month signs' tap targets follow the camera past the window edge and, unclipped, widened the web page.
  scene: { flex: 1, overflow: 'hidden', backgroundColor: GARDEN_WATER_COLOR },
  fairyAction: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, backgroundColor: '#365b42', alignItems: 'center' },
  fairyActionText: { color: '#fff', fontSize: 14 },
  treehouseHint: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 11, alignItems: 'center',
    backgroundColor: '#FFF6E2F2', borderWidth: 1, borderColor: '#C9A44C' },
  treehouseHintText: { color: '#5A4630', fontSize: 11, lineHeight: 14, fontWeight: '600', textAlign: 'center' },
  treehouseHintTail: { width: 7, height: 7, marginTop: -4, transform: [{ rotate: '45deg' }], backgroundColor: '#FFF6E2F2',
    borderRightWidth: 1, borderBottomWidth: 1, borderColor: '#C9A44C' },
  zoomButton: { width: 40, height: 40, borderRadius: 8, backgroundColor: '#365b42', borderWidth: 1, borderColor: '#e3edda', alignItems: 'center', justifyContent: 'center' },
  zoomButtonText: { color: '#fff', fontSize: 25, lineHeight: 30 },
  lawnNote: { position: 'absolute', alignSelf: 'center', top: '42%', maxWidth: 280, zIndex: 35, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 11, borderWidth: 1, borderColor: '#C9A95C', backgroundColor: '#FAF3DFF5', boxShadow: '0 4px 14px #0B1F1A44' },
  lawnNoteText: { fontFamily: 'serif', fontSize: 12, lineHeight: 16, color: '#254E43', textAlign: 'center' },
  controls: { position: 'absolute', top: 8, left: 8, right: 8, padding: 8, gap: 6, backgroundColor: '#FFFFFFE8' },
  controlRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  controlButton: { minHeight: 32, paddingHorizontal: 10, justifyContent: 'center', borderRadius: 6, backgroundColor: '#D8DDDA' },
  controlButtonEnabled: { backgroundColor: '#245B45' },
  controlButtonText: { color: '#172219', fontSize: 11, fontWeight: '600' },
  controlButtonTextEnabled: { color: '#FFFFFF' },
  diagnosticText: { color: '#172219', fontSize: 11 },
  floatingToggleButton: {
    position: 'absolute',
    top: 150,
    right: 154,
    backgroundColor: '#1E2B22E6',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 18,
    zIndex: 9999,
    borderWidth: 1,
    borderColor: '#4A6B56',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 6,
  },
  floatingToggleText: {
    color: '#E8F5EE',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});

function ToggleButton({ label, enabled, onPress }: { label: string; enabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: enabled }} onPress={onPress}
      style={[styles.controlButton, enabled && styles.controlButtonEnabled]}>
      <Text style={[styles.controlButtonText, enabled && styles.controlButtonTextEnabled]}>{label}</Text>
    </Pressable>
  );
}

function WaterfallImpactDebugShape({ placement }: { placement: WaterfallImpactPlacement }) {
  return (
    <Group
      transform={[
        { translateX: placement.x },
        { translateY: placement.y },
        { rotate: (placement.rotation * Math.PI) / 180 },
        { scaleX: placement.width / 110 },
        { scaleY: placement.height / 57 },
      ]}
    >
      {/* Obvious bright magenta diagnostic footprint */}
      <Rect
        x={-57}
        y={-18}
        width={145}
        height={54}
        color="#FF00FF"
        opacity={0.9}
      />
      {/* DEV crosshair at underlay rendered center (local 0,0 -> world 1040, 250) */}
      <Path
        path="M -60 0 L 60 0 M 0 -35 L 0 35"
        color="#00FFFF"
        style="stroke"
        strokeWidth={3}
      />
      <Circle cx={0} cy={0} r={5} color="#FFFFFF" />
      <Circle cx={0} cy={0} r={2} color="#000000" />
    </Group>
  );
}

const GardenScene = forwardRef<GardenSceneHandle,GardenSceneProps>(function GardenScene(props, ref) {
  const detailParams = useLocalSearchParams<{ ownerId?: string }>();
  return (
    <PlantingProvider gardenOwnerUserId={props.gardenOwnerUserId || detailParams.ownerId} session={props.session} backendMode={props.backendMode}>
      <GardenSceneContent {...props} interactionRef={ref} />
    </PlantingProvider>
  );
});
export default GardenScene;
