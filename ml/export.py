from train import Net, t
import openvino as ov, nncf, numpy as np

net = Net()
net.load_state_dict(t.load("ml/net.pt", weights_only=True))
net.eval()
path = "public/models/dodgenet.onnx"
t.onnx.export(
    net,
    t.zeros(1, 35),
    path,
    input_names=["x"],
    output_names=["dodge_probs", "offset"],
    opset_version=17,
    dynamic_axes={s: {0: "N"} for s in ["x", "dodge_probs", "offset"]},
)
m = ov.convert_model(path)
q = nncf.quantize(
    m, nncf.Dataset(np.load("ml/calibration.npy"), lambda x: x[None]), subset_size=300
)
for n in [1, 64]:
    for model, s in [(m, ""), (q, "_int8")]:
        a = model.clone()
        a.reshape([n, 35])
        ov.save_model(a, f"native/dodgenet_b{n}{s}.xml", compress_to_fp16=False)
