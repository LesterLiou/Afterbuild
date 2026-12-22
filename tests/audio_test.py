import unittest, sys
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from analyze import analyze
from narration import duck
from melody import generate

def clicks(bpm,weak=1):
    data=np.zeros(16*16000)
    t=np.arange(900)/16000
    for i,beat in enumerate(np.arange(.125,15.9,60/bpm)):
        k=round(beat*16000)
        data[k:k+len(t)]+=np.sin(2*np.pi*568*t)*np.exp(-t*65)*(weak if i%2 else 1)
    return data

class TestAudio(unittest.TestCase):
    def test_tempos(self):
        for bpm in [60,72,85,90,96,100,110,120,128,140,160,180]:
            with self.subTest(bpm=bpm):
                r=analyze(clicks(bpm))
                self.assertAlmostEqual(r['bpm'],bpm,delta=1)
                self.assertAlmostEqual(r['firstBeat'],.125,delta=.04)
    def test_alternating_accents(self):
        self.assertAlmostEqual(analyze(clicks(120,.28))['bpm'],120,delta=1)
    def test_silence(self):
        with self.assertRaises(ValueError):analyze(np.zeros(90000))
    def test_duck(self):
        env=duck(np.r_[np.zeros(48000),np.ones(48000)*.2,np.zeros(48000)])
        self.assertAlmostEqual(env[0],1)
        self.assertAlmostEqual(env[72000],10**(-12/20),places=4)
        self.assertAlmostEqual(env[-1],1)
    def test_neural(self):
        film={'style':'minimal','beats':32,'seed':12}
        self.assertEqual(generate(film),generate(film))
        self.assertNotEqual(generate(film),generate({**film,'seed':33}))
if __name__=='__main__':unittest.main()
