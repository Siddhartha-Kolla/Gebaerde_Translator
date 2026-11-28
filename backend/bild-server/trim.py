"""Findet in einem Gebärdenvideo den Teil, in dem wirklich gebärdet wird.

SignDict-Clips beginnen oft mit mehreren Sekunden Ruhepose und enden mit einer
weiteren Pause. Für die Wiedergabe mehrerer Gebärden nacheinander werden diese
Pausen abgeschnitten. Dafür wird nichts neu kodiert: Der Server meldet nur
Start- und Endzeit, die App spult dorthin.

Erkennung: Bildunterschiede zwischen aufeinanderfolgenden Frames (klein
gerechnet, Graustufen). Solange die Person ruht, sind sie fast null. Sobald die
Hände sich bewegen, steigen sie deutlich.
"""
import os
import tempfile

import numpy as np

try:
    import cv2
except ImportError:  # ohne OpenCV gibt es keine Kürzung, alles andere läuft weiter
    cv2 = None

# Sicherheitsrand um die erkannte Bewegung, in Sekunden
VOR_BEWEGUNG = 0.25
NACH_BEWEGUNG = 0.1
# Mindestens so viele der 5 Frames um eine Stelle müssen bewegt sein, damit sie zählt
# (ein einzelnes Zucken oder Rauschen soll nicht den Start verschieben)
MIN_BEWEGTE_FRAMES = 4
FENSTER = 5


def aktive_spanne(diffs: np.ndarray, fps: float) -> tuple[float, float] | None:
    """Gibt (start, ende) in Sekunden zurück, in denen Bewegung stattfindet.

    `diffs[i]` ist der Unterschied zwischen Frame i und i+1."""
    if len(diffs) < FENSTER:
        return None
    geglaettet = np.convolve(diffs, np.ones(3) / 3, mode="same")
    # Bildrauschen der Ruhepose (ca. 0.2 bis 0.4) liegt deutlich unter einer Handbewegung (ab ca. 0.7).
    ruhe = float(np.percentile(geglaettet, 20))
    spitze = float(np.percentile(geglaettet, 95))
    schwelle = max(0.5, min(2.5 * ruhe, 0.25 * spitze))
    bewegt = (geglaettet > schwelle).astype(int)
    dichte = np.convolve(bewegt, np.ones(FENSTER, dtype=int), mode="same")
    treffer = np.where((dichte >= MIN_BEWEGTE_FRAMES) & (bewegt == 1))[0]
    if len(treffer) == 0:
        return None
    return treffer[0] / fps, (treffer[-1] + 1) / fps


def schnittzeiten(spanne: tuple[float, float] | None, dauer: float) -> tuple[float, float] | None:
    """Fügt den Sicherheitsrand hinzu und begrenzt auf die Videolänge."""
    if spanne is None:
        return None
    start = max(0.0, spanne[0] - VOR_BEWEGUNG)
    ende = min(dauer, spanne[1] + NACH_BEWEGUNG)
    if ende - start < 0.3:  # zu kurz, wahrscheinlich Fehlerkennung
        return None
    return round(start, 2), round(ende, 2)


def frame_unterschiede(pfad: str) -> tuple[np.ndarray, float, float]:
    """Liest das Video und gibt (Unterschiede, fps, Dauer) zurück."""
    cap = cv2.VideoCapture(pfad)
    try:
        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        vorher, diffs = None, []
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            grau = cv2.cvtColor(cv2.resize(frame, (160, 90)), cv2.COLOR_BGR2GRAY).astype(np.float32)
            if vorher is not None:
                diffs.append(float(np.abs(grau - vorher).mean()))
            vorher = grau
        return np.array(diffs), fps, (len(diffs) + 1) / fps
    finally:
        cap.release()


def analysiere_bytes(daten: bytes) -> tuple[float, float] | None:
    """Analysiert ein heruntergeladenes Video. None = nicht kürzen."""
    if cv2 is None:
        return None
    fd, pfad = tempfile.mkstemp(suffix=".mp4")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(daten)
        diffs, fps, dauer = frame_unterschiede(pfad)
        return schnittzeiten(aktive_spanne(diffs, fps), dauer)
    finally:
        os.remove(pfad)
