# ROADWISE AI — Image Assets Manifest

All images are self-hosted in `/public/images/road/` with zero hotlinking.

| Slot ID | Treatment | Files | Source / Processing |
| --- | --- | --- | --- |
| `RW-01` | Wide + Annotated | `rw-01-hero-wide-{640,960,1280,1920}.jpg` | Outpainted upper sky, distant hills & wind turbines over `hero-before.jpg` |
| `RW-02` | Annotated | `rw-02-pothole-inspection-{640,960,1280}.jpg` | Lower-right 4:3 crop from `hero-before.jpg` |
| `RW-03` | Macro | `rw-03-macro-cracks-{640,960,1280}.jpg` | AI-generated (`road-cracks-macro.jpg`), 3:2 crop |
| `RW-04` | Macro | `rw-04-macro-aggregate-{640,960}.jpg` | 1:1 pothole interior crop from `hero-before.jpg` |
| `RW-05` | Annotated / Before | `rw-05-repair-before-{640,960,1280,1920}.jpg` | Matched before frame from `hero-before.jpg` |
| `RW-06` | Wide / After | `rw-06-repair-after-{640,960,1280,1920}.jpg` | AI-edited matched patch over `hero-before.jpg` |
| `RW-07` | Aerial Context | `rw-07-aerial-segment-{light,dark}-{640,960,1280}.jpg` | AI-generated (`road-recurrence.jpg`), light & pre-graded dark |
| `RW-08` | Aerial Context | `rw-08-aerial-network-{640,960}.jpg` | 4:3 crop from `road-recurrence.jpg` |
| `RW-09` | Activity (optional) | — | Omitted (not required) |
| `RW-10` | Environment (optional) | — | Omitted (not required) |
| `RW-11` | Wide Dusk | `rw-11-cta-dusk-{640,960,1280,1920}.jpg` | AI-generated (`road-cta-wide.jpg`), pre-graded dark `#161B26` |
| `RW-12` | Texture | `rw-12-asphalt-texture.jpg` | 256×256 seamless dark asphalt tile (`9.1 KB`) |
