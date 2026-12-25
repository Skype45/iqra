"""Train one experimental sound classifier. No model is deployed by training."""
import argparse
import base64
import csv
import wave
from pathlib import Path

import numpy as np
import torch
from speech.asr import WAV2VEC2_ID
from speech.service import infer, preprocess


def load_rows(manifest, target):
    with manifest.open(encoding="utf-8-sig") as handle:
        rows = [r for r in csv.DictReader(handle) if int(r["target"]) == target]
    partitions = {}
    for split in ("train", "test"):
        subset = [r for r in rows if r["split"] == split]
        if {r["label"] for r in subset} != {"correct", "error"}:
            raise ValueError("Both correct and error labels required in each split")
        speakers = {r["speaker"].strip() for r in subset}
        if "" in speakers or len(speakers)<2:
            raise ValueError("Multiple named speakers required per split")
        partitions[split] = subset
    for key in ("speaker", "file"):
        if {r[key].strip() for r in partitions["train"]} & {r[key].strip() for r in partitions["test"]}:
            raise ValueError("Training and testing must be disjoint by speaker and file")
    return partitions


def features(root, rows):
    x, y = [], []
    for row in rows:
        with wave.open(str(root / row["file"]), "rb") as f:
            if f.getparams()[:3] != (1, 2, 16000) or f.getnframes()>96000:
                raise ValueError("Expected mono signed 16-bit 16 kHz WAV, maximum six seconds")
            audio = preprocess(base64.b64encode(f.readframes(f.getnframes())))
            x.append(infer(audio, True))
            y.append(float(row["label"]=="error"))
    return torch.tensor(np.stack(x)), torch.tensor(y)


def metrics(labels, probabilities, threshold):
    keep = np.maximum(probabilities,1-probabilities)>=threshold
    actual, predicted = labels[keep]>0, probabilities[keep]>.5
    tp = (actual & predicted).sum()
    precision = tp / max(1, predicted.sum())
    recall = tp / max(1, actual.sum())
    return dict(coverage=float(keep.mean()), precision=float(precision), recall=float(recall),
                f1=float(2*precision*recall/max(1e-9,precision+recall)),
                agreement=float((actual==predicted).mean()) if len(actual) else None)


def train(manifest, target, threshold):
    if not .5<threshold<1 or not 0<=target<29:
        raise ValueError("Invalid threshold or target")
    rows = load_rows(manifest, target)
    x, y = features(manifest.parent, rows["train"])
    test, labels = features(manifest.parent, rows["test"])
    torch.manual_seed(42)
    head = torch.nn.Linear(x.shape[1], 1)
    optimizer = torch.optim.AdamW(head.parameters(), lr=.001)
    for _ in range(100):
        optimizer.zero_grad()
        loss = torch.nn.functional.binary_cross_entropy_with_logits(head(x).flatten(), y)
        loss.backward()
        optimizer.step()
    with torch.no_grad():
        probabilities = torch.sigmoid(head(test).flatten()).numpy()
        print(metrics(labels.numpy(), probabilities, threshold))
        np.savez(f"candidate-{target}.npz", weights=head.weight[0].numpy(),
                 bias=head.bias.item(), encoder=WAV2VEC2_ID, threshold=threshold, approved=False)


if __name__=="__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("manifest", type=Path)
    parser.add_argument("target", type=int)
    parser.add_argument("--threshold", type=float, required=True)
    args = parser.parse_args()
    train(args.manifest, args.target, args.threshold)
