/**
 * lessons.ts
 * Purpose: the five micro-lessons of Learn mode as data, so one Lesson component renders
 * them all (playbook Prompt 6: "data-driven").
 * Serves: F7. Content checked against AHA 2025 Adult BLS; hands-only CPR is the default
 * for teens and lay rescuers. Plain language, short sentences, captions for every figure.
 */

/** Which original SVG figure a lesson uses (drawn in ui/components/LessonFigure.tsx). */
export type LessonFigureId = 'recognize' | 'call' | 'hands' | 'depthRate' | 'handsOnly';

/** One lesson. */
export interface Lesson {
  id: string;
  title: string;
  figure: LessonFigureId;
  /** Caption describing the figure (also read by screen readers). */
  caption: string;
  /** Three to four short points. */
  points: string[];
  /** The one thing to remember. */
  remember: string;
}

/** The five lessons, in order (playbook §9 F7). */
export const LESSONS: readonly Lesson[] = [
  {
    id: 'recognize',
    title: 'Recognize cardiac arrest',
    figure: 'recognize',
    caption: 'A person lying still. Tap their shoulders and shout to check for a response.',
    points: [
      'Make sure the scene is safe for you.',
      'Tap both shoulders and shout, “Are you OK?”',
      'Look for normal breathing. Gasping is not normal breathing.',
      'No response and not breathing normally means cardiac arrest.',
    ],
    remember: 'Unresponsive and not breathing normally: act now.',
  },
  {
    id: 'call',
    title: 'Call 911 and get an AED',
    figure: 'call',
    caption: 'A phone on speaker beside the person while someone runs for the AED.',
    points: [
      'Call 911, or point at one person and tell them to call.',
      'Put the phone on speaker so the dispatcher can coach you.',
      'Send someone for the AED (automated external defibrillator).',
      'Use the AED as soon as it arrives. It talks you through every step.',
    ],
    remember: 'Call, speaker on, send for the AED.',
  },
  {
    id: 'hands',
    title: 'Hand position',
    figure: 'hands',
    caption: 'Heel of one hand on the center of the chest, the other hand stacked on top.',
    points: [
      'Kneel beside the chest.',
      'Put the heel of one hand on the lower half of the breastbone, center of the chest.',
      'Stack the other hand on top and lace your fingers.',
      'Arms straight, shoulders directly over your hands.',
    ],
    remember: 'Center of the chest, arms straight, shoulders over hands.',
  },
  {
    id: 'depthRate',
    title: 'Depth, rate and recoil',
    figure: 'depthRate',
    caption: 'A ruler showing a 5 to 6 cm push, and a metronome at 110 beats a minute.',
    points: [
      'Push at least 5 cm (2 in) deep, but not more than 6 cm (2.4 in).',
      'Push 100 to 120 times a minute. ReStart clicks at 110.',
      'Let the chest come all the way back up after every push.',
      'Do not stop for more than a few seconds.',
    ],
    remember: 'Hard (5-6 cm), fast (100-120), let it rise.',
  },
  {
    id: 'handsOnly',
    title: 'Hands-only CPR',
    figure: 'handsOnly',
    caption: 'One rescuer doing continuous chest compressions while help is on the way.',
    points: [
      'If you are not trained in rescue breaths, do compressions only.',
      'Keep going until the AED is ready, help takes over, or the person starts breathing.',
      'Swap with another rescuer every 2 minutes if you can; tired arms push shallow.',
      'Rescue breaths are taught in a full CPR class. ReStart does not measure them.',
    ],
    remember: 'Push hard and fast in the center of the chest until help arrives.',
  },
];
