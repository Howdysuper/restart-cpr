/**
 * scenarios.ts
 * Purpose: story drills that train decisions (call 911, send for the AED) before hands.
 * Serves: F9. Data-driven: each scenario is a short story, timed decisions, then a
 * compression segment. Narration slots are text now; the team can record original audio.
 */

/** One timed decision. */
export interface Decision {
  prompt: string;
  /** Seconds the learner has to choose. */
  timeLimitS: number;
  options: { text: string; correct: boolean; feedback: string }[];
}

/** One scenario. */
export interface Scenario {
  id: string;
  title: string;
  setting: string;
  story: string;
  decisions: Decision[];
  /** Compression segment length after the decisions. */
  compressionS: number;
  /** Bystander lines shown during compressions to practice staying focused. */
  distractions: string[];
}

/** The scenario library. */
export const SCENARIOS: readonly Scenario[] = [
  {
    id: 'kitchen',
    title: 'Grandpa in the kitchen',
    setting: 'Home, evening',
    story:
      'You hear a thud from the kitchen. Your grandfather is on the floor. He does not answer when you call his name.',
    decisions: [
      {
        prompt: 'What do you do first?',
        timeLimitS: 10,
        options: [
          {
            text: 'Check the scene is safe, then tap and shout',
            correct: true,
            feedback: 'Right call. Safety first, then check for a response.',
          },
          {
            text: 'Get him a glass of water',
            correct: false,
            feedback: 'Not quite yet. He may be in cardiac arrest; check for a response first.',
          },
          {
            text: 'Wait a minute to see if he wakes up',
            correct: false,
            feedback: 'Not quite yet. Every minute without CPR lowers survival. Check now.',
          },
        ],
      },
      {
        prompt: 'He does not respond and is only gasping. Next?',
        timeLimitS: 10,
        options: [
          {
            text: 'Call 911 on speaker and start compressions',
            correct: true,
            feedback: 'Right call. Gasping is not normal breathing.',
          },
          {
            text: 'Text a family member',
            correct: false,
            feedback: 'Not quite yet. 911 first; the dispatcher will coach you.',
          },
          {
            text: 'Put a pillow under his head',
            correct: false,
            feedback: 'Not quite yet. Keep him flat on the floor and start compressions.',
          },
        ],
      },
    ],
    compressionS: 60,
    distractions: [
      '“Is he going to be OK?”',
      '“Should I call Mom?”',
      '“The ambulance is 6 minutes away.”',
    ],
  },
  {
    id: 'practice',
    title: 'Teammate at practice',
    setting: 'Gym, afternoon',
    story:
      'During drills a teammate collapses and is not moving. The coach is across the gym. There is an AED cabinet by the door.',
    decisions: [
      {
        prompt: 'Your teammate is unresponsive. Who does what?',
        timeLimitS: 10,
        options: [
          {
            text: 'Point at someone: “You, call 911.” Another: “You, get the AED.”',
            correct: true,
            feedback:
              'Right call. Name a person for each job so nobody assumes someone else did it.',
          },
          {
            text: 'Shout “Someone call 911!”',
            correct: false,
            feedback:
              'Not quite yet. In a crowd, everyone waits for someone else. Point at one person.',
          },
          {
            text: 'Run to find the coach',
            correct: false,
            feedback: 'Not quite yet. Stay, send others, and start compressions.',
          },
        ],
      },
      {
        prompt: 'The AED arrives while you are pushing. Now?',
        timeLimitS: 10,
        options: [
          {
            text: 'Turn it on and follow its voice; keep pushing until it says stand clear',
            correct: true,
            feedback: 'Right call. Minimize the pause in compressions.',
          },
          {
            text: 'Stop compressions and read the manual',
            correct: false,
            feedback:
              'Not quite yet. The AED talks you through it; keep pushing while someone sets it up.',
          },
        ],
      },
    ],
    compressionS: 60,
    distractions: ['“Coach is coming!”', '“AED pads are on.”', '“Keep going, you’re doing great.”'],
  },
];
