"""Train EfficientNet-B0 on crop leaf photos with plant-level group split (no near-copy leakage)."""

import argparse
import csv
from pathlib import Path
import random


def load_manifest(manifest_path: str) -> list[dict]:
    rows = []
    with open(manifest_path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            rows.append(row)
    return rows


def group_split_by_plant(rows: list[dict], val_ratio: float = 0.2, seed: int = 42):
    """Ensure photos of the same plant stay together in either train or val."""
    rng = random.Random(seed)
    plant_ids = sorted({r["plant_id"] for r in rows})
    rng.shuffle(plant_ids)
    cut = int(len(plant_ids) * (1.0 - val_ratio))
    train_plants = set(plant_ids[:cut])
    train_rows = [r for r in rows if r["plant_id"] in train_plants]
    val_rows = [r for r in rows if r["plant_id"] not in train_plants]
    return train_rows, val_rows


def main():
    parser = argparse.ArgumentParser(description="Train EfficientNet-B0 crop disease classifier")
    parser.add_argument("--manifest", required=True, help="CSV with columns: image_path,label,plant_id")
    parser.add_argument("--epochs", type=int, default=15)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=3e-4)
    parser.add_argument("--out", default="checkpoints/crop_disease_efficientnet.pt")
    args = parser.parse_args()

    import torch
    import torch.nn as nn
    from torch.utils.data import DataLoader, Dataset
    from torchvision import models, transforms
    from PIL import Image

    rows = load_manifest(args.manifest)
    labels = sorted({r["label"] for r in rows})
    label_to_idx = {lbl: i for i, lbl in enumerate(labels)}
    train_rows, val_rows = group_split_by_plant(rows)

    train_tf = transforms.Compose([
        transforms.RandomResizedCrop(224, scale=(0.7, 1.0)),
        transforms.RandomHorizontalFlip(),
        transforms.ColorJitter(brightness=0.2, contrast=0.2),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])
    val_tf = transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])

    class LeafDataset(Dataset):
        def __init__(self, items, tf):
            self.items = items
            self.tf = tf

        def __len__(self):
            return len(self.items)

        def __getitem__(self, idx):
            item = self.items[idx]
            img = Image.open(item["image_path"]).convert("RGB")
            return self.tf(img), label_to_idx[item["label"]]

    train_loader = DataLoader(LeafDataset(train_rows, train_tf), batch_size=args.batch_size, shuffle=True)
    val_loader = DataLoader(LeafDataset(val_rows, val_tf), batch_size=args.batch_size)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = models.efficientnet_b0(weights=models.EfficientNet_B0_Weights.DEFAULT)
    model.classifier[1] = nn.Linear(model.classifier[1].in_features, len(labels))
    model = model.to(device)

    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr)
    criterion = nn.CrossEntropyLoss()

    best_acc = 0.0
    for epoch in range(1, args.epochs + 1):
        model.train()
        for x, y in train_loader:
            x, y = x.to(device), y.to(device)
            optimizer.zero_grad()
            loss = criterion(model(x), y)
            loss.backward()
            optimizer.step()

        model.eval()
        correct = 0
        total = 0
        with torch.no_grad():
            for x, y in val_loader:
                x, y = x.to(device), y.to(device)
                preds = model(x).argmax(dim=1)
                correct += int((preds == y).sum().item())
                total += len(y)
        acc = correct / max(total, 1)
        print(f"Epoch {epoch}/{args.epochs} - Val Accuracy: {acc:.3f}")

        if acc >= best_acc:
            best_acc = acc
            out_path = Path(args.out)
            out_path.parent.mkdir(parents=True, exist_ok=True)
            scripted = torch.jit.script(model.cpu())
            scripted.save(str(out_path))
            model.to(device)

    print(f"Saved best model (val acc={best_acc:.3f}) to {args.out}")


if __name__ == "__main__":
    main()
