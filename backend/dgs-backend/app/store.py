"""Kleine SQLite-Datenbank: Übersetzungs-Cache und Rückmeldungen.

Der Cache spart Gemini-Anfragen (Gratis-Kontingent) und macht wiederholte Sätze sofort fertig.
Der Schlüssel enthält Modell und Prompt-Version. Ändert sich eine von beiden, wird automatisch
neu übersetzt und der alte Cache bleibt einfach ungenutzt.
"""
import hashlib
import json
import re
import sqlite3
import threading
import time
from pathlib import Path

MAX_CACHE_EINTRAEGE = 5000


def normalisiere(text: str) -> str:
    """Gleiche Sätze in anderer Schreibweise (Großschreibung, Leerzeichen) teilen sich einen Eintrag."""
    return re.sub(r"\s+", " ", text.strip()).casefold()


def cache_key(text: str, modell: str, prompt_version: str) -> str:
    return hashlib.sha256(f"{prompt_version}|{modell}|{normalisiere(text)}".encode()).hexdigest()


class Store:
    def __init__(self, pfad: str | Path):
        pfad = Path(pfad)
        if str(pfad) != ":memory:":
            pfad.parent.mkdir(parents=True, exist_ok=True)
        self._db = sqlite3.connect(str(pfad), check_same_thread=False)
        self._lock = threading.Lock()
        with self._lock, self._db:
            self._db.executescript(
                """
                CREATE TABLE IF NOT EXISTS uebersetzungen (
                    schluessel TEXT PRIMARY KEY,
                    antwort TEXT NOT NULL,
                    erstellt REAL NOT NULL,
                    treffer INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS rueckmeldungen (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    erstellt REAL NOT NULL,
                    original TEXT NOT NULL,
                    glossen TEXT NOT NULL,
                    korrektur TEXT,
                    kommentar TEXT,
                    modell TEXT
                );
                """
            )

    # --- Übersetzungs-Cache ---

    def hole_uebersetzung(self, schluessel: str) -> dict | None:
        with self._lock, self._db:
            zeile = self._db.execute("SELECT antwort FROM uebersetzungen WHERE schluessel = ?", (schluessel,)).fetchone()
            if zeile is None:
                return None
            self._db.execute("UPDATE uebersetzungen SET treffer = treffer + 1 WHERE schluessel = ?", (schluessel,))
            return json.loads(zeile[0])

    def speichere_uebersetzung(self, schluessel: str, antwort: dict) -> None:
        with self._lock, self._db:
            self._db.execute(
                "INSERT OR REPLACE INTO uebersetzungen (schluessel, antwort, erstellt, treffer) VALUES (?, ?, ?, 0)",
                (schluessel, json.dumps(antwort, ensure_ascii=False), time.time()),
            )
            self._db.execute(
                "DELETE FROM uebersetzungen WHERE schluessel IN "
                "(SELECT schluessel FROM uebersetzungen ORDER BY erstellt DESC LIMIT -1 OFFSET ?)",
                (MAX_CACHE_EINTRAEGE,),
            )

    def loesche_uebersetzung(self, schluessel: str) -> bool:
        with self._lock, self._db:
            return self._db.execute("DELETE FROM uebersetzungen WHERE schluessel = ?", (schluessel,)).rowcount > 0

    # --- Rückmeldungen ---

    def speichere_rueckmeldung(
        self, original: str, glossen: str, korrektur: str | None, kommentar: str | None, modell: str | None
    ) -> int:
        with self._lock, self._db:
            cursor = self._db.execute(
                "INSERT INTO rueckmeldungen (erstellt, original, glossen, korrektur, kommentar, modell) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                (time.time(), original, glossen, korrektur, kommentar, modell),
            )
            return int(cursor.lastrowid)

    def liste_rueckmeldungen(self, limit: int = 100) -> list[dict]:
        with self._lock:
            zeilen = self._db.execute(
                "SELECT id, erstellt, original, glossen, korrektur, kommentar, modell "
                "FROM rueckmeldungen ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
        spalten = ("id", "erstellt", "original", "glossen", "korrektur", "kommentar", "modell")
        return [dict(zip(spalten, z)) for z in zeilen]
