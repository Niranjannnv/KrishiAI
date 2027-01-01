"""Local trained PyTorch photo model wrapper. With no trained model it gives no opinion."""

import io
from pathlib import Path
from PIL import Image
import numpy as np

from app.config import settings
from app.db import CROP_DISEASES

_torch_model = None
_model_loaded = False


def _try_load_pytorch_model():
    global _torch_model, _model_loaded
    if _model_loaded:
        return _torch_model
    _model_loaded = True
    ckpt = Path(settings.local_model_path)
    if not ckpt.exists():
        return None
    try:
        import torch
        _torch_model = torch.jit.load(str(ckpt), map_location="cpu")
        _torch_model.eval()
        return _torch_model
    except Exception:
        _torch_model = None
        return None


def predict_local_model(image_bytes: bytes, crop: str) -> tuple[str, float]:
    """Return (predicted_disease, confidence) for the given crop."""
    diseases = CROP_DISEASES.get(crop, ["Healthy"])
    model = _try_load_pytorch_model()

    if model is not None:
        try:
            import torch

            with Image.open(io.BytesIO(image_bytes)) as img:
                img = img.convert("RGB").resize((224, 224))
                arr = np.asarray(img, dtype=np.float32) / 255.0
                mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
                std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
                arr = (arr - mean) / std
                tensor = torch.from_numpy(arr.transpose(2, 0, 1)).unsqueeze(0)
                with torch.no_grad():
                    logits = model(tensor)
                    probs = torch.softmax(logits, dim=1)[0].numpy()
                idx = int(np.argmax(probs))
                label = diseases[idx] if idx < len(diseases) else "not sure"
                return label, float(probs[idx])
        except Exception:
            pass

    return "not sure", 0.0
