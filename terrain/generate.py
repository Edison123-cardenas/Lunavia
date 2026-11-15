"""Generate a 360-degree lunar terrain horizon from co-registered LOLA DEMs."""

import argparse
from contextlib import ExitStack
import json
from pathlib import Path

import numpy as np

from raster_cells import RasterCells

RADIUS = 1_737_400
SITES = {
    "site01": (-89.46, 222.13, (-11657.5, -12637.5, -10167.5, -11492.5)),
    "site04": (-89.77, 203.29, (-2842.5, -6802.5, -2627.5, -5902.5)),
}


def ray(latitude, longitude, azimuth, distances):
    """Spherical direct geodesic followed by south polar stereographic projection."""
    lat, lon, az = np.radians([latitude, longitude, azimuth])
    arc = distances / RADIUS
    phi = np.arcsin(np.sin(lat) * np.cos(arc) + np.cos(lat) * np.sin(arc) * np.cos(az))
    lam = lon + np.arctan2(
        np.sin(az) * np.sin(arc) * np.cos(lat),
        np.cos(arc) - np.sin(lat) * np.sin(phi),
    )
    rho = 2 * RADIUS * np.tan(np.pi / 4 + phi / 2)
    return rho * np.sin(lam), rho * np.cos(lam)


def sight_angle(distances, terrain, observer):
    arc = distances / RADIUS
    radial = RADIUS + terrain
    vertical = terrain - observer - 2 * radial * np.sin(arc / 2) ** 2
    return np.degrees(np.arctan2(vertical, radial * np.sin(arc)))


def load_dem(dataset, x, y, reach):
    from rasterio.windows import Window, from_bounds
    from pyproj import CRS

    expected = CRS.from_proj4(
        "+proj=stere +lat_0=-90 +lat_ts=-90 +lon_0=0 +R=1737400 +units=m"
    )
    keys = ("proj", "lat_0", "lat_ts", "lon_0", "x_0", "y_0", "R", "units")
    actual_params = CRS.from_user_input(dataset.crs).to_dict() if dataset.crs else {}
    expected_params = expected.to_dict()
    if any(actual_params.get(key) != expected_params.get(key) for key in keys):
        raise ValueError(f"Unexpected projection in {dataset.name}")
    transform = dataset.transform
    if transform.b or transform.d or transform.a <= 0 or transform.e >= 0:
        raise ValueError("Expected a north-up DEM")
    pad = reach * 1.01 + 2 * max(dataset.res)
    left, bottom, right, top = dataset.bounds
    bounds = max(left, x-pad), max(bottom, y-pad), min(right, x+pad), min(top, y+pad)
    if bounds[0] >= bounds[2] or bounds[1] >= bounds[3]:
        raise ValueError(f"DEM misses the requested area: {dataset.name}")
    window = from_bounds(*bounds, transform=transform).round_offsets().round_lengths()
    scale, offset = dataset.scales[0], dataset.offsets[0]

    def read_block(column, row, width, height):
        block = Window(window.col_off + column, window.row_off + row, width, height)
        pixels = dataset.read(1, window=block, masked=True)
        if not np.issubdtype(pixels.dtype, np.floating):
            pixels = pixels.astype("float64")
        pixels = pixels.filled(np.nan)
        if scale != 1 or offset != 0:
            pixels = pixels.astype("float64") * scale + offset
        return pixels

    cells = RasterCells(int(window.width), int(window.height), read_block)
    return cells, dataset.window_transform(window)


def bilinear(dem, x, y):
    pixels, transform = dem
    x, y = np.asarray(x), np.asarray(y)
    cols = (x - transform.c) / transform.a - 0.5
    rows = (y - transform.f) / transform.e - 0.5
    c, r = np.floor(cols).astype(int), np.floor(rows).astype(int)
    inside = (r >= 0) & (c >= 0) & (r + 1 < pixels.height) & (c + 1 < pixels.width)
    result = np.full(x.shape, np.nan)
    c0, r0 = c[inside], r[inside]
    dx, dy = cols[inside] - c0, rows[inside] - r0
    result[inside] = (
        (1-dy) * ((1-dx)*pixels.values(r0, c0) + dx*pixels.values(r0, c0 + 1))
        + dy * ((1-dx)*pixels.values(r0 + 1, c0) + dx*pixels.values(r0 + 1, c0 + 1))
    )
    return result


def generate(args):
    import rasterio

    latitude, longitude, (left, bottom, right, top) = SITES[args.site]
    x, y = ray(latitude, longitude, 0, 0)
    if not (left <= x <= right and bottom <= y <= top):
        raise ValueError("Observer falls outside the published ROI bounds")
    with ExitStack() as stack:
        stack.enter_context(rasterio.Env(GDAL_CACHEMAX=64 * 1024 * 1024))
        sources = [stack.enter_context(rasterio.open(path)) for path in args.dem]
        dems = [load_dem(ds, x, y, args.reach_m) for ds in sources]
        metadata = [
            {"file": Path(ds.name).name, "pixelSizeM": list(ds.res)}
            for ds in sources
        ]

        def sample(px, py):
            values = bilinear(dems[0], px, py)
            for dem in dems[1:]:
                missing = ~np.isfinite(values)
                values[missing] = bilinear(dem, px[missing], py[missing])
            return values

        ground = bilinear(dems[0], np.array([x]), np.array([y]))[0]
        if not np.isfinite(ground):
            raise ValueError("Primary DEM must cover the observer")
        observer = ground + args.height_m
        distances = np.append(np.arange(args.step_m, args.reach_m, args.step_m), args.reach_m)
        angles, peak_distances = [], []
        for azimuth in range(360):
            px, py = ray(latitude, longitude, azimuth, distances)
            heights = sample(px, py)
            if not np.isfinite(heights).all():
                distance = distances[np.flatnonzero(~np.isfinite(heights))[0]]
                raise ValueError(f"Missing DEM data at {azimuth} deg and {distance:g} m")
            elevations = sight_angle(distances, heights, observer)
            peak = int(np.argmax(elevations))
            angles.append(float(elevations[peak]))
            peak_distances.append(float(distances[peak]))

        return {
            "siteId": args.site,
            "latitudeDeg": latitude,
            "longitudeEastDeg": longitude,
            "observerHeightAboveGroundM": args.height_m,
            "observerHeightAboveReferenceM": float(observer),
            "frame": "MOON_ME / DE421",
            "projection": "South polar stereographic",
            "lunarRadiusM": RADIUS,
            "reachM": args.reach_m,
            "stepM": args.step_m,
            "interpolation": "bilinear",
            "sourcesByPriority": metadata,
            "azimuthConvention": "degrees clockwise from local north",
            "elevationDeg": angles,
            "peakDistanceM": peak_distances,
            "validated": False,
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", choices=SITES)
    parser.add_argument("--dem", action="append", required=True, help="Highest priority first")
    parser.add_argument("--height-m", type=float, required=True)
    parser.add_argument("--reach-m", type=float, default=20_000)
    parser.add_argument("--step-m", type=float, default=2.5)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if not all(np.isfinite([args.height_m, args.step_m, args.reach_m])):
        parser.error("height, step and reach must be finite")
    if args.height_m < 0 or not 0 < args.step_m <= args.reach_m:
        parser.error("expected height >= 0 and 0 < step <= reach")
    try:
        profile = generate(args)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(profile, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()

