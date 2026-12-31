"""배경음(직접 합성, 저작권 문제 없음) 20초를 WAV로 만든다. 사용: python3 make_music.py out.wav <일간 번호 0-9>"""
import math, struct, sys, wave
SR, DUR = 44100, 20
D = int(sys.argv[2])
KEY = (0, 3, -2, 5, -4)[D // 2]      # 오행마다 조가 다름
YIN = D % 2                           # 음 일간은 한 박 걸러 더 성글게
buf = [0.0] * (SR * DUR)
def note(t, f, length, vol, decay):
    a = int(t * SR)
    for i in range(min(int(length * SR), len(buf) - a)):
        x = i / SR
        env = min(1, x / .012) * math.exp(-x * decay) * min(1, (length - x) / .05)
        buf[a + i] += vol * env * (math.sin(2*math.pi*f*x) + .35*math.sin(4*math.pi*f*x) + .12*math.sin(6*math.pi*f*x))
def pad(t, f, length, vol):
    a = int(t * SR)
    for i in range(min(int(length * SR), len(buf) - a)):
        x = i / SR
        env = math.sin(math.pi * x / length) ** .7
        buf[a + i] += vol * env * (math.sin(2*math.pi*f*x) + .5*math.sin(2*math.pi*f*1.003*x))
hz = lambda m: 440 * 2 ** ((m - 69 + KEY) / 12)
chords = [(57, 64, 69, 72), (53, 60, 69, 72), (48, 55, 67, 72), (55, 62, 67, 71)]
beat = .5
for bar in range(10):
    c = chords[bar % 4]; t = bar * 4 * beat
    for m in c[:3]: pad(t, hz(m), 2.6, .045)
    for k, m in enumerate((c[0] + 12, c[2], c[3], c[2] + 12)):
        if not (YIN and k == 3): note(t + k * beat, hz(m), 1.8, .11, 2.6)
for t in (0, 3, 6.5, 9.7, 12.7, 16): note(t, hz(88), 1.5, .07, 4)
peak = max(map(abs, buf)); n = len(buf)
w = wave.open(sys.argv[1], 'wb'); w.setparams((1, 2, SR, 0, 'NONE', ''))
w.writeframes(b''.join(struct.pack('<h', int(v / peak * .7 * min(1, (n - i) / (SR * 1.5)) * 32767)) for i, v in enumerate(buf))); w.close()
