// Vite-only: the Figma-exported templates as strings. Node tests read the .svg files with fs instead.
import type {PackForm,PackLayoutV3} from '../packTemplates.ts';
import fullBand from './surface-full-band.svg?raw';
import fullSticker from './surface-full-sticker.svg?raw';
import stampBand from './surface-stamp-band.svg?raw';
import stampSticker from './surface-stamp-sticker.svg?raw';
import splitBand from './surface-split-band.svg?raw';
import splitSticker from './surface-split-sticker.svg?raw';
import typeBand from './surface-type-band.svg?raw';
import typeSticker from './surface-type-sticker.svg?raw';
import cradle from './form-cradle.svg?raw';
import bag from './form-bag.svg?raw';
import tray from './form-tray.svg?raw';
import box from './form-box.svg?raw';

export const SURFACE_TEMPLATES:Record<PackLayoutV3,Record<'band'|'sticker',string>>={
 full:{band:fullBand,sticker:fullSticker},
 stamp:{band:stampBand,sticker:stampSticker},
 split:{band:splitBand,sticker:splitSticker},
 type:{band:typeBand,sticker:typeSticker},
};
export const FORM_TEMPLATES:Record<PackForm,string>={cradle,bag,tray,box};
