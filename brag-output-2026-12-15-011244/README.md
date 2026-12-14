# ANNA-SETU product launch explainer

40-second motion-graphics film covering the 12 core workspace features. English on-screen explanations, cream-and-green branding, music and sparse sound effects; no narration or screenshots.

- `brag.mp4`: final 1920×1080, 30 fps video, with the cover baked into frame zero.
- `brag.jpg`: cover image.
- `composition/`: editable Hyperframes scenes and local assets.
- `build-film.py`: regenerates scene HTML, storyboard, brief and caption using only this folder.
- `delivery-verification.json`: final media metadata.

Rebuild the source with `python build-film.py`. With Hyperframes 0.10.44 and Node 22.19+ installed, run `npx hyperframes check --json`, `npx hyperframes preview`, or `npx hyperframes render --quality delivery --workers 1 --output ../brag.mp4` from `composition/`. FFmpeg/FFprobe are required for rendering. The Python generator needs only the standard library.

The composition uses the project's original mark and feature names. Graphics are illustrative, not live operational results. No backend, database, credential or application-port changes are needed.
