import { router } from 'expo-router';

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {

  Animated,

  Easing,

  Image,


  Platform,

  Pressable,

  SafeAreaView,

  StyleSheet,

  Text,

  View,

  useWindowDimensions,

} from 'react-native';

import { FloatingLetterStack } from './FloatingLetterStack';

import { FloatingPetalsOverlay } from './FloatingPetalsOverlay';


import { LetterCount, LetterIndex } from './LetterIndex';
import { MagicLevitationAura } from './MagicLevitationAura';

import { mailboxLetters, markLetterRead, subscribeMailboxLetters } from './mailboxReadState';

import { confirmLetterRead, deleteReadLetter, hasUnclaimedGift, isLetterReadConfirmed, mustKeepLetter, syncMailbox } from '../../services/mailbox';

import { DELETE_LETTER_COPY, DeleteLetterDialog } from './DeleteLetterDialog';

import type { Letter, MailboxPhase, MailboxVisualState } from './types';

import { useAppLocale } from '../../services/locale';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MailboxFirefliesOverlay } from './MailboxFirefliesOverlay';

import { useWorldTime } from '../garden/world-time';



const BACKGROUND_IMAGE = require('../../../assets/mailbox/mailbox_bg_clean.jpg');
const BACKGROUND_DAY = BACKGROUND_IMAGE;

const BACKGROUND_NIGHT = require('../../../assets/mailbox/mailbox_bg_night.jpg');

const BACKGROUND_NIGHT_PORTRAIT = require('../../../assets/mailbox/mailbox_bg_night_portrait.jpg');

const LANTERN_NIGHT_ASSET = require('../../../assets/mailbox/lantern_night.png');

// Night paintings: their pixel size and the part that must stay on screen (moon, carved sign,

// flowering posts and the two lanterns on the table). `cover` alone would cut the moon or the

// lanterns on some screen shapes (tablet portrait, phone landscape).

const NIGHT_LANDSCAPE_ART = { width: 1672, height: 941, keep: { left: 250, top: 40, right: 1460, bottom: 900 } };

const NIGHT_PORTRAIT_ART = { width: 941, height: 1672, keep: { left: 120, top: 40, right: 870, bottom: 1520 } };

type NightArt = typeof NIGHT_LANDSCAPE_ART;

// Fills the screen like `cover`, centred on the part to keep. Only when filling would cut into

// that part does the painting scale down just enough to show it whole; the thin strips left at

// the edges then show a softened copy of the same painting.

function frameNightArt(art: NightArt, screenWidth: number, screenHeight: number) {

  const { keep } = art;

  const cover = Math.max(screenWidth / art.width, screenHeight / art.height);

  const scale = Math.min(cover, screenWidth / (keep.right - keep.left), screenHeight / (keep.bottom - keep.top));

  const width = art.width * scale, height = art.height * scale;

  const place = (screen: number, size: number, start: number, end: number) =>

    size <= screen ? (screen - size) / 2 : Math.min(0, Math.max(screen - size, screen / 2 - (start + end) / 2 * scale));

  return {

    left: place(screenWidth, width, keep.left, keep.right),

    top: place(screenHeight, height, keep.top, keep.bottom),

    width, height,

    gaps: width < screenWidth - 0.5 || height < screenHeight - 0.5,

  };

}

function NightBackdrop({ source, art, width, height }: { source: number; art: NightArt; width: number; height: number }) {

  const frame = frameNightArt(art, width, height);

  return <>

    {frame.gaps ? <Image source={source} blurRadius={18} resizeMode="cover" style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.08 }] }]} /> : null}

    <Image testID="mailbox-night-art" source={source} resizeMode="stretch"

      style={{ position: 'absolute', left: frame.left, top: frame.top, width: frame.width, height: frame.height }} />

  </>;

}



function useSafeInsets() {
  try {
    return useSafeAreaInsets();
  } catch {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
}

function useSafeWorldTimeNight(): boolean {

  try {

    const wt = useWorldTime();

    return Boolean(wt?.isTreehouseLightingTime);

  } catch {

    return false;

  }

}



/** `openLetter`: the letter to turn to first (the Garden's update card opens its letter). */
export const MailboxPage = memo(function MailboxPage({ openLetter }: { openLetter?: string }) {

  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const isPortrait = windowWidth < windowHeight;
  const insets = useSafeInsets();



  // Day/Night world-time coordination & smooth 1.8s crossfade

  const worldNight = useSafeWorldTimeNight();

  const [nightOverride, setNightOverride] = useState<boolean | null>(null);

  const isNight = (__DEV__ ? nightOverride : null) ?? worldNight;

  const nightLighting = useState(() => new Animated.Value(isNight ? 1 : 0))[0];



  useEffect(() => {

    Animated.timing(nightLighting, {

      toValue: isNight ? 1 : 0,

      duration: 1800,

      easing: Easing.inOut(Easing.cubic),

      useNativeDriver: true,

    }).start();

  }, [isNight, nightLighting]);



  // 1. Core Mailbox State Machine: 3 Distinct Visual States with 4-Stage Physical Choreography

  // Stage A ('lifting'): 260ms — Envelope rises up & forward with elevated shadow

  // Stage B ('opening'): 320ms — Flap visibly hinges backward around fold line (-180deg)

  // Stage C ('extracting'): 380ms — Folded paper sheet visibly slides upward out of pocket

  // Stage D ('unfolding'): 460ms — Paper expands along creases into reading letter & settles

  const locale = useAppLocale();

  const [letters, setLetters] = useState<Letter[]>(() => mailboxLetters(locale));

  const [selectedLetterId, setSelectedLetterId] = useState<string>(() => {

    const present = mailboxLetters(locale);

    return present[Math.min(1, present.length - 1)]?.id ?? '';

  });

  const [visualState, setVisualState] = useState<MailboxVisualState>('reading');

  const [phase, setPhase] = useState<MailboxPhase>('reading');

  const [, setPendingLetterId] = useState<string | null>(null);

  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);

  const [transitionStage, setTransitionStage] = useState<

    'idle' | 'folding' | 'sliding' | 'unfolding'

  >('idle');



  // Help & Feedback panel state (unused here for now; test/mailboxSystem.test.mjs requires it)

  const [isHelpOpen, setIsHelpOpen] = useState(false);
  /** The list of every letter, over the opened one. */
  const [indexOpen, setIndexOpen] = useState(false);

  const toggleHelp = useCallback(() => setIsHelpOpen((prev) => !prev), []);

  const closeHelp = useCallback(() => setIsHelpOpen(false), []);



  // Mark letter as read deterministically upon successful physical opening

  const markLetterAsRead = useCallback((id: string) => {

    markLetterRead(id);

    setLetters((prev) =>

      prev.map((letter) => (letter.id === id ? { ...letter, read: true } : letter))

    );

  }, []);



  // The owner's mailbox follows the server: letters they deleted stay gone, and what the server

  // has as read is read here. (The store tells us whenever read or deleted state changes.)

  // When a new personal letter arrives (it loads a moment after the page opens, with a letter
  // showing), the Mailbox turns to it once, unless a letter is moving, so a new letter and its gift
  // are the first thing seen.
  const restingRef = useRef(true);
  restingRef.current = phase === 'stack' || phase === 'reading';
  const turnedToMail = useRef(false);

  useEffect(() => {

    const refresh = () => {
      const next = mailboxLetters(locale);
      setLetters(next);
      const fresh = next.find((letter) => letter.id === openLetter) ?? next.find((letter) => letter.mail && (!letter.read || hasUnclaimedGift(letter.id)));
      if (fresh && !turnedToMail.current && restingRef.current) { turnedToMail.current = true; setSelectedLetterId(fresh.id); }
    };

    const stop = subscribeMailboxLetters(refresh);

    void syncMailbox();

    return stop;

  }, [locale, openLetter]);



  // Timer ref management for reliable cancellation without state race conditions

  const timerRefs = useRef<ReturnType<typeof setTimeout>[]>([]);



  const clearTimers = useCallback(() => {

    timerRefs.current.forEach((t) => clearTimeout(t));

    timerRefs.current = [];

  }, []);



  const addTimer = useCallback((fn: () => void, ms: number) => {

    const t = setTimeout(fn, ms);

    timerRefs.current.push(t);

    return t;

  }, []);



  useEffect(() => {

    return () => clearTimers();

  }, [clearTimers]);



  const isReading = visualState === 'reading' || phase === 'reading';



  // Currently active letter

  const activeLetter = useMemo(

    () => letters.find((l) => l.id === selectedLetterId) || letters[0],

    [letters, selectedLetterId]

  );



  const activeIndex = useMemo(

    () => letters.findIndex((l) => l.id === selectedLetterId),

    [letters, selectedLetterId]

  );



  // The open letter was deleted (here or on another device): show one that is still there.

  // (Set while rendering; once set, activeIndex is no longer negative.)
  if (letters.length && activeIndex < 0) setSelectedLetterId(letters[0].id);



  // A letter that is fully open has been read. Delete is offered only once the server has

  // recorded that (confirmLetterRead), never from this device's say-so alone.

  const openLetterId = phase === 'reading' ? activeLetter?.id : undefined;

  useEffect(() => {

    if (!openLetterId) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect -- a fully open letter is marked read once, then confirmed with the server
    markLetterAsRead(openLetterId);

    void confirmLetterRead(openLetterId);

  }, [openLetterId, markLetterAsRead]);

  // A personal letter is put away only once its gift is opened (the server refuses it before).
  const canDeleteOpenLetter = Boolean(openLetterId) && !isTransitioning && isLetterReadConfirmed(openLetterId as string)
    && !mustKeepLetter(openLetterId as string);



  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const [isDeleting, setIsDeleting] = useState(false);

  const [deleteError, setDeleteError] = useState('');

  const askDeleteOpenLetter = useCallback(() => {

    if (!openLetterId) return;

    setDeleteError(''); setDeleteTarget(openLetterId);

  }, [openLetterId]);

  const cancelDelete = useCallback(() => { setDeleteTarget(null); setDeleteError(''); }, []);

  const confirmDelete = useCallback(async () => {

    if (!deleteTarget || isDeleting) return;

    setIsDeleting(true); setDeleteError('');

    try {

      const index = letters.findIndex((l) => l.id === deleteTarget);

      const neighbour = letters[index + 1] ?? letters[index - 1];

      // Removed from the list only once the server has deleted it.

      await deleteReadLetter(deleteTarget);

      clearTimers();

      setPendingLetterId(null);

      setSelectedLetterId(neighbour?.id ?? '');

      // The letter closes: back to the resting stack of the letters that remain.

      setPhase('stack'); setVisualState('holding'); setTransitionStage('idle'); setIsTransitioning(false);

      setDeleteTarget(null);

    } catch {

      setDeleteError(DELETE_LETTER_COPY[locale].failed);

    } finally {

      setIsDeleting(false);

    }

  }, [deleteTarget, isDeleting, letters, locale]);



  // 2. Physical Switch Interaction Model:

  // Continuous, visibly physical choreography:

  // Envelope rises -> Flap opens -> Paper slides out -> Paper unfolds

  const handleSelectLetter = useCallback(

    (nextLetterId: string) => {

      if (isTransitioning) return;

      if (nextLetterId === selectedLetterId && isReading) return;



      clearTimers();



      if (!isReading && phase === 'stack') {

        // STATE 1 -> STATE 3: Opening from resting stack

        setSelectedLetterId(nextLetterId);

        setIsTransitioning(true);

        setVisualState('opening');

        setTransitionStage('sliding');



        // Stage A: Envelope lifts up & forward (260ms)

        setPhase('lifting');



        addTimer(() => {

          // Stage B: Flap hinges backward -180deg (320ms)

          setPhase('opening');



          addTimer(() => {

            // Stage C: Folded paper visibly slides upward out of pocket (380ms)

            // Deterministically mark as read upon confirmed physical extraction!

            markLetterAsRead(nextLetterId);

            setPhase('extracting');

            setTransitionStage('unfolding');



            addTimer(() => {

              // Stage D: Paper unfolds along fold creases into full reading letter (460ms)

              setPhase('unfolding');



              addTimer(() => {

                setPhase('reading');

                setVisualState('reading');

                setTransitionStage('idle');

                setIsTransitioning(false);

              }, 460);

            }, 380);

          }, 320);

        }, 260);

        return;

      }



      // STATE 3 -> STATE 3: Switching while in reading mode

      // Letter A closes -> Letter B opens (Zero hard swaps!)

      setIsTransitioning(true);

      setPendingLetterId(nextLetterId);

      setVisualState('opening');

      setTransitionStage('folding');



      // Step 1: Letter A collapses in height (320ms)

      setPhase('closing_fold');



      addTimer(() => {

        // Step 2: Paper A slides down into pocket (280ms)

        setPhase('closing_insert');



        addTimer(() => {

          // Step 3: Flap A hinges shut (240ms)

          setPhase('closing_flap');



          addTimer(() => {

            // Step 4: Switch identity to Letter B and lift envelope B!

            setSelectedLetterId(nextLetterId);

            setPendingLetterId(null);

            setPhase('lifting');

            setTransitionStage('sliding');



            addTimer(() => {

              // Flap B hinges backward (320ms)

              setPhase('opening');



              addTimer(() => {

                // Paper B visibly slides out of pocket (380ms)

                // Deterministically mark as read upon confirmed physical extraction!

                markLetterAsRead(nextLetterId);

                setPhase('extracting');

                setTransitionStage('unfolding');



                addTimer(() => {

                  // Paper B unfolds into full reading letter (460ms)

                  setPhase('unfolding');



                  addTimer(() => {

                    setPhase('reading');

                    setVisualState('reading');

                    setTransitionStage('idle');

                    setIsTransitioning(false);

                  }, 460);

                }, 380);

              }, 320);

            }, 260);

          }, 240);

        }, 280);

      }, 320);

    },

    [selectedLetterId, isReading, isTransitioning, phase, clearTimers, addTimer]

  );



  // Flip Next / Previous

  const handleNext = useCallback(() => {

    if (!letters.length) return;

    const nextIdx = (activeIndex + 1) % letters.length;

    handleSelectLetter(letters[nextIdx].id);

  }, [activeIndex, letters, handleSelectLetter]);



  const handlePrev = useCallback(() => {

    if (!letters.length) return;

    const prevIdx = (activeIndex - 1 + letters.length) % letters.length;

    handleSelectLetter(letters[prevIdx].id);

  }, [activeIndex, letters, handleSelectLetter]);



  // Toggle between State 1 (holding stack) and State 3 (reading letter)

  const handleToggleState = useCallback(() => {

    if (isTransitioning) return;

    clearTimers();



    if (isReading) {

      // Reverse process: Paper folds -> Paper slides in -> Flap closes -> Envelope settles

      setIsTransitioning(true);

      setVisualState('opening');

      setTransitionStage('folding');



      // Step 1: Paper folds into trifold dimensions (340ms)

      setPhase('closing_fold');



      addTimer(() => {

        // Step 2: Paper slides down into envelope pocket (300ms)

        setPhase('closing_insert');



        addTimer(() => {

          // Step 3: Flap hinges forward to closed position (280ms)

          setPhase('closing_flap');



          addTimer(() => {

            // Step 4: Envelope descends and settles into stack (240ms)

            setPhase('closing');



            addTimer(() => {

              setPhase('stack');

              setVisualState('holding');

              setTransitionStage('idle');

              setIsTransitioning(false);

            }, 240);

          }, 280);

        }, 300);

      }, 340);

    } else {

      // Forward process: Envelope lifts -> Flap opens -> Paper slides out -> Paper unfolds

      setIsTransitioning(true);

      setVisualState('opening');

      setTransitionStage('sliding');



      // Stage A: Envelope lifts up (260ms)

      setPhase('lifting');



      addTimer(() => {

        // Stage B: Flap hinges backward -180deg (320ms)

        setPhase('opening');



        addTimer(() => {

          // Stage C: Paper slides upward out of pocket (380ms)

          // Deterministically mark as read upon confirmed physical extraction!

          markLetterAsRead(selectedLetterId);

          setPhase('extracting');

          setTransitionStage('unfolding');



          addTimer(() => {

            // Stage D: Paper unfolds along creases into reading letter (460ms)

            setPhase('unfolding');



            addTimer(() => {

              setPhase('reading');

              setVisualState('reading');

              setTransitionStage('idle');

              setIsTransitioning(false);

            }, 460);

          }, 380);

        }, 320);

      }, 260);

    }

  }, [isReading, isTransitioning, clearTimers, addTimer]);



  const handleBackToGarden = useCallback(() => {

    if (router.canGoBack()) {

      router.back();

    } else {

      router.replace(__DEV__ ? '/garden-test' : '/');

    }

  }, []);



  const isWide = windowWidth >= 720;
  // Held sideways, Android's navigation keys (or a notch) take one end; SafeAreaView keeps clear of them on iOS only.
  const usableWidth = windowWidth - insets.left - insets.right;

  const contentWidth = isWide
    ? Math.min(usableWidth - 32, 840)
    : Math.min(usableWidth - 24, 420);




  const activeNightAsset = isPortrait ? BACKGROUND_NIGHT_PORTRAIT : BACKGROUND_NIGHT;



  return (

    <View style={styles.rootContainer}>

      {/* ── DAYTIME BACKGROUND LAYER ── */}

      <Image

        source={BACKGROUND_DAY}

        style={styles.backgroundCover}

        resizeMode="cover"

      />



      {/* ── ALIGNED NIGHTTIME BACKGROUND LAYER (1.8s smooth crossfade) ── */}

      <Animated.View pointerEvents="none"

        style={[styles.backgroundCover, styles.nightBackdrop, { opacity: nightLighting }]}>

        <NightBackdrop source={activeNightAsset} art={isPortrait ? NIGHT_PORTRAIT_ART : NIGHT_LANDSCAPE_ART}

          width={windowWidth} height={windowHeight} />

      </Animated.View>



      {/* ── Soft Atmospheric Background Focus Wash ── */}

      <View

        style={[

          styles.backgroundAtmosphereWash,

          isReading && styles.backgroundReadingFocusWash,

        ]}

        pointerEvents="none"

      />



      {/* ── Delicate Ambient Drifting Petals ── */}

      <FloatingPetalsOverlay />



      {/* ── Floating Glowing Golden Fireflies at Night ── */}

      <Animated.View

        style={[StyleSheet.absoluteFill, { opacity: nightLighting }]}

        pointerEvents="none"

      >

        <MailboxFirefliesOverlay />

      </Animated.View>



      {/* ── Warm Lantern Glow Radiating Upward from Center Table ── */}

      <Animated.View

        style={[styles.lanternWarmthOverlay, { opacity: nightLighting }]}

        pointerEvents="none"

      />



      {/* ── Cozy Hexagonal Wooden Lantern Resting on the Wooden Table (day; the night painting has its own lanterns) ── */}

      <Animated.View

        style={[

          styles.tableLanternContainer,

          {

            bottom: Math.max(34, insets.bottom + 14),

            opacity: nightLighting.interpolate({

              inputRange: [0, 0.4, 1],

              outputRange: [0.35, 0.15, 0],

            }),

          },

        ]}

        pointerEvents="none"

      >

        <Image

          source={LANTERN_NIGHT_ASSET}

          style={styles.tableLanternImage}

          resizeMode="contain"

        />

      </Animated.View>



      {/* NOTE: Single coherent pair of fairy hands is rendered directly from

          the cohesive painted background scene (BACKGROUND_DAY / activeNightAsset),

          eliminating any duplicated/overlapping hand layers. */}



      <SafeAreaView style={[styles.safeArea, Platform.OS === 'android' && { paddingLeft: insets.left, paddingRight: insets.right }]}>

        {/* ── SIMPLIFIED TOP HEADER: Light, Airy, Minimal Presence ── */}

        <View style={[styles.topHeader, { paddingTop: Math.max(10, insets.top) }]}>

          <Pressable

            accessibilityRole="button"

            accessibilityLabel="Close Mailbox"

            onPress={handleBackToGarden}

            style={({ pressed }) => [

              styles.backButton,

              pressed && styles.buttonPressed,

            ]}

          >

            <Text style={styles.backButtonText}>✕</Text>

          </Pressable>



          <View style={[styles.brandTitleContainer, { top: Math.max(12, insets.top + 2) }]}>

            <Text style={styles.brandLogo}>✿ PetalPal</Text>

          </View>



          <View style={styles.topRightActions}>

            {__DEV__ && (

              <Pressable

                accessibilityRole="button"

                accessibilityLabel="Toggle Night/Day scene"

                onPress={() => setNightOverride((prev) => !(prev ?? worldNight))}

                style={({ pressed }) => [

                  styles.devNightToggle,

                  pressed && styles.buttonPressed,

                ]}

              >

                <Text style={styles.devNightToggleText}>

                  {isNight ? '🌙' : '☀️'}

                </Text>

              </Pressable>

            )}



            <Pressable

              accessibilityRole="button"

              accessibilityLabel={

                isReading ? 'Fold mail into envelopes stack' : 'Open selected letter'

              }

              onPress={handleToggleState}

              disabled={letters.length === 0}

              style={({ pressed }) => [

                styles.modeToggleButton,

                pressed && styles.buttonPressed,

              ]}

            >

              <Text style={styles.modeToggleText}>

                {locale === 'zh-Hans' ? (isReading ? '收起 ✉️' : '阅读 📜') : (isReading ? 'Stack ✉️' : 'Read 📜')}

              </Text>

            </Pressable>

          </View>

        </View>



        {/* Note: HelpFeedbackTrigger and HelpFeedbackPanel are now globally mounted in the root application shell */}



        {/* ── MAIN FLOATING MAILBOX CANVAS (Center Above Palms) ── */}

        <View style={[styles.mainArea, { width: contentWidth }]}>

          <View style={styles.floatingCenterCluster}>

            {/* Gentle fairy magic radiance beneath the envelopes */}

            <MagicLevitationAura />



            {/* Dominant Unfolded Letter (State 3) or Floating Envelopes Stack (State 1) */}

            {letters.length === 0 ? (

              <View testID="mailbox-empty" style={styles.paginationPill}>

                <Text style={styles.paginationText}>

                  {locale === 'zh-Hans' ? '信箱里现在没有信。' : 'No letters in your mailbox right now.'}

                </Text>

              </View>

            ) : (

            <FloatingLetterStack

              letters={letters}

              selectedLetterId={selectedLetterId}

              visualState={visualState}

              phase={phase}

              transitionStage={transitionStage}

              onSelectLetter={handleSelectLetter}

              onToggleUnfold={handleToggleState}

              onDeleteActive={canDeleteOpenLetter ? askDeleteOpenLetter : undefined}

              maxContentWidth={contentWidth}

              maxContentHeight={Math.min(540, windowHeight * 0.68)}

            />

            )}

          </View>

        </View>



        {/* ── BOTTOM HUD: Botanical Pagination & Flipping ── */}

        <View style={[styles.bottomHud, { paddingBottom: Math.max(16, insets.bottom + 6) }]}>

          <View style={styles.paginationPill}>

            <Pressable

              accessibilityRole="button"

              accessibilityLabel="Previous letter"

              onPress={handlePrev}

              style={({ pressed }) => [

                styles.arrowBtn,

                pressed && styles.arrowBtnPressed,

              ]}

            >

              <Text style={styles.arrowBtnText}>‹</Text>

            </Pressable>



            <LetterCount letters={letters} index={activeIndex} locale={locale} disabled={isTransitioning || letters.length === 0} onPress={() => setIndexOpen(true)} />



            <Pressable

              accessibilityRole="button"

              accessibilityLabel="Next letter"

              onPress={handleNext}

              style={({ pressed }) => [

                styles.arrowBtn,

                pressed && styles.arrowBtnPressed,

              ]}

            >

              <Text style={styles.arrowBtnText}>›</Text>

            </Pressable>

          </View>

        </View>

      </SafeAreaView>

      {indexOpen ? <LetterIndex letters={letters} selectedId={selectedLetterId} locale={locale} onClose={() => setIndexOpen(false)}
        onSelect={id => { setIndexOpen(false); handleSelectLetter(id); }} /> : null}
      <DeleteLetterDialog visible={Boolean(deleteTarget)} busy={isDeleting} error={deleteError}

        onCancel={cancelDelete} onDelete={() => void confirmDelete()} />

    </View>

  );

});



const styles = StyleSheet.create({

  nightBackdrop: {

    overflow: 'hidden',

    backgroundColor: '#0E1A3A',

  },

  backgroundCover: {

    position: 'absolute',

    top: 0,

    left: 0,

    right: 0,

    bottom: 0,

    width: '100%',

    height: '100%',

  },

  rootContainer: {

    flex: 1,

    width: '100%',

    height: '100%',

    backgroundColor: '#16221E',

    overflow: 'hidden',

  },

  backgroundImage: {

    flex: 1,

    width: '100%',

    height: '100%',

    backgroundColor: '#2D3D32',

  },

  lanternWarmthOverlay: {

    position: 'absolute',

    bottom: 0,

    left: '15%',

    right: '15%',

    height: 280,

    zIndex: 1,

    ...Platform.select({

      web: {

        backgroundImage:

          'radial-gradient(ellipse at bottom center, rgba(255, 175, 45, 0.32) 0%, rgba(255, 160, 40, 0.12) 50%, transparent 80%)',

        filter: 'blur(10px)',

      },

      // `backgroundImage` and `filter` are the web's: a flat colour here showed as a box with hard sides.
      default: {
        experimental_backgroundImage:
          'radial-gradient(ellipse at 50% 100%, rgba(255, 175, 45, 0.30) 0%, rgba(255, 160, 40, 0.11) 38%, rgba(255, 160, 40, 0) 70%)',
      },

    }),

  },

  tableLanternContainer: {

    position: 'absolute',

    bottom: 44,

    left: 0,

    right: 0,

    alignItems: 'center',

    justifyContent: 'center',

    zIndex: 2,

    ...Platform.select({

      web: {

        filter: 'drop-shadow(0 0 24px rgba(255, 185, 60, 0.55))',

      },

    }),

  },

  tableLanternImage: {

    width: 140,

    height: 105,

  },

  devNightToggle: {

    paddingHorizontal: 10,

    paddingVertical: 5,

    borderRadius: 14,

    backgroundColor: 'rgba(255, 255, 255, 0.18)',

    borderWidth: 0.8,

    borderColor: 'rgba(255, 255, 255, 0.32)',

    marginRight: 8,

    alignItems: 'center',

    justifyContent: 'center',

  },

  devNightToggleText: {

    fontSize: 13,

  },

  backgroundAtmosphereWash: {

    ...StyleSheet.absoluteFill,

    backgroundColor: 'rgba(16, 24, 18, 0.16)',

    zIndex: 0,

    ...Platform.select({

      web: {

        transition: 'background-color 0.45s ease',

      },

    }),

  },

  backgroundReadingFocusWash: {

    backgroundColor: 'rgba(12, 18, 14, 0.40)',

    ...Platform.select({

      web: {

        backdropFilter: 'blur(3px)',

      },

    }),

  },

  safeArea: {

    flex: 1,

    justifyContent: 'space-between',

    alignItems: 'center',

    zIndex: 3,

  },

  topHeader: {

    width: '100%',

    paddingHorizontal: 16,

    paddingVertical: 10,

    flexDirection: 'row',

    justifyContent: 'space-between',

    alignItems: 'center',

    zIndex: 20,

  },

  backButton: {

    paddingHorizontal: 12,

    paddingVertical: 6,

    borderRadius: 16,

    backgroundColor: 'rgba(255, 255, 255, 0.16)',

    borderWidth: 0.8,

    borderColor: 'rgba(255, 255, 255, 0.22)',

    ...Platform.select({

      web: {

        backdropFilter: 'blur(8px)',

        transition: 'background-color 0.2s ease',

      },

    }),

  },

  backButtonText: {

    color: '#FFFFFF',

    fontSize: 12,

    fontWeight: '600',

    letterSpacing: 0.3,

  },

  brandTitleContainer: {

    position: 'absolute',

    left: 0,

    right: 0,

    top: 12,

    alignItems: 'center',

    justifyContent: 'center',

    pointerEvents: 'none',

  },

  brandLogo: {

    color: 'rgba(255, 255, 255, 0.95)',

    fontSize: 15,

    fontWeight: '600',

    letterSpacing: 0.8,

    fontFamily:

      Platform.OS === 'web'

        ? '"Playfair Display", "Cormorant Garamond", Georgia, serif'

        : Platform.OS === 'ios'

          ? 'Georgia'

          : 'serif',

    textShadowColor: 'rgba(0, 0, 0, 0.35)',

    textShadowOffset: { width: 0, height: 1 },

    textShadowRadius: 3,

  },

  topRightActions: {

    flexDirection: 'row',

    alignItems: 'center',

    gap: 8,

    zIndex: 25,

  },

  modeToggleButton: {

    paddingHorizontal: 12,

    paddingVertical: 6,

    borderRadius: 16,

    backgroundColor: 'rgba(255, 255, 255, 0.16)',

    borderWidth: 0.8,

    borderColor: 'rgba(255, 255, 255, 0.22)',

    ...Platform.select({

      web: {

        backdropFilter: 'blur(8px)',

        transition: 'background-color 0.2s ease',

      },

    }),

  },

  buttonPressed: {

    backgroundColor: 'rgba(255, 255, 255, 0.30)',

  },

  modeToggleText: {

    color: '#FFFFFF',

    fontSize: 11,

    fontWeight: '600',

    letterSpacing: 0.3,

  },

  mainArea: {

    flex: 1,

    justifyContent: 'center',

    alignItems: 'center',

    paddingVertical: 4,

  },

  floatingCenterCluster: {

    position: 'relative',

    width: '100%',

    alignItems: 'center',

    justifyContent: 'center',

  },

  bottomHud: {

    paddingBottom: 16,

    alignItems: 'center',

    zIndex: 20,

  },

  paginationPill: {

    flexDirection: 'row',

    alignItems: 'center',

    gap: 14,

    backgroundColor: 'rgba(20, 28, 22, 0.80)',

    paddingHorizontal: 16,

    paddingVertical: 6,

    borderRadius: 20,

    borderWidth: 1,

    borderColor: 'rgba(255, 255, 255, 0.25)',

    ...Platform.select({

      web: {

        backdropFilter: 'blur(8px)',

      },

    }),

  },

  arrowBtn: {

    width: 28,

    height: 28,

    borderRadius: 14,

    backgroundColor: 'rgba(255, 255, 255, 0.15)',

    alignItems: 'center',

    justifyContent: 'center',

    ...Platform.select({

      web: {

        transition: 'background-color 0.18s ease',

      },

    }),

  },

  arrowBtnPressed: {

    backgroundColor: 'rgba(255, 255, 255, 0.35)',

  },

  arrowBtnText: {

    color: '#FFFFFF',

    fontSize: 18,

    fontWeight: '700',

    lineHeight: 20,

  },

  paginationText: {

    color: '#E8F2EC',

    fontSize: 12,

    fontWeight: '600',

    letterSpacing: 1.1,

    fontFamily:

      Platform.OS === 'web'

        ? '"Cormorant Garamond", Georgia, serif'

        : Platform.OS === 'ios'

          ? 'Georgia'

          : 'serif',

  },

});



export default MailboxPage;

