from dataset import synth, human
import torch as t, numpy as np
from torch import nn
from sklearn.linear_model import LogisticRegression


class Net(nn.Module):
    def __init__(self):
        super().__init__()
        self.layers = nn.Sequential(
            nn.Linear(35, 48), nn.ReLU(), nn.Linear(48, 32), nn.ReLU(), nn.Linear(32, 7)
        )

    def forward(self, x):
        y = self.layers(x)
        return y[:, :5].softmax(1), y[:, 5:]


if __name__ == "__main__":
    t.manual_seed(14)
    t.set_num_threads(3)
    x, y, o = synth(42, 18000)
    h = human("logs/train")
    assert not {a[3] for a in h} & {a[3] for a in human("logs/eval", True)}
    if h:
        hx, hy, ho, _ = zip(*h)
        x = np.vstack([x, hx]).astype("f")
        y = np.r_[y, list(hy)]
        o = np.vstack([o, ho]).astype("f")
    np.savez("benchmark/locked/synthetic.npz", *synth(905, 2400))
    lr = LogisticRegression(max_iter=400, class_weight="balanced").fit(x, y)
    np.savez(
        "ml/baseline.npz",
        lr.coef_,
        lr.intercept_,
        np.stack([o[y == i].mean(0) for i in range(5)]),
    )
    np.save("ml/calibration.npy", x[:300])
    net = Net()
    opt = t.optim.Adam(net.parameters(), lr=0.004)
    X, Y, O = map(t.from_numpy, (x, y.astype("int64"), o))
    weights = t.tensor(len(y) / np.bincount(y) / 5, dtype=t.float)
    for epoch in range(30):
        for idx in t.randperm(len(y)).split(256):
            p, z = net(X[idx])
            loss = (
                nn.functional.nll_loss(p.clamp_min(1e-9).log(), Y[idx], weight=weights)
                + 4 * ((z - O[idx]) ** 2).mean()
            )
            opt.zero_grad()
            loss.backward()
            opt.step()
    t.save(net.state_dict(), "ml/net.pt")
    print("Training complete", len(h), "human rows")
