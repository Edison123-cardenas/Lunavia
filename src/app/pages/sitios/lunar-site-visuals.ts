export interface LunarSiteVisual {
  image: string;
  alt: string;
  caption: string;
  sourceUrl: string;
  credit: string;
}

/** Imágenes de contexto regional: no son fotografías del centro exacto del ROI. */
export const LUNAR_SITE_VISUALS: Record<string, LunarSiteVisual> = {
  site01: {
    image: 'images/lunar/connecting-ridge.png',
    alt: 'Vista oblicua de la cresta que conecta Shackleton y de Gerlache, con laderas, cráteres y sombras.',
    caption: 'Cresta Shackleton–de Gerlache · imagen de contexto',
    sourceUrl: 'https://lroc.im-ldi.com/images/1247',
    credit: 'NASA/GSFC/ASU · LROC M1348682369LR',
  },
  site04: {
    image: 'images/lunar/shackleton-rim.jpg',
    alt: 'Visualización del cráter Shackleton a partir de datos LOLA, con el borde, cráteres secundarios y sombras sobre el terreno.',
    caption: 'Entorno de Shackleton · visualización LOLA',
    sourceUrl: 'https://svs.gsfc.nasa.gov/4716/',
    credit: 'NASA Scientific Visualization Studio · LRO/LOLA',
  },
};
