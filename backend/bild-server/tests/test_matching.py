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
