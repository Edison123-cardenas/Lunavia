"""Read the lunar DEM in resumable GeoTIFF windows and assemble a local mosaic."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess

SOURCE = "https://pgda.gsfc.nasa.gov/data/LOLA_20mpp/LDEM_80S_20MPP_ADJ.TIF"
CENTRAL = (-134_000, 117_000, 121_000, -135_000)
OUTER_BANDS = (
    (-194_000, 178_000, 181_000, 117_000),
    (-194_000, 117_000, -134_000, -135_000),
    (121_000, 117_000, 181_000, -135_000),
    (-194_000, -135_000, 181_000, -196_000),
)
WINDOW_SIDE_M = 75_000


def windows(bounds):
    left, top, right, bottom = bounds
    for west in range(left, right, WINDOW_SIDE_M):
        for north in range(top, bottom, -WINDOW_SIDE_M):
            yield west, north, min(right, west + WINDOW_SIDE_M), max(bottom, north - WINDOW_SIDE_M)


def crop(path, bounds):
    if path.is_file() and path.stat().st_size > 0:
        return path
    temporary = path.with_suffix(".part.tif")
    command = [
        "gdal_translate", "-q", "--config", "CPL_VSIL_CURL_USE_HEAD", "NO",
        "--config", "GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR",
        "--config", "CPL_VSIL_CURL_CHUNK_SIZE", "65536",
        "--config", "GDAL_HTTP_TIMEOUT", "35",
        "--config", "GDAL_HTTP_MAX_RETRY", "2",
        "--config", "GDAL_HTTP_MULTIRANGE", "YES",
        "-of", "GTiff", "-projwin", *(str(coordinate) for coordinate in bounds),
        "-co", "TILED=YES", "-co", "COMPRESS=DEFLATE", "-co", "PREDICTOR=3",
        "/vsicurl/" + SOURCE, str(temporary),
    ]
    for attempt in range(3):
        try:
            subprocess.run(command, check=True)
            temporary.replace(path)
            print(f"Listo {path.name}", flush=True)
            return path
        except subprocess.CalledProcessError:
            temporary.unlink(missing_ok=True)
            if attempt == 2:
                raise
            print(f"Reintentando {path.name}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=Path("terrain/work/rasters"))
    args = parser.parse_args()
    output = args.output_dir.resolve()
    tiles = output / "regional_tiles"
    tiles.mkdir(parents=True, exist_ok=True)
    central = output / "LDEM_80S_20MPP_ADJ_120km.tif"
    extents = list(windows(CENTRAL)) if not central.is_file() else []
    extents += [window for band in OUTER_BANDS for window in windows(band)]
    with ThreadPoolExecutor(max_workers=3) as executor:
        futures = [
            executor.submit(crop, tiles / ("dem_" + "_".join(map(str, bounds)) + ".tif"), bounds)
            for bounds in extents
        ]
        sources = [task.result() for task in futures]
    if central.is_file():
        sources.insert(0, central)
    mosaic = output / "LDEM_80S_20MPP_ADJ_180km.vrt"
    subprocess.run(["gdalbuildvrt", "-q", "-overwrite", str(mosaic), *map(str, sources)], check=True)
    # Use a relative reference for the mosaic, leaving the source windows in place.
    print(mosaic)


if __name__ == "__main__":
    main()
