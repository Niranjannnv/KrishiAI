"""Image preprocessing: strip EXIF/GPS metadata and detect blurry photos."""

import io
import numpy as np
from PIL import Image, ImageOps


def strip_exif_and_normalize(image_bytes: bytes, max_size: int = 1024) -> bytes:
    """Re-encode image without EXIF/GPS metadata so no PII is sent to external AI."""
    with Image.open(io.BytesIO(image_bytes)) as img:
        img = ImageOps.exif_transpose(img).convert("RGB")
        img.thumbnail((max_size, max_size))
        out = io.BytesIO()
        img.save(out, format="JPEG", quality=90)
        return out.getvalue()


def compute_blur_score(image_bytes: bytes) -> float:
    """Compute Laplacian variance as a sharpness/blur score (higher = sharper)."""
    with Image.open(io.BytesIO(image_bytes)) as img:
        gray = np.asarray(img.convert("L"), dtype=np.float32)
        if gray.shape[0] < 3 or gray.shape[1] < 3:
            return 0.0
        # Discrete 2D Laplacian kernel: [0,1,0; 1,-4,1; 0,1,0]
        lap = (
            gray[:-2, 1:-1]
            + gray[2:, 1:-1]
            + gray[1:-1, :-2]
            + gray[1:-1, 2:]
            - 4.0 * gray[1:-1, 1:-1]
        )
        return float(np.var(lap))
