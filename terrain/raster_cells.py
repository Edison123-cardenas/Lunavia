"""Read pixel values along ordered rays with a bounded cache of raster blocks."""

from functools import lru_cache

import numpy as np


class RasterCells:
    BLOCK_SIZE = 512

    def __init__(self, width, height, read_window):
        self.width = width
        self.height = height
        self._read_window = read_window
        self._block = lru_cache(maxsize=32)(self._load_block)

    def _load_block(self, column, row):
        x, y = column * self.BLOCK_SIZE, row * self.BLOCK_SIZE
        width = min(self.BLOCK_SIZE, self.width - x)
        height = min(self.BLOCK_SIZE, self.height - y)
        return self._read_window(x, y, width, height)

    def values(self, rows, columns):
        result = np.empty(len(rows), dtype="float64")
        if len(rows) == 0:
            return result

        block_rows, local_rows = np.divmod(rows, self.BLOCK_SIZE)
        block_cols, local_cols = np.divmod(columns, self.BLOCK_SIZE)
        changes = (block_rows[1:] != block_rows[:-1]) | (block_cols[1:] != block_cols[:-1])
        limits = np.concatenate(([0], np.flatnonzero(changes) + 1, [len(rows)]))
        for start, end in zip(limits[:-1], limits[1:]):
            block = self._block(int(block_cols[start]), int(block_rows[start]))
            result[start:end] = block[local_rows[start:end], local_cols[start:end]]
        return result
