# F.2.10 equipment art sources

All armour shapes, bamboo lamellae, muted-gold bindings, cloth-shirt icon, glazed medicine bottle, amber liquid, red neck cord and small recovery leaves are original procedural artwork authored in this project. No downloaded third-party equipment textures or generated paid media are used. Runway was permitted by the user as a fallback; the existing original assets and small local canvases were sufficient for this iteration.

`gear-render.js` contains the authored source-frame armour polygons and paints them once at boot, using each original hero pose's visible torso and shoulder surfaces. `POSES.json` is the readable provenance copy; it is not fetched by the game. The torso attachment is independent from the sword/hand axis. The front, back and side surfaces and twisted attack poses have separately authored placements. Source alpha clips the new plates to the original character silhouette, while a restrained sample of original garment luminance gives the plates the same broad directional shade. The source hero atlases themselves are unchanged.

The runtime draws the armour inside the same body transform as the hero, after the body but before the independent sword and restored hand. Defaults draw no armour overlay. Caches are generated at twice the normal 62 CSS-pixel character size: 28 small overlay canvases and 3 reusable 192×192 equipment icon canvases. There is no frame-time pixel readback, colour filtering, image request or external CDN dependency.

The medicine drop uses the same glazed-bottle icon above a fixed floor contact shadow. A successful `potion-use` draws a small rear floor ring and three foreground leaves; these two layers consume the same real event and do not create a persistent shield, change health, or advance any timer. Simulation owns all healing, counts, cooldowns and equipment values.

The actual Canvas contact sheet and enlarged idle diagnostic are technical art checks. They do not replace final normal-gameplay camera screenshots, touch operation, or performance verification. The enlarged diagnostic is explicitly not proof of mobile viewing quality.


## F.3.1 Flowing Spring armour

`flowcoat` (流泉轻甲) is original procedural artwork derived from the same 28 authored torso masks. Its cool blue-grey lamellae, cold silver bindings and three-wave crest are painted in the original body coordinate system, before the independent sword and restored hand. Original bamboo and cloth drawing paths are retained. Each new flowcoat cache is tightly cropped to its alpha bounds, adding torso-sized surfaces instead of another set of full-source-resolution sprites. The flowcoat icon is a separately cached material/crest variation of the original armour design.

No third-party equipment image, new character atlas, downloaded model, Runway generation, gameplay-state mutation, or per-frame pixel readback is used. The gameplay effect (armour 1; medicine recovery cooldown 6 seconds) is defined by the shared catalogue and simulation rather than the artwork. The unique item is awarded only by a real, non-practice second-chapter boss victory.
