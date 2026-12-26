"""Pack the CC0 NOAA NCEI ETOPO 2022 surface grid (60 arcseconds) for offline contours.

Source: https://doi.org/10.25921/fd45-gt74
Download: https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif
Usage: uv run --with numpy --with rasterio pack-terrain.py INPUT.tif elevation.bin.gz

The gzip stream contains 7200 x 3600 unsigned bytes in row-major order. Cell
(x, y) is centered at longitude -180 + (x + 0.5)/20 and latitude 90 - (y + 0.5)/20.
The approximate elevation in metres is (byte / 2.65)**2. Sea depths map to zero.
"""

import argparse
import gzip

import numpy as np
import rasterio
from rasterio.windows import Window


def pack(source, destination):
    with rasterio.open(source) as dem:
        if (
            (dem.width, dem.height, dem.count) != (21600, 10800, 1)
            or dem.transform != rasterio.Affine(1 / 60, 0, -180, 0, -1 / 60, 90)
            or dem.tags().get("AREA_OR_POINT") != "Area"
        ):
            raise ValueError("Expected the global, pixel-registered ETOPO 2022 60s surface grid")

        # Process strips to avoid loading the full 933 MB source raster.
        terrain = np.empty((3600, 7200), dtype="u1")
        for y in range(0, 3600, 64):
            rows = terrain[y : y + 64]
            block = dem.read(1, window=Window(0, y * 3, 21600, len(rows) * 3))
            if not np.isfinite(block).all() or np.any(block == dem.nodata):
                raise ValueError(f"Missing elevation data near output row {y}")

            # Average signed heights before clipping coastal cells to sea level.
            elevation = block.reshape(len(rows), 3, 7200, 3).mean(axis=(1, 3), dtype=np.float64)
            rows[:] = np.rint(np.sqrt(np.clip(elevation, 0, 9000)) * 2.65).astype("u1")

    # Omit the filename and timestamp to make the stream reproducible.
    with open(destination, "wb") as raw:
        with gzip.GzipFile(filename="", mode="wb", fileobj=raw, compresslevel=9, mtime=0) as out:
            out.write(terrain)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Pack NOAA ETOPO 2022 as a 3-arcminute terrain grid.")
    parser.add_argument("source", metavar="INPUT.tif")
    parser.add_argument("destination", metavar="OUTPUT.bin.gz")
    args = parser.parse_args()
    pack(args.source, args.destination)
