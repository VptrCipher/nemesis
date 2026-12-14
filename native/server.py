import os, sys, asyncio, webbrowser, time, logging, socket, struct
from pathlib import Path
import numpy as np
from aiohttp import web, WSMsgType

root = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent))
data = Path(os.getenv("LOCALAPPDATA", ".")) / "NEMESIS"
data.mkdir(exist_ok=True)
logging.basicConfig(filename=data / "server.log", level=logging.INFO)
models = {}
state = dict(
    runtime="fallback",
    devices=[],
    compiling=[],
    precision="FP32",
    device="CPU",
    core_hint="ANY_CORE",
)


def compile_pair(dev, prec, hint):
    pair = {}
    for n in (1, 64):
        opts = {"PERFORMANCE_HINT": "LATENCY" if n == 1 else "THROUGHPUT"}
        if hint != "ANY_CORE":
            opts["SCHEDULING_CORE_TYPE"] = hint
        file = f"dodgenet_b{n}{'_int8' if prec == 'INT8' else ''}.xml"
        m = core.compile_model(str(root / "native" / file), dev, opts)
        m(np.zeros((n, 35), "f"))
        pair[n] = m
    models[dev, prec, hint] = pair
    if dev not in state["devices"]:
        state["devices"].append(dev)


try:
    import openvino as ov

    core = ov.Core()
    core.set_property({"CACHE_DIR": str(data / "cache")})
    state.update(
        cpu_name=core.get_property("CPU", "FULL_DEVICE_NAME"),
        cpu_caps=core.get_property("CPU", "OPTIMIZATION_CAPABILITIES"),
        ov_version=ov.__version__,
    )
    compile_pair("CPU", "FP32", "ANY_CORE")
    state.update(
        runtime="openvino",
        compiling=[d for d in core.available_devices if d.startswith(("GPU", "NPU"))],
    )
except Exception:
    logging.exception("OpenVINO unavailable")


async def warm():
    for d in state["compiling"][:]:
        try:
            await asyncio.to_thread(compile_pair, d, "FP32", "ANY_CORE")
        except Exception:
            logging.exception(d)
        finally:
            state["compiling"].remove(d)


def key(req):
    return (
        req.query.get("device", "CPU"),
        req.query.get("precision", "FP32"),
        req.query.get("core_hint", "ANY_CORE"),
    )


def infer(x, selected):
    m = models[selected][len(x)]
    start = time.perf_counter()
    out = m(x)
    return (time.perf_counter() - start) * 1000, out[m.output(0)].tobytes() + out[
        m.output(1)
    ].tobytes()


async def ws(req):
    selected = key(req)
    if selected not in models:
        raise web.HTTPBadRequest()
    sock = web.WebSocketResponse(max_msg_size=9000)
    await sock.prepare(req)
    async for msg in sock:
        if msg.type != WSMsgType.BINARY:
            break
        i, n = struct.unpack_from("<II", msg.data)
        if n not in (1, 64):
            break
        x = np.frombuffer(msg.data, "<f4", offset=8).reshape(n, 35)
        ms, b = await asyncio.to_thread(infer, x, selected)
        await sock.send_bytes(struct.pack("<If", i, ms) + b)
    return sock


async def device(req):
    a = await req.json()
    d, p, h = a["device"], a["precision"], a.get("core_hint", "ANY_CORE")
    try:
        if (
            d not in state["devices"]
            or p not in ["INT8", "FP32"]
            or h not in ["ANY_CORE", "ECORE_ONLY"]
        ):
            raise ValueError("Unavailable")
        if (d, p, h) not in models:
            await asyncio.to_thread(compile_pair, d, p, h)
        return web.json_response(dict(state, device=d, precision=p, core_hint=h))
    except Exception as e:
        return web.json_response(dict(error=str(e), reverted_to=state["device"]))


async def bench(req):
    a = await req.json()
    n = a["batch"]
    if n not in (1, 64):
        raise web.HTTPBadRequest()
    x = np.zeros((n, 35), "f")
    selected = key(req)
    if selected not in models:
        raise web.HTTPBadRequest()
    times = await asyncio.to_thread(
        lambda: [
            infer(x, selected)[0] for _ in range(min(1000, max(1, int(a["iters"]))))
        ]
    )
    return web.json_response(
        dict(
            lat_ms_avg=np.mean(times),
            lat_ms_p95=np.percentile(times, 95),
            throughput=n * 1000 / np.mean(times),
        )
    )


@web.middleware
async def local(req, handler):
    if (
        req.host != host
        or req.headers.get("Origin", "http://" + host) != "http://" + host
    ):
        raise web.HTTPForbidden()
    return await handler(req)


async def main():
    global host
    app = web.Application(middlewares=[local])

    async def status(req):
        return web.json_response(state)

    async def home(req):
        return web.FileResponse(root / "dist/index.html")

    app.add_routes(
        [
            web.get("/", home),
            web.get("/api/status", status),
            web.get("/api/ws", ws),
            web.post("/api/device", device),
            web.post("/api/bench", bench),
            web.static("/", root / "dist"),
        ]
    )
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    host = "127.0.0.1:" + str(s.getsockname()[1])
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    await web.SockSite(runner, s).start()
    print("NEMESIS http://" + host, flush=True)
    if "--no-browser" not in sys.argv:
        webbrowser.open("http://" + host)
    await warm()
    await asyncio.Event().wait()


if __name__ == "__main__":
    asyncio.run(main())
