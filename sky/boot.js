// The live sky behind the valuescommons.org front page. The seven files beside this one are copied
// unchanged from the family's design system (C:\websites\packages\design-system\sky, as of websites
// commit 2e787df of 2026-10-13, which opens the sky over the reader's time zone, plus zones.js), where scripts/sky-audit.mjs holds its positions against JPL Horizons. Edit them
// there and copy them here again; never fork them in this folder.
import { mountSky } from './sky.js';
mountSky();
