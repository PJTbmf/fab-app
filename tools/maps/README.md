# Fab Air: how the sharp map pieces are made (round 63, 3 Dec 2026)

These scripts turn open laser-survey (LiDAR) heights into the sharp ground pictures and tall-building lists that Fab Air loads from `fabair/pack/`.
They were run in Claude's workspace, so the paths inside them point there (`/home/claude/work/lidar`, and the raw satellite tiles in `/home/claude/work/air/raw`). Change the paths to run them elsewhere. Python 3 with numpy, opencv, tifffile, imagecodecs, pyproj, scipy and fsspec.

| Step | Script | What it does |
|---|---|---|
| 1 | `prefetch.py` | England only: downloads 2 km blocks of the Environment Agency LIDAR Composite (first-return surface at 1 m; terrain and last-return surface at 2 m) from its public WCS service, eight at a time |
| 1 | `scot_get.py` | Scotland only: reads the 1 m overview of the Scottish Public Sector LiDAR Phase 5 tiles (5 km each) from the open data bucket |
| 2 | `area.py name west south east north [level] [scot]` | Renders the area: Sentinel-2 colour, with roofs, trees, relief shading and cast shadows drawn from the heights (`lib.py` holds the method) |
| 3 | `tiles.py name` | Cuts the render into the game's map pieces (`s14_*` at about 1.5 m a dot, or `s13_*` at about 3 m, plus `s12_*` overviews) |
| 4 | `towers.py name '[[lat,lon,radius],...]' minHeight` | Lists the tall buildings as boxes with measured heights (`towers_<name>.json`), skipping the places that have a hand-made landmark |

Then add the new rectangles to `MOS` and the city to `CITIES` in `fabair/air.js`.

Used so far:
- London: `area.py london -0.176 51.468 0.088 51.522` (level 14), towers from 35 m
- Edinburgh and the Forth: `area.py edinburgh -3.42 55.925 -3.13 56.012 13 scot`, towers from 28 m

Sources and credits (all Open Government Licence v3.0, except the colour):
- England: Environment Agency LIDAR Composite DSM (first and last return) and DTM, 1 m. © Environment Agency copyright and/or database right 2022. All rights reserved.
- Scotland: Scottish Public Sector LiDAR Phase 5 DSM and DTM. Crown copyright Scottish Government and Fugro (2020).
- Colour: Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016 and 2017), CC BY 4.0.

Trees and roofs are told apart by the gap between the laser's first and last echo (England) or by how green the satellite saw the spot (Scotland, which has no last-echo layer).
