# F.2.9 weapon rendering

The blue-silver 青锋剑 and broad dark-iron 玄铁剑 are original procedural vector designs by this project. There are no downloaded or third-party weapon textures. `weapon-render.js` creates two small supersampled blade/guard canvases at boot and reuses the same shapes for inventory icons and game poses.

The approved original hero sprites embed an old silver blade. `POSES.json` records the hand-authored original guard, tip, right-hand grip and tight metal-removal polygons for all 28 direction/state poses. At boot, the renderer crops each source pose, clears the old metal only inside those polygons, retains the original skin and common wrapped leather grip, repairs only a small clothing stripe with opaque original cloth on both sides, then draws the chosen independent blade and guard at the original attachment. Original atlas files stay byte-identical. Only the old-metal mask area is altered in cached body images; the source feet, scale, silhouette outside it, clothes, face and animation state are unchanged.

Cached body poses are generated at twice the normal CSS size (62px body), avoiding extra large full-source-resolution copies. Hand restoration patches are small cropped canvases. No readback or recoloring happens during a game frame.

This is a 2.5D runtime weapon replacement; it is not a new character model or a claim of new skeletal animation. Existing animation timing remains in simulation/combat-render.
