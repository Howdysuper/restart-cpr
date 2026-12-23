/**
 * synthetic.ts (test helper)
 * Purpose: generate realistic fake compression signals with a KNOWN true depth and rate,
 * so tests can prove the pipeline recovers them (playbook §18.1 "Unit test that proves it").
 * The same generator powers the in-app Demo mode (src/sensing/simulatedSource.ts).
 */
export {
  syntheticSamples,
  syntheticVerticalAccel,
  seededGaussian,
} from '../../src/sensing/synthetic';
