# Fab Air: how the sharp map pieces are made (rounds 63 and 64, 3 Dec 2026)

These scripts turn open laser-survey (LiDAR) heights into the sharp ground pictures and tall-building lists that Fab Air loads from `fabair/pack/`.
They were run in Claude's workspace, so the paths inside them point there (`/home/claude/work/lidar`, and the raw satellite tiles in `/home/claude/work/air/raw`). Change the paths to run them elsewhere. Python 3 with numpy, opencv, tifffile, imagecodecs, pyproj, scipy and fsspec.

| Step | Script | What it does |
|---|---|---|
| 1 | `prefetch.py` | England only: downloads 2 km blocks of the Environment Agency LIDAR Composite (first-return surface at 1 m; terrain and last-return surface at 2 m) from its public WCS service, eight at a time |
| 1 | `scot_get.py` | Scotland only: reads the 1 m overview of the Scottish Public Sector LiDAR Phase 5 tiles (5 km each) from the open data bucket |
| 1 | `wales_get.py NAME e0 n0 e1 n1` | Wales only: reads a window (British National Grid metres) of the all-Wales 1 m mosaics from DataMapWales and saves it beside the Scottish tiles |
| – | `bbox.py west south east north level` | Works out the grid rectangle and the map-piece rectangle for an area before fetching |
| 2 | `area.py name west south east north [level] [ea or scot] [metres per dot: 1 or 2] [relief strength]` | Renders the area: Sentinel-2 colour, with roofs, trees, relief shading and cast shadows drawn from the heights (`lib.py` holds the method) |
| 3 | `tiles.py name` | Cuts the render into the game's map pieces (`s14_*` at about 1.5 m a dot, or `s13_*` at about 3 m, plus `s12_*` overviews) |
| 4 | `towers.py name '[[lat,lon,radius],...]' minHeight` | Lists the tall buildings as boxes with measured heights (`towers_<name>.json`), skipping the places that have a hand-made landmark |

Then add the new rectangles to `MOS` and the city to `CITIES` in `fabair/air.js`.

Used so far:
- London: `area.py london -0.176 51.468 0.088 51.522` (level 14), towers from 35 m
- Edinburgh and the Forth: `area.py edinburgh -3.42 55.925 -3.13 56.012 13 scot`, towers from 28 m (the Forth bridges are skipped: the laser sees their cables as thin walls)
- Central Lake District (round 64): rendered at 2 m a dot with gentler relief shading, level 13, no towers. The map-piece rectangle is `[4020, 4030, 2611, 2617]`
- Manchester Airport (round 64): level 14, rectangle `[8086, 8091, 5308, 5312]`, towers from 22 m
- Cardiff Airport (round 64): `wales_get.py WCARDIFF 301904 164066 311868 171012`, then `area.py cardiff -3.40 51.375 -3.29 51.42 14 scot 1`, towers from 22 m
- Central Edinburgh at 1.5 m (round 67): `area.py edin14 -3.235 55.932 -3.150 55.982 14 scot 1`, level 14 only (`[8044, 8048, 5103, 5107]`); its level-12 overview is not used, so the 3 m level-13 pieces still serve from further off
- Belfast (round 67): `ni_get.py NBELFAST 332 372 340 379` reads only the 1 km tiles it needs out of OpenDataNI's four big zips (byte ranges, `rz.py`), averages 0.5 m to 1 m and moves it onto the British National Grid; then `STALE=1 CGAIN=1.17 area.py belfast -5.950 54.588 -5.850 54.632 14 scot 1` (STALE: a flat "building" that the newer satellite shows as grass is drawn as ground; CGAIN: brighter colour, as Belfast's satellite picture is dark), towers from 22 m with the Harland and Wolff cranes left out. Rectangles: level 14 `[7921, 7925, 5211, 5214]`, level 12 `[1980, 1981, 1302, 1303]`. The survey was flown on 18 March 2006, so newer buildings (Titanic Belfast, the Obel Tower) are missing
- Not used: the south end of Loch Lomond. Scottish LiDAR Phase 3 covers only 44% of that area and almost none of the loch itself

Sources and credits (all Open Government Licence v3.0, except the colour):
- England: Environment Agency LIDAR Composite DSM (first and last return) and DTM, 1 m. © Environment Agency copyright and/or database right 2022. All rights reserved.
- Scotland: Scottish Public Sector LiDAR Phase 5 DSM and DTM. Crown copyright Scottish Government and Fugro (2020).
- Wales: the all-Wales 1 m LiDAR DSM and DTM mosaics on DataMapWales. Contains Natural Resources Wales information © Natural Resources Wales and Database Right. All rights reserved. (The DataMapWales page for the mosaics gives the licence but no wording of its own, so this is the statement from the Natural Resources Wales LiDAR records: worth a check.)
- Northern Ireland: Belfast City LIDAR 2006 on OpenDataNI. The licence asks for this statement with anything made from it: "Belfast City LIDAR is provided by the Department for Infrastructure (Rivers) with the permission of the copyright owner, Cyient Europe Limited, and licensed under the Open Government Licence v3.0"
- Colour: Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016 and 2017), CC BY 4.0.

Trees and roofs are told apart by the gap between the laser's first and last echo (England) or by how green the satellite saw the spot (Scotland and Wales, which have no last-echo layer). `area.py` saves building heights only (`_n.npy`), so tall trees are not listed as towers.
