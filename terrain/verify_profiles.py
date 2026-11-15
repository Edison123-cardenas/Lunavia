"""Verify a generated profile with independent geodesics, 3-D vectors and QGIS checks."""

import argparse
import json
import math
from pathlib import Path

import numpy as np
from osgeo import gdal
from pyproj import CRS, Geod, Transformer
from qgis.core import QgsApplication, QgsPointXY, QgsRasterLayer, Qgis

from raster_cells import RasterCells

FRAME = "MOON_ME / DE421"
RADIUS = 1_737_400
AZIMUTH_CONVENTION = "degrees clockwise from local north"
ANGLE_TOLERANCE_DEG = 1e-5  # Numerical agreement between methods, in degrees.
HEIGHT_TOLERANCE_M = 1e-3
NORTH = (0, 90, 180, 270)
SPHERE = f"+R={RADIUS}"
PROJECTION = CRS.from_proj4(f"+proj=stere +lat_0=-90 +lat_ts=-90 +lon_0=0 {SPHERE} +units=m")
PROJECT = Transformer.from_crs(CRS.from_proj4(f"+proj=longlat {SPHERE}"), PROJECTION, always_xy=True)
GEODESIC = Geod(a=RADIUS, b=RADIUS)


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, allow_nan=False) + "\n", encoding="utf-8")


class ElevationRaster:
    def __init__(self, path):
        self.path = path
        dataset = gdal.Open(str(path), gdal.GA_ReadOnly)
        if dataset is None:
            raise ValueError(f"Could not open {path}")
        self.transform = dataset.GetGeoTransform()
        self.w, self.h = dataset.RasterXSize, dataset.RasterYSize
        crs = CRS.from_wkt(dataset.GetProjection()).to_dict()
        for key, value in PROJECTION.to_dict().items():
            if key in ("proj", "lat_0", "lat_ts", "lon_0", "x_0", "y_0", "R", "units"):
                if crs.get(key) != value:
                    raise ValueError(f"Bad lunar projection in {path}: {key}")
        if self.transform[2] or self.transform[4] or self.transform[1] <= 0 or self.transform[5] >= 0:
            raise ValueError(f"Expected a north-up DEM in {path}")
        self.dataset = dataset
        band = dataset.GetRasterBand(1)
        self.scale = 1 if band.GetScale() is None else band.GetScale()
        self.offset = 0 if band.GetOffset() is None else band.GetOffset()
        self.nodata = band.GetNoDataValue()
        self.cells = RasterCells(self.w, self.h, band.ReadAsArray)
        self.layer = QgsRasterLayer(str(path), path.stem)
        if not self.layer.isValid():
            raise ValueError(f"QGIS could not open {path}")

    def grid(self, x, y):
        x0, width, _, y0, _, height = self.transform
        col = (x - x0) / width - 0.5
        row = (y - y0) / height - 0.5
        return col, row

    def sample(self, x, y):
        col, row = self.grid(x, y)
        c = np.floor(col).astype(int)
        r = np.floor(row).astype(int)
        usable = (r >= 0) & (r < self.h - 1) & (c >= 0) & (c < self.w - 1)
        result = np.full(np.shape(x), np.nan)
        c0, r0 = c[usable], r[usable]
        cx, ry = (col - c)[usable], (row - r)[usable]
        cells = self.cells
        pixels = np.stack((cells.values(r0, c0), cells.values(r0, c0 + 1),
                           cells.values(r0 + 1, c0), cells.values(r0 + 1, c0 + 1)))
        if self.nodata is not None and math.isfinite(self.nodata):
            pixels = np.where(pixels == self.nodata, np.nan, pixels)
        weights = np.stack(((1 - cx) * (1 - ry), cx * (1 - ry), (1 - cx) * ry, cx * ry))
        result[usable] = (pixels * weights).sum(axis=0) * self.scale + self.offset
        return result

    def sample_qgis(self, x, y):
        col, row = self.grid(x, y)
        c, r = math.floor(col), math.floor(row)
        if c < 0 or r < 0 or c + 1 >= self.w or r + 1 >= self.h:
            return math.nan
        x0, width, _, y0, _, height = self.transform
        values = []
        provider = self.layer.dataProvider()
        for rr, cc in ((r, c), (r, c + 1), (r + 1, c), (r + 1, c + 1)):
            value, valid = provider.sample(QgsPointXY(x0 + (cc + 0.5) * width, y0 + (rr + 0.5) * height), 1)
            if not valid or not math.isfinite(value):
                return math.nan
            values.append(value)
        u, v = col - c, row - r
        return sum(value * weight for value, weight in zip(values, ((1-u)*(1-v), u*(1-v), (1-u)*v, u*v)))


def positions(lon, lat, az, distances):
    dest_lon, dest_lat, _ = GEODESIC.fwd(
        np.full(distances.shape, lon), np.full(distances.shape, lat),
        np.full(distances.shape, az), distances,
        return_back_azimuth=False,
    )
    x, y = PROJECT.transform(dest_lon, dest_lat)
    return dest_lon, dest_lat, x, y


def unit_radial(lon, lat):
    longitude, latitude = np.radians(lon), np.radians(lat)
    return np.stack((np.cos(latitude) * np.cos(longitude),
                     np.cos(latitude) * np.sin(longitude), np.sin(latitude)), axis=-1)


def line_of_sight(lon, lat, height, origin, up, east, north):
    points = (RADIUS + np.asarray(height))[..., None] * unit_radial(lon, lat)
    delta = points - origin
    return np.degrees(np.arctan2(delta @ up, np.hypot(delta @ east, delta @ north)))


def check_reach(profile, comparison):
    same = ("siteId", "latitudeDeg", "longitudeEastDeg", "observerHeightAboveReferenceM",
            "frame", "lunarRadiusM", "stepM")
    if any(comparison[key] != profile[key] for key in same):
        raise ValueError("Use the same observer and step to compare the search radii")
    a, b = np.asarray(profile["elevationDeg"]), np.asarray(comparison["elevationDeg"])
    if b.shape != (360,) or not np.isfinite(b).all():
        raise ValueError("The comparison profile must have 360 finite elevations")
    change = a - b
    return {
        "reachM": comparison["reachM"],
        "directionsChanged": int((np.abs(change) > ANGLE_TOLERANCE_DEG).sum()),
        "maxAbsoluteChangeDeg": float(np.max(np.abs(change))),
    }


def verify(profile, dem_paths, comparisons):
    if (profile["frame"], profile["lunarRadiusM"], profile["azimuthConvention"]) != (
        FRAME, RADIUS, AZIMUTH_CONVENTION
    ):
        raise ValueError("Unexpected lunar frame, radius or azimuth convention")
    angles = np.asarray(profile["elevationDeg"])
    peaks = np.asarray(profile["peakDistanceM"])
    if angles.shape != (360,) or not np.isfinite(angles).all() or peaks.shape != (360,) or not np.isfinite(peaks).all():
        raise ValueError("Expected 360 finite angles and distances")
    if [path.name for path in dem_paths] != [source["file"] for source in profile["sourcesByPriority"]]:
        raise ValueError("Use the same DEMs in the same order as terrain/generate.py")
    dem = [ElevationRaster(path) for path in dem_paths]
    lat, lon = profile["latitudeDeg"], profile["longitudeEastDeg"]
    x, y = PROJECT.transform(lon, lat)
    observer_ground = dem[0].sample_qgis(x, y)
    observer_h = observer_ground + profile["observerHeightAboveGroundM"]
    if not math.isfinite(observer_h) or abs(observer_h - profile["observerHeightAboveReferenceM"]) > HEIGHT_TOLERANCE_M:
        raise ValueError("The elevation of the observer differs from the source DEM in QGIS")

    up = unit_radial(lon, lat)
    longitude = math.radians(lon)
    east = np.array((-math.sin(longitude), math.cos(longitude), 0.0))
    north = np.cross(up, east)
    origin = (RADIUS + profile["observerHeightAboveReferenceM"]) * up
    reach, step = profile["reachM"], profile["stepM"]
    distances = np.append(np.arange(step, reach, step), reach)
    directions = sorted(set(NORTH + (int(np.argmax(angles)),)))
    controls = []
    errors = []
    peaks_at_boundary = []
    for azimuth, (expected_angle, expected_peak) in enumerate(zip(angles, peaks)):
        dest_lon, dest_lat, px, py = positions(lon, lat, azimuth, distances)
        elevation = dem[0].sample(px, py)
        for raster in dem[1:]:
            missing = ~np.isfinite(elevation)
            if missing.any():
                elevation[missing] = raster.sample(px[missing], py[missing])
        if not np.isfinite(elevation).all():
            raise ValueError(f"DEM has no coverage at azimuth {azimuth}°")
        calculated = line_of_sight(dest_lon, dest_lat, elevation, origin, up, east, north)
        peak_index = int(np.searchsorted(distances, expected_peak))
        if peak_index >= len(distances) or distances[peak_index] != expected_peak:
            raise ValueError(f"Invalid maximum distance at azimuth {azimuth}°")
        error = max(abs(float(np.max(calculated)) - expected_angle),
                    abs(float(calculated[peak_index]) - expected_angle))
        if error > ANGLE_TOLERANCE_DEG:
            raise ValueError(f"Difference of {error:.8g}° at azimuth {azimuth}°")
        errors.append(float(error))
        if expected_peak == reach:
            peaks_at_boundary.append(azimuth)
        if azimuth in directions:
            for raster in dem:
                height = raster.sample_qgis(px[peak_index], py[peak_index])
                if math.isfinite(height):
                    break
            qgis_angle = float(line_of_sight(dest_lon[peak_index], dest_lat[peak_index],
                                            height, origin, up, east, north))
            if not math.isfinite(qgis_angle) or abs(qgis_angle - expected_angle) > ANGLE_TOLERANCE_DEG:
                raise ValueError(f"QGIS differs at azimuth {azimuth}°")
            controls.append({
                "azimuthDeg": azimuth,
                "distanceM": float(expected_peak),
                "demX": float(px[peak_index]),
                "demY": float(py[peak_index]),
                "surfaceHeightM": float(height),
                "elevationQgisDeg": qgis_angle,
                "elevationProfileDeg": float(expected_angle),
                "source": raster.path.name,
            })

    return {
        "siteId": profile["siteId"],
        "frame": FRAME,
        "lunarRadiusM": RADIUS,
        "observerGroundHeightM": float(observer_ground),
        "observerHeightAboveReferenceM": float(observer_h),
        "checkedDirections": len(errors),
        "comparisonMethod": "PyProj geodesics with Cartesian local east/north/up; GDAL elevation samples",
        "maxNumericalDifferenceDeg": max(errors),
        "qgisVersion": Qgis.version(),
        "controls": controls,
        "reachM": reach,
        "stepM": step,
        "peaksAtBoundaryDeg": peaks_at_boundary,
        "reachComparisons": [check_reach(profile, item) for item in comparisons],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", required=True, type=Path)
    parser.add_argument("--dem", action="append", required=True, type=Path)
    parser.add_argument("--compare", action="append", default=[], type=Path)
    parser.add_argument("--output", required=True, type=Path, help="Verified profile")
    parser.add_argument("--evidence", required=True, type=Path)
    args = parser.parse_args()
    app = QgsApplication.instance()
    if app is None:
        app = QgsApplication([], False)
        app.initQgis()
    gdal.UseExceptions()
    gdal.SetCacheMax(64 * 1024 * 1024)
    profile = json.loads(args.profile.read_text(encoding="utf-8"))
    comparisons = [json.loads(path.read_text(encoding="utf-8")) for path in args.compare]
    evidence = verify(profile, args.dem, comparisons)
    profile["validated"] = True
    profile["verification"] = {
        "checkedDirections": evidence["checkedDirections"],
        "qgisControlAzimuths": [control["azimuthDeg"] for control in evidence["controls"]],
        "maxNumericalDifferenceDeg": evidence["maxNumericalDifferenceDeg"],
    }
    write_json(args.evidence, evidence)
    write_json(args.output, profile)
    print(f"{profile['siteId']}: {evidence['checkedDirections']} direcciones verificadas, "
          f"{len(evidence['controls'])} controles en QGIS, error numérico máximo "
          f"{evidence['maxNumericalDifferenceDeg']:.3g}°")


if __name__ == "__main__":
    main()
