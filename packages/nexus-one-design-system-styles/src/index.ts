// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/src/index.ts
// Responsibility:   Implements index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
