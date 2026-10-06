import { baseCss } from './base.js';
import { buttonCss } from './components/button.js';
import { choiceCss } from './components/choice.js';
import { displayCss } from './components/display.js';
import { feedbackCss } from './components/feedback.js';
import { fieldCss } from './components/field.js';
import { navigationCss } from './components/navigation.js';
import { overlayCss } from './components/overlay.js';
import { foundationCss } from './components/foundation.js';
import { motionCss } from './motion.js';

export {
  baseCss,
  foundationCss,
  buttonCss,
  choiceCss,
  displayCss,
  feedbackCss,
  fieldCss,
  navigationCss,
  overlayCss,
  motionCss,
};
export { findMotionViolations, type MotionViolation } from './motion-lint.js';
export { stateLayerCss } from './state-layer.js';

/** Every component rule; used by Lit shadow roots and written to dist/nexus.css for React. */
export const componentCss = [
  foundationCss,
  buttonCss,
  fieldCss,
  choiceCss,
  overlayCss,
  navigationCss,
  displayCss,
  feedbackCss,
  motionCss,
].join('\n');
export * from './behavior.js';
