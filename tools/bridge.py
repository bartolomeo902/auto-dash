#!/usr/bin/env python3
"""Ponte locale tra adattatore ELM327 BLE e la dash (o script di mappatura).

Il ponte tiene l'UNICA connessione Bluetooth all'adattatore e la condivide:
- la dash (index.html?bridge=ws://127.0.0.1:8777/ws) usa il WebSocket /ws;
- gli script usano POST /cmd con {"h":"18DA15F1","p":"7","c":"010C"}.

SOLA LETTURA: passano solo i servizi 01 02 03 07 09 0A 19 21 22. Tutto il resto
(sessioni, scrittura, routine, cancellazione codici) viene rifiutato.
Ogni scambio viene registrato in logs/bridge_<data>.jsonl.

Uso:  python3 tools/bridge.py [--addr INDIRIZZO_BLE] [--port 8777]
Serve:  pip install bleak aiohttp
"""
import argparse, asyncio, json, os, re, time
from pathlib import Path
from aiohttp import web, WSMsgType
from bleak import BleakClient, BleakScanner

NOTIFY = "00002af0-0000-1000-8000-00805f9b34fb"
WRITE = "00002af1-0000-1000-8000-00805f9b34fb"
ALLOWED = {"01", "02", "03", "07", "09", "0A", "19", "21", "22"}
AT_OK = re.compile(r"^AT(RV|DP|I|@1)$")
HEXRE = re.compile(r"^[0-9A-F]{2,40}$")


class Adapter:
    def __init__(self, addr, logdir):
        self.addr, self.client = addr, None
        self.buf = []
        self.ev = asyncio.Event()
        self.lock = asyncio.Lock()
        self.proto, self.hdr, self.st = None, None, None
        self.connected = False
        self.n, self.t0 = 0, time.time()
        self.log = open(Path(logdir) / ("bridge_%s.jsonl" % time.strftime("%Y%m%d_%H%M%S")), "a")

    def on_data(self, _, d):
        self.buf.append(d.decode(errors="ignore"))
        if ">" in "".join(self.buf):
            self.ev.set()

    async def find(self):
        if self.addr:
            return self.addr
        devs = await BleakScanner.discover(timeout=8, return_adv=True)
        best = None
        for a, (d, adv) in devs.items():
            if d.name and re.search(r"vlink|v-link|obd|elm", d.name, re.I):
                if best is None or adv.rssi > best[1]:
                    best = (a, adv.rssi)
        return best[0] if best else None

    async def _raw(self, c, to=3.0):
        self.buf.clear(); self.ev.clear()
        await self.client.write_gatt_char(WRITE, (c + "\r").encode(), response=False)
        try:
            await asyncio.wait_for(self.ev.wait(), to)
        except asyncio.TimeoutError:
            pass
        return "".join(self.buf).replace("\r", "\n").replace(">", "").strip()

    async def connect(self):
        a = await self.find()
        if not a:
            raise RuntimeError("adattatore non trovato")
        self.client = BleakClient(a, timeout=25, disconnected_callback=lambda c: self._lost())
        await self.client.connect()
        await self.client.start_notify(NOTIFY, self.on_data)
        for c in ("ATZ", "ATE0", "ATL0", "ATH1", "ATS0", "ATAT1", "ATST20"):
            await self._raw(c, 6)
        self.proto = self.hdr = None
        self.st = "20"
        self.connected = True
        print("adattatore collegato:", a, flush=True)

    def _lost(self):
        self.connected = False
        print("adattatore scollegato", flush=True)

    async def keep(self):
        while True:
            if not self.connected:
                try:
                    await self.connect()
                except Exception as e:
                    print("riprovo:", e, flush=True)
            await asyncio.sleep(3)

    async def query(self, h, p, c, to=3.0, st=None):
        c = re.sub(r"\s+", "", str(c)).upper()
        if c.startswith("AT"):
            if not AT_OK.match(c):
                return {"r": "REFUSED: comando AT gestito dal ponte", "ms": 0, "err": True}
        else:
            if not HEXRE.match(c) or c[:2] not in ALLOWED:
                return {"r": "REFUSED: solo lettura (servizi %s)" % ",".join(sorted(ALLOWED)), "ms": 0, "err": True}
        if not self.connected:
            return {"r": "NOT CONNECTED", "ms": 0, "err": True}
        async with self.lock:
            t0 = time.time()
            try:
                if not c.startswith("AT"):
                    if p and p != self.proto:
                        await self._raw("ATSP" + p, 6); self.proto = p; self.hdr = None
                    if st and st != self.st:
                        await self._raw("ATST" + st, 3); self.st = st
                    if h and h != self.hdr:
                        r = await self._raw("ATSH" + h, 3)
                        if "OK" not in r:
                            return {"r": "ATSH " + r, "ms": 0, "err": True}
                        if len(h) <= 3:
                            for x in ("ATFCSH" + h, "ATFCSD300000", "ATFCSM1"):
                                await self._raw(x, 3)
                        self.hdr = h
                r = await self._raw(c, to)
            except Exception as e:
                return {"r": "ERROR " + str(e), "ms": 0, "err": True}
            ms = int((time.time() - t0) * 1000)
            self.n += 1
            self.log.write(json.dumps({"t": round(t0, 3), "h": h, "p": p, "c": c, "r": r, "ms": ms}) + "\n")
            if self.n % 20 == 0:
                self.log.flush()
            return {"r": r, "ms": ms}


async def ws_handler(req):
    ad = req.app["ad"]
    w = web.WebSocketResponse(heartbeat=20)
    await w.prepare(req)
    await w.send_json({"hello": True, "connected": ad.connected})
    async for m in w:
        if m.type != WSMsgType.TEXT:
            continue
        try:
            q = json.loads(m.data)
            res = await ad.query(q.get("h"), q.get("p"), q.get("c", ""), float(q.get("t", 3)), q.get("st"))
        except Exception as e:
            res = {"r": "ERROR " + str(e), "err": True}
        res["id"] = q.get("id") if isinstance(q, dict) else None
        await w.send_json(res)
    return w


async def cmd(req):
    q = await req.json()
    return web.json_response(await req.app["ad"].query(q.get("h"), q.get("p"), q.get("c", ""), float(q.get("t", 3)), q.get("st")))


async def status(req):
    ad = req.app["ad"]
    return web.json_response({"connected": ad.connected, "proto": ad.proto, "hdr": ad.hdr, "requests": ad.n,
                              "rate": round(ad.n / max(1, time.time() - ad.t0), 2)})


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--addr"); ap.add_argument("--port", type=int, default=8777)
    ap.add_argument("--logs", default="logs")
    a = ap.parse_args()
    os.makedirs(a.logs, exist_ok=True)
    ad = Adapter(a.addr, a.logs)
    asyncio.create_task(ad.keep())
    app = web.Application()
    app["ad"] = ad
    app.add_routes([web.get("/ws", ws_handler), web.post("/cmd", cmd), web.get("/status", status)])
    r = web.AppRunner(app); await r.setup()
    await web.TCPSite(r, "127.0.0.1", a.port).start()
    print("ponte su ws://127.0.0.1:%d/ws  (solo lettura)" % a.port, flush=True)
    await asyncio.Event().wait()

asyncio.run(main())
