"""Tests ohne Netzwerk: Token-Zerlegung und Auswahl des passenden SignDict-Eintrags."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from main import pick_entry, search_attempts, tokenize  # noqa: E402


def entry(text, url="http://v/x.mp4"):
    return {"id": text, "text": text, "currentVideo": {"videoUrl": url, "license": "CC", "user": {"name": "A"}}}


def test_tokenize_neue_schreibweise():
    assert tokenize("MORGEN ICH MEIN ER/SIE M A I 25 WAS") == [
        "MORGEN", "ICH", "MEIN", "ER/SIE", "M", "A", "I", "25", "WAS",
    ]


def test_tokenize_entfernt_satzzeichen():
    assert tokenize("DU HUNGER?") == ["DU", "HUNGER"]


def test_tokenize_alte_schreibweise_bleibt_lesbar():
    assert tokenize("IX-ich POSS-mein A-N-N-A KINO") == ["ich", "mein", "A", "N", "N", "A", "KINO"]


def test_exakter_treffer_vor_aehnlichem_wort():
    # SignDict liefert zu "er" zuerst "Erbse"
    entries = [entry("Erbse"), entry("Erdbeere"), entry("er")]
    assert pick_entry(entries, ["ER"])["text"] == "er"


def test_kein_exakter_treffer_ergibt_kein_video():
    assert pick_entry([entry("Erbse"), entry("Erde")], ["ER"]) is None


def test_gross_und_kleinschreibung_egal():
    assert pick_entry([entry("Kino")], ["KINO"])["text"] == "Kino"


def test_doppelform_findet_sammeleintrag():
    assert pick_entry([entry("er, sie, es")], ["ER", "SIE"])["text"] == "er, sie, es"


def test_einzelteil_findet_sammeleintrag():
    assert pick_entry([entry("sein, ihr")], ["IHR"])["text"] == "sein, ihr"


def test_eintrag_ohne_video_wird_uebersprungen():
    no_video = {"id": 1, "text": "ich", "currentVideo": None}
    assert pick_entry([no_video, entry("ich", "http://v/ich.mp4")], ["ICH"])["currentVideo"]["videoUrl"] == "http://v/ich.mp4"


def test_suchversuche_fuer_doppelform():
    assert search_attempts("ER/SIE") == [("ER/SIE", ["ER", "SIE"]), ("ER", ["ER"]), ("SIE", ["SIE"])]
    assert search_attempts("KINO") == [("KINO", ["KINO"])]


def test_kleingeschriebener_eintrag_bevorzugt():
    entries = [entry("Morgen", "http://v/tageszeit.mp4"), entry("morgen", "http://v/zeitangabe.mp4")]
    assert pick_entry(entries, ["MORGEN"])["currentVideo"]["videoUrl"] == "http://v/zeitangabe.mp4"


# --- Schnittzeiten (trim.py), mit künstlichen Bildunterschieden ---
import numpy as np  # noqa: E402

import trim  # noqa: E402


def kurve(fps=25, ruhe_vorn=2.0, bewegung=1.5, ruhe_hinten=1.0, rauschen=0.3, hand=2.0):
    n = lambda s: int(s * fps)
    return np.concatenate([
        np.full(n(ruhe_vorn), rauschen), np.full(n(bewegung), hand), np.full(n(ruhe_hinten), rauschen),
    ]), fps, ruhe_vorn + bewegung + ruhe_hinten


def test_ruhepausen_werden_abgeschnitten():
    diffs, fps, dauer = kurve()
    start, ende = trim.schnittzeiten(trim.aktive_spanne(diffs, fps), dauer)
    assert 1.6 <= start <= 1.9   # Bewegung beginnt bei 2.0, minus Sicherheitsrand
    assert 3.4 <= ende <= 3.8    # Bewegung endet bei 3.5, plus Sicherheitsrand


def test_bildrauschen_allein_ergibt_keine_spanne():
    diffs, fps, dauer = kurve(bewegung=0.0, hand=0.3)
    assert trim.schnittzeiten(trim.aktive_spanne(diffs, fps), dauer) is None


def test_einzelnes_zucken_verschiebt_den_start_nicht():
    diffs, fps, dauer = kurve()
    diffs[5] = 3.0  # ein einzelner Ausreißer in der Ruhepose
    start, _ = trim.schnittzeiten(trim.aktive_spanne(diffs, fps), dauer)
    assert start > 1.5


# --- Buchstabieren ---
from main import buchstabier_zeichen  # noqa: E402


def test_wort_wird_in_buchstaben_zerlegt():
    assert buchstabier_zeichen("SCHWESTER") == list("schwester")


def test_umlaut_und_eszett():
    assert buchstabier_zeichen("GRÖSSE") == list("grösse")
    assert buchstabier_zeichen("STRAßE") == list("strasse")


def test_ziffern_werden_einzeln_buchstabiert():
    assert buchstabier_zeichen("2026") == ["2", "0", "2", "6"]


def test_nicht_buchstabierbar():
    assert buchstabier_zeichen("ER/SIE") is None   # Schrägstrich
    assert buchstabier_zeichen("M") is None        # ein Zeichen, nichts zu buchstabieren
    assert buchstabier_zeichen("A" * 16) is None   # zu lang
    assert buchstabier_zeichen("CAFÉ") is None     # Zeichen ohne Clip


# --- Zugriffsschutz ---
import main  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402


def anfrage(client, **kwargs):
    # Leerer Text: keine Anfrage an SignDict nötig
    return client.post("/api/glossary-videos", json={"glossary_text": ""}, **kwargs)


def test_token_wird_geprueft(monkeypatch):
    monkeypatch.setattr(main, "APP_TOKEN", "geheim")
    web = TestClient(main.app)
    assert anfrage(web).status_code == 401
    assert anfrage(web, headers={"X-App-Token": "falsch"}).status_code == 401
    assert anfrage(web, headers={"X-App-Token": "geheim"}).status_code == 200


def test_ohne_token_einstellung_ist_alles_offen(monkeypatch):
    monkeypatch.setattr(main, "APP_TOKEN", "")
    assert anfrage(TestClient(main.app)).status_code == 200


def test_begrenzung_pro_minute(monkeypatch):
    monkeypatch.setattr(main, "APP_TOKEN", "")
    monkeypatch.setattr(main, "RATE_LIMIT_PER_MINUTE", 2)
    main._anfragen.clear()
    web = TestClient(main.app)
    assert anfrage(web).status_code == 200
    assert anfrage(web).status_code == 200
    assert anfrage(web).status_code == 429
    main._anfragen.clear()


# --- Wörterbuch-Suche ---
from main import waehle_treffer  # noqa: E402


def test_genaue_treffer_stehen_vor_aehnlichen():
    entries = [entry("Erbse"), entry("Morgen"), entry("morgen"), entry("Erde")]
    treffer = waehle_treffer(entries, "morgen", 10)
    assert [e["text"] for e, _ in treffer] == ["morgen", "Morgen", "Erbse", "Erde"]
    assert [genau for _, genau in treffer] == [True, True, False, False]


def test_limit_und_eintraege_ohne_video():
    ohne_video = {"id": 1, "text": "kino", "currentVideo": None}
    entries = [ohne_video] + [entry(f"kino{i}") for i in range(5)]
    treffer = waehle_treffer(entries, "kino", 3)
    assert len(treffer) == 3
    assert all(e["currentVideo"] for e, _ in treffer)


def test_suche_endpunkt(monkeypatch):
    monkeypatch.setattr(main, "APP_TOKEN", "")
    main._anfragen.clear()

    async def fake_suche(client, term):
        assert term == "Kino"
        return [entry("Kinosaal", "http://v/saal.mp4"), entry("Kino", "http://v/kino.mp4")]

    async def fake_schnitt(client, url):
        return (1.0, 2.5) if url.endswith("kino.mp4") else None

    monkeypatch.setattr(main, "search_signdict", fake_suche)
    monkeypatch.setattr(main, "trim_zeiten", fake_schnitt)
    main._schnitt_cache.clear()

    antwort = TestClient(main.app).get("/api/search", params={"q": " Kino "})
    assert antwort.status_code == 200
    daten = antwort.json()
    assert daten["query"] == "Kino"
    erster, zweiter = daten["results"]
    assert erster["text"] == "Kino" and erster["exact"] is True
    assert erster["trim_start"] == 1.0 and erster["trim_end"] == 2.5
    assert zweiter["text"] == "Kinosaal" and zweiter["exact"] is False
    assert zweiter["trim_start"] is None


def test_suche_braucht_token_und_text(monkeypatch):
    monkeypatch.setattr(main, "APP_TOKEN", "geheim")
    web = TestClient(main.app)
    assert web.get("/api/search", params={"q": "kino"}).status_code == 401
    assert web.get("/api/search", params={"q": ""}, headers={"X-App-Token": "geheim"}).status_code == 422
