"""
Train the Loom transformer backbone.

Uses config.yaml (or loom.yaml) for model architecture and training params.
Produces model.pt which can be loaded by loom.model.ModelManager.

Usage:
    python train.py
    python train.py --config path/to/config.yaml
"""

import argparse
import torch
import yaml
from loom.model import LoomModel

parser = argparse.ArgumentParser(description="Train Loom model backbone")
parser.add_argument("-c", "--config", default="config.yaml", help="Config YAML file")
args = parser.parse_args()

with open(args.config) as f:
    cfg = yaml.safe_load(f)

vocab = cfg['model']['vocab']
dim = cfg['model']['dim']
layers = cfg['model']['layers']
heads = cfg['model']['heads']
batch = cfg['training']['batch']
steps = cfg['training']['steps']
lr = cfg['training']['lr']

device = 'cuda' if torch.cuda.is_available() else 'cpu'
model = LoomModel(vocab=vocab, dim=dim, layers=layers, heads=heads).to(device)
opt = torch.optim.AdamW(model.parameters(), lr=lr)

print(f"Loom model: {sum(p.numel() for p in model.parameters()) / 1e6:.1f}M params")
print(f"Device: {device}")
print(f"Training for {steps} steps...")

for step in range(steps):
    x = torch.randint(0, vocab, (batch, 128)).to(device)
    tgt = torch.randint(0, vocab, (batch, 128)).to(device)
    logits = model(x)
    loss = torch.nn.functional.cross_entropy(logits.view(-1, vocab), tgt.view(-1))
    loss.backward()
    opt.step()
    opt.zero_grad()
    if step % 100 == 0:
        print(f'step {step}/{steps}: loss={loss.item():.3f}')

torch.save(model.state_dict(), 'model.pt')
print('Training complete. Saved model.pt')
