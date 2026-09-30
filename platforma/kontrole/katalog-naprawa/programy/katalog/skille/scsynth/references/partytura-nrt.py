"""Partytura NRT dla scsynth bez sclang: synthdef „sinus” (format SCgf v2) zapisany ręcznie i trzy nuty; wynik: partytura.osc."""
import struct
import sys

def ps(s):  # pstring
    b = s.encode(); return struct.pack(">B", len(b)) + b

def synthdef():
    d = b"SCgf" + struct.pack(">iH", 2, 1) + ps("sinus")
    consts = [0.0, 0.2]
    d += struct.pack(">i", len(consts)) + b"".join(struct.pack(">f", c) for c in consts)
    d += struct.pack(">i", 1) + struct.pack(">f", 440.0)               # parametr freq
    d += struct.pack(">i", 1) + ps("freq") + struct.pack(">i", 0)
    ugens = []
    def ug(name, rate, ins, nout, special):
        u = ps(name) + struct.pack(">biih", rate, len(ins), nout, special)
        for src, idx in ins: u += struct.pack(">ii", src, idx)
        u += b"".join(struct.pack(">b", 2) for _ in range(nout)) if rate == 2 else b"".join(struct.pack(">b", rate) for _ in range(nout))
        ugens.append(u)
    ug("Control", 1, [], 1, 0)
    ug("SinOsc", 2, [(0, 0), (-1, 0)], 1, 0)
    ug("BinaryOpUGen", 2, [(1, 0), (-1, 1)], 1, 2)                       # mnożenie
    ug("Out", 2, [(-1, 0), (2, 0)], 0, 0)
    d += struct.pack(">i", len(ugens)) + b"".join(ugens) + struct.pack(">h", 0)
    return d

def pad(b): return b + b"\0" * (-len(b) % 4)
def osc_str(s): return pad(s.encode() + b"\0")
def msg(addr, *args):
    tag, data = ",", b""
    for a in args:
        if isinstance(a, bytes): tag += "b"; data += struct.pack(">i", len(a)) + pad(a)
        elif isinstance(a, int): tag += "i"; data += struct.pack(">i", a)
        elif isinstance(a, float): tag += "f"; data += struct.pack(">f", a)
        else: tag += "s"; data += osc_str(a)
    return osc_str(addr) + osc_str(tag) + data

def bundle(t, *msgs):
    body = b"#bundle\0" + struct.pack(">Q", int(t * 2**32) if t > 0 else 1)
    for m in msgs: body += struct.pack(">i", len(m)) + m
    return struct.pack(">i", len(body)) + body

score = bundle(0.0, msg("/d_recv", synthdef()))
for i, (t, f) in enumerate([(0.0, 440.0), (0.5, 550.0), (1.0, 660.0)]):
    score += bundle(t, msg("/s_new", "sinus", 1000 + i, 0, 0, "freq", f))
    score += bundle(t + 0.5, msg("/n_free", 1000 + i))
score += bundle(1.6, msg("/c_set", 0, 0.0))                              # koniec partytury
open(sys.argv[1] if len(sys.argv) > 1 else "partytura.osc", "wb").write(score)
