export type ImageTreatment = 'wide' | 'aerial' | 'macro' | 'annotated';

export interface ImageSlot {
  id: string;
  treatment: ImageTreatment;
  src: string;
  srcSet: string;
  sizes: string;
  width: number;
  height: number;
  alt: string;
  focalPoint: string;
  vanishingPoint?: { vx: string; hy: string };
  placeholderColor: string;
  caption?: string;
}

export const IMAGE_MANIFEST: Record<string, ImageSlot> = {
  'RW-01': {
    id: 'RW-01',
    treatment: 'wide',
    src: '/images/road/rw-01-hero-wide-1280.jpg',
    srcSet:
      '/images/road/rw-01-hero-wide-640.jpg 640w, /images/road/rw-01-hero-wide-960.jpg 960w, /images/road/rw-01-hero-wide-1280.jpg 1280w, /images/road/rw-01-hero-wide-1920.jpg 1920w',
    sizes: '100vw',
    width: 1920,
    height: 1080,
    alt: 'Weathered two-lane asphalt highway receding toward distant hills and wind turbines under a soft blue-grey sky, with a foreground pothole in the right lane',
    focalPoint: '50% 58%',
    vanishingPoint: { vx: '50%', hy: '45%' },
    placeholderColor: '#E8ECF2',
    caption: 'SEG-04 · CH 0+240 · 12.9716° N, 77.5946° E · Illustrative detection',
  },
  'RW-02': {
    id: 'RW-02',
    treatment: 'annotated',
    src: '/images/road/rw-02-pothole-inspection-960.jpg',
    srcSet:
      '/images/road/rw-02-pothole-inspection-640.jpg 640w, /images/road/rw-02-pothole-inspection-960.jpg 960w, /images/road/rw-02-pothole-inspection-1280.jpg 1280w',
    sizes: '(max-width: 1024px) 100vw, 55vw',
    width: 960,
    height: 720,
    alt: 'Close inspection view of the right-lane pothole beside the dashed centre line',
    focalPoint: '55% 60%',
    placeholderColor: '#CBD0D8',
  },
  'RW-03': {
    id: 'RW-03',
    treatment: 'macro',
    src: '/images/road/rw-03-macro-cracks-960.jpg',
    srcSet:
      '/images/road/rw-03-macro-cracks-640.jpg 640w, /images/road/rw-03-macro-cracks-960.jpg 960w, /images/road/rw-03-macro-cracks-1280.jpg 1280w',
    sizes: '(max-width: 1024px) 100vw, 45vw',
    width: 960,
    height: 640,
    alt: 'Low-angle macro view of fine branching crack networks across weathered grey asphalt',
    focalPoint: '50% 50%',
    placeholderColor: '#D4D8DF',
  },
  'RW-04': {
    id: 'RW-04',
    treatment: 'macro',
    src: '/images/road/rw-04-macro-aggregate-640.jpg',
    srcSet:
      '/images/road/rw-04-macro-aggregate-640.jpg 640w, /images/road/rw-04-macro-aggregate-960.jpg 960w',
    sizes: '240px',
    width: 640,
    height: 640,
    alt: 'Close view of broken asphalt edge and exposed road aggregate inside a pothole',
    focalPoint: '50% 50%',
    placeholderColor: '#AEB4BE',
  },
  'RW-05': {
    id: 'RW-05',
    treatment: 'annotated',
    src: '/images/road/rw-05-repair-before-1280.jpg',
    srcSet:
      '/images/road/rw-05-repair-before-640.jpg 640w, /images/road/rw-05-repair-before-960.jpg 960w, /images/road/rw-05-repair-before-1280.jpg 1280w, /images/road/rw-05-repair-before-1920.jpg 1920w',
    sizes: '100vw',
    width: 1920,
    height: 1080,
    alt: 'Before repair: weathered asphalt road with foreground pothole in right lane',
    focalPoint: '50% 70%',
    placeholderColor: '#D8DCE3',
  },
  'RW-06': {
    id: 'RW-06',
    treatment: 'wide',
    src: '/images/road/rw-06-repair-after-1280.jpg',
    srcSet:
      '/images/road/rw-06-repair-after-640.jpg 640w, /images/road/rw-06-repair-after-960.jpg 960w, /images/road/rw-06-repair-after-1280.jpg 1280w, /images/road/rw-06-repair-after-1920.jpg 1920w',
    sizes: '100vw',
    width: 1920,
    height: 1080,
    alt: 'After repair: freshly rolled darker asphalt patch in the exact same camera position and framing',
    focalPoint: '50% 70%',
    placeholderColor: '#C9CDD6',
  },
  'RW-07-LIGHT': {
    id: 'RW-07-LIGHT',
    treatment: 'aerial',
    src: '/images/road/rw-07-aerial-segment-light-960.jpg',
    srcSet:
      '/images/road/rw-07-aerial-segment-light-640.jpg 640w, /images/road/rw-07-aerial-segment-light-960.jpg 960w, /images/road/rw-07-aerial-segment-light-1280.jpg 1280w',
    sizes: '(max-width: 1024px) 100vw, 45vw',
    width: 960,
    height: 411,
    alt: 'High-angle road segment view showing an older repair patch beside fresh surface cracking',
    focalPoint: '50% 50%',
    placeholderColor: '#D0D5DD',
  },
  'RW-07-DARK': {
    id: 'RW-07-DARK',
    treatment: 'aerial',
    src: '/images/road/rw-07-aerial-segment-dark-1280.jpg',
    srcSet:
      '/images/road/rw-07-aerial-segment-dark-640.jpg 640w, /images/road/rw-07-aerial-segment-dark-960.jpg 960w, /images/road/rw-07-aerial-segment-dark-1280.jpg 1280w',
    sizes: '(max-width: 1024px) 100vw, 60vw',
    width: 1280,
    height: 548,
    alt: 'Dark-graded high-angle road segment context showing an older repair patch beside a newly reported defect',
    focalPoint: '50% 50%',
    placeholderColor: '#161B26',
  },
  'RW-08': {
    id: 'RW-08',
    treatment: 'aerial',
    src: '/images/road/rw-08-aerial-network-960.jpg',
    srcSet:
      '/images/road/rw-08-aerial-network-640.jpg 640w, /images/road/rw-08-aerial-network-960.jpg 960w',
    sizes: '(max-width: 1024px) 100vw, 55vw',
    width: 960,
    height: 720,
    alt: 'High-angle road segment context for illustrative report pin locations',
    focalPoint: '50% 50%',
    placeholderColor: '#CFD4DC',
  },
  'RW-11': {
    id: 'RW-11',
    treatment: 'wide',
    src: '/images/road/rw-11-cta-dusk-1280.jpg',
    srcSet:
      '/images/road/rw-11-cta-dusk-640.jpg 640w, /images/road/rw-11-cta-dusk-960.jpg 960w, /images/road/rw-11-cta-dusk-1280.jpg 1280w, /images/road/rw-11-cta-dusk-1920.jpg 1920w',
    sizes: '100vw',
    width: 1920,
    height: 960,
    alt: 'Dusk-graded wide perspective of an empty two-lane asphalt highway receding to the horizon',
    focalPoint: '50% 55%',
    vanishingPoint: { vx: '50%', hy: '45%' },
    placeholderColor: '#161B26',
  },
  'RW-12': {
    id: 'RW-12',
    treatment: 'macro',
    src: '/images/road/rw-12-asphalt-texture.jpg',
    srcSet: '/images/road/rw-12-asphalt-texture.jpg 256w',
    sizes: '256px',
    width: 256,
    height: 256,
    alt: 'Seamless dark asphalt surface texture tile',
    focalPoint: '50% 50%',
    placeholderColor: '#161B26',
  },
};
