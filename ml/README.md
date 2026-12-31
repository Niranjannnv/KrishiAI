# Machine Learning Pipeline (PyTorch EfficientNet-B0)

## Datasets (Plan Pages 5-6)
1. **Rice**: Paddy Doctor (16,225 photos; 12 problems + healthy; Tamil Nadu fields) or Kaggle subset (10,407 photos — check competition terms before commercial use).
2. **Banana**: BananaLSD (937 originals; 3 diseases + healthy; Bangladesh fields, CC BY 4.0).
3. **Coconut**: Coconut tree disease set (5,798 photos; 5 problems; Maharashtra fields, CC BY 4.0). **Must add healthy coconut photos** before training so healthy trees are not flagged as sick.

## Evaluation Rules
- **No near-copies across sets**: `train.py` groups images by `plant_id` (from `manifest.csv`) before splitting into train/val/test.
- **Kerala field test set**: Collect at least **20 field photos per problem** taken in Kerala, labelled by an expert, and never used for training.
- **Pass marks**: At least **90%** of shown answers right on the Kerala set, and every medicine shown matching the approved table.

## Usage
```bash
python train.py --manifest data/manifest.csv --epochs 15 --out checkpoints/crop_disease_efficientnet.pt
python evaluate.py --manifest data/kerala_test_manifest.csv --checkpoint checkpoints/crop_disease_efficientnet.pt
```
