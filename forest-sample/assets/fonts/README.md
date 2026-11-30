# Forest UI font subsets

The game bundles two Chinese UI font subsets so headings and descriptions have
consistent forms across mobile browsers. They do not depend on a font CDN.

- `ui-serif.woff2`: derived from Noto Serif CJK SC Regular, collection index 2.
- `ui-sans.woff2`: derived from Noto Sans CJK SC Regular, collection index 2.
- Both modified fonts remain under SIL Open Font License 1.1. See `OFL.txt` for
  the full license and actual font copyright notices. `SOURCES.json` records
  the originals, font versions, hashes, modifications, coverage and output size.
- The derived family names are `Forest UI Serif` and `Forest UI Sans`; original
  copyright and license metadata remain in the fonts.

To rebuild in this workspace:

```sh
/usr/bin/python3 forest-sample/assets/fonts/build-subsets.py
```

The builder needs Python 3, fontTools and Brotli, plus the installed upstream
Noto CJK collections at the paths recorded in `SOURCES.json`. The system Python
already has these dependencies; the default workspace Python lacks Brotli.
The builder reads current Chinese/punctuation in `index.html`, `main.js`,
`simulation.js`, `style.css` `guardian-render.js` `relic-render.js`, `weapon-data.js` and `equipment-store.js`, ASCII characters, and planned UI wording in
`extra-copy.txt`. It writes only this font directory. Rerun after adding UI copy;
`characters.txt` and the missing-glyph lists make coverage reviewable.

Load these with `@font-face` and `font-display: swap`. Use the serif for headings,
card names and short atmosphere captions, and the sans face for descriptions,
health numbers and controls. The files contain the Regular weight; do not label
them as variable fonts or unrelated native weights.
