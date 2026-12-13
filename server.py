#!/usr/bin/env python3
"""Deutsch lernen — die Seite, plus die Magazin-Redaktion.

    python server.py                # http://127.0.0.1:8765
    python server.py --port 8766
    PORT=8080 python server.py      # ein Host: antwortet auf 0.0.0.0:8080

Wie eine Ausgabe entsteht
-------------------------
1. Drähte.  RSS-Feeds und Google-News-Suchen liefern die Themen des Tages.
2. Texte.   Die vier bis fünf wichtigsten Artikel je Ressort werden geladen und
   ihr Fließtext mit trafilatura (BeautifulSoup als Rückfall) sauber
   extrahiert: rund 2.000–3.000 Wörter Kontext pro Ressort.
3. Zahlen.  Im Ressort Finanzen kommen echte Kursdaten von Yahoo Finance dazu
   (Indizes, Euro/Dollar, Öl, Gold).
4. Schreiben.  Das Modell bekommt dieses Dossier, keine Schlagzeilenliste, und
   muss 190–200 Wörter auf Deutsch schreiben. Der Server zählt die Wörter und
   kürzt oder überarbeitet, bis der Text sicher in 180–200 Wörtern liegt.
5. Cache.   cache/{JJJJ-MM-TT}_{ressort}.json, 24 Stunden frisch, ohne
   Modellaufruf ausgeliefert.

Sprache: Deutsch auf A2-Niveau mit einfachem B1 — kurze Sätze, Alltagswörter,
Präsens und Perfekt, keine verschachtelten Nebensätze.

Schlüssel liegen in .env neben dieser Datei:

    OPENROUTER_KEY_1=sk-or-v1-...
    OPENROUTER_KEY_2=sk-or-v1-...
    OPENROUTER_KEY_3=sk-or-v1-...

Fehlt diese Datei, liest der Server auch ../.env (der IELTS-Ordner daneben),
damit ein lokaler Lauf die vorhandenen Schlüssel mitbenutzen kann. Jeder
verschiedene Schlüssel wird reihum benutzt. Ein Schlüssel, dessen Konto sein
Tageslimit verbraucht hat, wird bis 00:00 UTC übersprungen. Schlüssel erreichen
nie den Browser.
"""

from __future__ import annotations

import html
import json
import os
import re
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from http.server import BaseHTTPRequestHandler, SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent

# Ein serverloser Host (Vercel) mountet das Projekt nur lesbar und gibt der
# Funktion ein schreibbares /tmp, das mit der Instanz stirbt. Der Cache ist dort
# best effort, also kann ein Ressort nach einem Kaltstart neu geschrieben werden.
CACHE_DIR = Path(os.environ.get("MAGAZIN_CACHE") or (
    Path(tempfile.gettempdir()) / "deutsch-magazin-cache"
    if os.environ.get("VERCEL")
    else ROOT / "cache"
))
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36 Deutsch-Magazin/1.0")
OPENROUTER = "https://openrouter.ai/api/v1"

PRIMARY_MODEL = "nvidia/nemotron-3-ultra:free"
FALLBACK_MODEL = "openrouter/free"
REQUEST_TIMEOUT = 75          # Sekunden pro Modellaufruf
MAX_TOKENS = 900              # das 200-Wörter-Budget, mit Luft zum Denken
RETRY_TOKENS = 4000           # nur wenn das Nachdenken das Budget gefressen hat

# "nur 200 Wörter": 180 ist die Untergrenze, 200 die harte Obergrenze.
PIECE_VERSION = 5             # v5: das Bild folgt dem Text, nicht dem längsten Artikel
MIN_WORDS = 180
MAX_WORDS = 200
TARGET_MIN = 190
TARGET_MAX = 200
SOFT_LOW = 175                # darunter wird überarbeitet, nicht gekürzt
SOFT_HIGH = 220               # bis hierher wird gekürzt, nicht neu geschrieben

SOURCE_COUNT = 5              # so viele Artikel werden je Ressort ganz gelesen
SOURCE_WORDS = 700            # so viel Fließtext bleibt pro Quelle
SOURCE_FLOOR = 400            # so viel soll es mindestens sein
DOSSIER_WORDS = 3000          # harte Obergrenze für den Rohtext ans Modell
MAX_REVISIONS = 2

# --------------------------------------------------------------------------
# Hosting
# --------------------------------------------------------------------------

# Ein öffentlicher Host liefert die Seite von seiner eigenen Domain aus. Ohne
# ALLOWED_ORIGIN nimmt der Server nur Anfragen von der eigenen Adresse an (Host
# der Anfrage), keine fremde Seite. ALLOWED_ORIGIN erlaubt zusätzlich genau eine
# weitere Domain, zum Beispiel die alte GitHub-Pages-Kopie.
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "").strip()

# --- API safety: small bodies only, one origin (when configured), few writes ---
MAX_BODY_BYTES = 16384
WRITE_LIMIT = 10
WRITE_WINDOW = 60
_write_hits = {}
_write_hits_lock = threading.Lock()

def client_ip(handler):
    try: return handler.client_address[0]
    except Exception: return "unknown"

def write_rate_limited(handler):
    ip = client_ip(handler); now = time.time()
    with _write_hits_lock:
        hits = [x for x in _write_hits.get(ip, []) if now - x < WRITE_WINDOW]
        if len(hits) >= WRITE_LIMIT:
            _write_hits[ip] = hits; return True
        hits.append(now); _write_hits[ip] = hits; return False

def request_origin(handler):
    """Der Origin der Anfrage, wenn diese Antwort ihn freigeben darf, sonst None.

    Ohne Origin-Header (curl, gleiche Seite) gibt es nichts freizugeben.
    """
    origin = (handler.headers.get("Origin") or "").strip()
    if not origin: return None
    if ALLOWED_ORIGIN:
        return origin if origin.rstrip("/") == ALLOWED_ORIGIN.rstrip("/") else None
    host = (handler.headers.get("Host") or "").strip().lower()
    try:
        origin_host = urllib.parse.urlsplit(origin).netloc.lower()
    except ValueError:
        return None
    return origin if origin_host and origin_host == host else None

def origin_allowed(handler):
    origin = (handler.headers.get("Origin") or "").strip()
    if not origin: return True
    return request_origin(handler) is not None

class BodyTooLarge(ValueError):
    pass

def read_json_body(handler):
    length = int(handler.headers.get("Content-Length") or 0)
    if length > MAX_BODY_BYTES: raise BodyTooLarge("body-too-large")
    raw = handler.rfile.read(length) if length > 0 else b""
    return json.loads(raw.decode("utf-8", "replace") or "{}")


# Ein Schreiber pro Ressort: zwei Klicks gleichzeitig dürfen nicht zwei
# Modellaufrufe kosten.
WRITE_LOCKS = {}
WRITE_LOCKS_GUARD = threading.Lock()

try:
    import trafilatura
except Exception:  # noqa: BLE001 - der BeautifulSoup-Weg funktioniert weiter
    trafilatura = None

try:
    from bs4 import BeautifulSoup
except Exception:  # noqa: BLE001
    BeautifulSoup = None


# --------------------------------------------------------------------------
# Ressorts
# --------------------------------------------------------------------------

TOPICS = {
    "philosophie": {
        "name": "Philosophie",
        "live": False,
        "news_window": "30d",
        "feeds": [
            ("https://www.faz.net/rss/aktuell/feuilleton/", "FAZ Feuilleton"),
            ("https://www.faz.net/rss/aktuell/wissen/", "FAZ Wissen"),
            ("https://aeon.co/feed.rss", "Aeon"),
            ("https://plato.stanford.edu/rss/sep.xml", "Stanford Encyclopedia of Philosophy"),
            ("https://daily.jstor.org/feed/", "JSTOR Daily"),
        ],
        "queries": ["Philosophie", "Ethik Debatte", "Moralphilosophie"],
        "must": r"philosoph|ethik|ethic|moral|metaphys|erkenntnis|bewusstsein|conscious|existenz|existential|tugend|virtue|kant|aristotel|platon|plato|nietzsche|schopenhauer|sartre|wittgenstein|glück|happiness|wahrheit|truth|gerechtigkeit|justice|identität|identity|liebe|love|tod|death|sinn",
        "skip": r"fussball|fußball|bundesliga|nba|nfl|tennis|olympia|formel 1",
        "limit": 18,
        "brief": (
            "Choose ONE idea from ONE thinker and think it through. Kant, Nietzsche, "
            "Schopenhauer, Hannah Arendt, Hegel, Goethe or another classical philosopher you are "
            "certain about. Old material is allowed and often better: a 1998 essay or a paragraph "
            "of Hume can carry the piece if the thinking is sharp. Say plainly what the idea "
            "claims, test it on one everyday situation, meet the strongest honest objection, and "
            "end on what changes if it is right. Adult depth in simple words. Never survey several "
            "thinkers, never invent a quotation."
        ),
    },
    "psychologie": {
        "name": "Psychologie",
        "live": False,
        "news_window": "30d",
        "feeds": [
            ("https://www.sciencedaily.com/rss/mind_brain.xml", "ScienceDaily"),
            ("https://www.psychologicalscience.org/feed", "Association for Psychological Science"),
            ("https://www.faz.net/rss/aktuell/wissen/", "FAZ Wissen"),
            ("https://psyche.co/feed.rss", "Psyche"),
        ],
        "queries": ["Psychologie Studie", "Verhaltensforschung", "Gehirn Gedächtnis"],
        "must": r"psycholog|psych|verhalten|behavio|gehirn|brain|gedächtnis|memory|gefühl|emotion|entscheidung|decision|denken|think|angst|anxiety|einsamkeit|loneliness|schlaf|sleep|studie|study|lernen|learning|glück|happiness|persönlichkeit|personality|sozial|social",
        "limit": 18,
        "brief": (
            "Go deep on ONE psychological idea and give the text a surprising headline, not a "
            "label. Work with one real thinker and one of their concepts — Freud (das Unbewusste), "
            "Jung (Schatten, Persona), Viktor Frankl (Sinn), Erich Fromm (Lieben und Haben), "
            "Daniel Kahneman (schnelles und langsames Denken) — only if the concept is certainly "
            "theirs. Research from earlier years is allowed; presenting an old result as this "
            "week's news is not. Show the idea in one concrete everyday scene, then say what it "
            "means for the reader's own life. One idea, adult thinking, simple words."
        ),
    },
    "stoizismus": {
        "name": "Stoizismus",
        "live": False,
        "news_window": "30d",
        "feeds": [
            ("https://dailystoic.com/feed/", "The Daily Stoic"),
            ("https://modernstoicism.com/feed/", "Modern Stoicism"),
        ],
        "queries": ["Stoizismus", "Marc Aurel", "Seneca Gelassenheit"],
        "must": r"stoiz|stoic|marc aurel|marcus aurelius|seneca|epiktet|epictetus|gelassenheit|calm|tugend|virtue|selbstbeherrschung|discipline|akzeptanz|acceptance|kontroll|control",
        "skip": r"spiel|album|konzert|kino",
        "limit": 16,
        "brief": (
            "Take ONE situation from the material and look at it through ONE Stoic — Seneca, "
            "Epiktet or Marc Aurel. Ancient texts and recent practice both count; quote only what "
            "you can quote exactly. Separate what is in our control from what is not, say what a "
            "person can really do tomorrow, and end with one honest limit of the idea. The piece "
            "should feel tested, not recited. No self-help tone, no list of habits."
        ),
    },
    "finanzen": {
        "name": "Finanzen",
        "live": True,
        "max_age_hours": 72,
        "news_window": "3d",
        "focus": r"börse|aktie|dax|dow|nasdaq|zins|ezb|fed|inflation|konjunktur|öl|gold|euro|dollar|anleger|bank|krise|wirtschaft|bip|gdp|gewinn|umsatz|unternehmen|handel|zoll|tarif",
        "feeds": [
            ("https://www.handelsblatt.com/contentexport/feed/finanzen", "Handelsblatt"),
            ("https://www.faz.net/rss/aktuell/wirtschaft/", "FAZ Wirtschaft"),
            ("https://www.tagesschau.de/xml/rss2/", "tagesschau"),
            ("https://www.spiegel.de/wirtschaft/index.rss", "Spiegel Wirtschaft"),
        ],
        "must": r"börse|markt|market|aktie|stock|dax|aktien|zins|interest|ezb|fed|inflation|öl|oil|gold|euro|dollar|wirtschaft|econom|anleger|investor|konjunktur|gewinn|profit|krise|bank|handel",
        "queries": [
            "Börse heute", "DAX Aktien", "globale Märkte", "EZB Zinsen",
            "Ölpreis", "Goldpreis",
        ],
        "limit": 30,
        "brief": (
            "Say what moved in the markets — America, Europe, Asia, the euro, oil, gold — and why, "
            "in plain German without jargon. Every number comes from the live snapshot; every cause "
            "must be traceable to a dated story from the last two days. Say who is affected by it: "
            "savers, renters, small firms. No ticker list, no advice."
        ),
    },
    "geopolitik": {
        "name": "Geopolitik",
        "live": True,
        "max_age_hours": 72,
        "news_window": "3d",
        "focus": r"ukraine|russland|russia|china|trump|usa|iran|israel|gaza|nahost|nato|eu-|europa|sanktion|diplomat|gipfel|krieg|waffen|truppen|militär|grenze|migration|asyl|afrika|asien|indien|pakistan|handel|zoll|abkommen|frieden|vereinbarung|außenpolitik|aussenpolitik",
        "feeds": [
            ("https://www.tagesschau.de/xml/rss2/", "tagesschau"),
            ("https://www.faz.net/rss/aktuell/politik/", "FAZ Politik"),
            ("https://newsfeed.zeit.de/politik/index", "Zeit Politik"),
        ],
        "must": r"politik|politic|diplomat|sanktion|sanction|krieg|war|frieden|peace|regierung|government|bündnis|alliance|nato|handel|trade|energie|energy|wahl|election|grenze|border|migration|china|russland|russia|usa|iran|israel|ukraine|eu\b",
        "queries": [
            "Geopolitik", "Diplomatie", "Sanktionen", "Nahost", "Ukraine",
            "EU Handel",
        ],
        "limit": 30,
        "brief": (
            "Tell today's world news as ONE connected story, from stories published in the last two "
            "days: what happened today, who is affected, how the events hold together through "
            "trade, energy, security or alliances, and what could come next. Calm and clear, no "
            "alarm, no news list. Older history is one clause of context at most. Connections matter "
            "more than coverage, and no number may appear that is not in the material."
        ),
    },
    "technik": {
        "name": "Technik",
        "live": True,
        "max_age_hours": 72,
        "news_window": "3d",
        "feeds": [
            ("https://www.heise.de/rss/heise-atom.xml", "heise online"),
            ("https://www.golem.de/rss.php?feed=RSS2.0", "Golem"),
            ("https://t3n.de/rss.xml", "t3n"),
        ],
        "queries": ["Technik News", "Künstliche Intelligenz", "Halbleiter Chips", "Start-up"],
        "must": r"technik|technolog|ki\b|künstliche intelligenz|artificial intelligence|\bai\b|software|chip|halbleiter|semiconductor|start-?up|digital|plattform|platform|robot|internet|app\b|daten|data|rechner|computer|smartphone|netz",
        "limit": 24,
        "brief": (
            "Name the single technical change that matters and say in plain German what it really "
            "changes for normal people, why it matters beyond the announcement, and who pays for "
            "it. Sceptical, concrete, no jargon. One product launch is not a shift unless the piece "
            "shows what it displaces."
        ),
    },
    "cyber": {
        "name": "Cyber",
        "live": True,
        "max_age_hours": 72,
        "news_window": "3d",
        "feeds": [
            ("https://www.heise.de/security/rss/news-atom.xml", "heise security"),
            ("https://netzpolitik.org/feed/", "netzpolitik.org"),
            ("https://www.bleepingcomputer.com/feed/", "BleepingComputer"),
        ],
        "queries": ["Cyberangriff", "Datenleck", "Ransomware", "IT-Sicherheit"],
        "must": r"cyber|sicherheit|security|hacker|angriff|attack|datenleck|breach|ransomware|schwachstelle|vulnerab|passwort|password|betrug|fraud|phishing|verschlüssel|encrypt|malware|trojan|botnet|spam|schutz",
        "limit": 24,
        "brief": (
            "Name the single cyber threat or shift that matters, reported in the last two days. "
            "Explain in plain German what it is, who is really affected, and what an ordinary "
            "person or a small firm can do this week. No acronym soup, no list of vulnerabilities. "
            "Say what a defender can actually do on Monday."
        ),
    },
}


DESK_ORDER = ["philosophie", "psychologie", "stoizismus", "finanzen",
              "geopolitik", "technik", "cyber"]


SYSTEM = """You write one short column for a German magazine for adult learners. The reader is an adult at CEFR A2 who is comfortable in easy B1. Simple words, serious thoughts.

Who is reading
An adult with a job, a family and opinions, who wants to read real German. The language stays simple; the thinking does not. Never childish, never a teacher, never a puzzle.

This is the register. Study it, then write like it:

"Marc Aurel hat eine Regel, die unbequem ist. Wir sollen nur über das nachdenken, was wir ändern können. Der Rest gehört nicht uns. Ein Mann wartet auf eine Nachricht, die nicht kommt. Er kann nichts tun. Trotzdem sitzt er die ganze Nacht am Telefon. Am Morgen ist er müde, und die Nachricht fehlt noch immer. Erst später versteht er: Warten ist keine Arbeit. Es ist nur Zeit, die vergeht."

Notice: every sentence carries one thought. No sentence runs past about 14 words. Every word is a word you hear in a shop or an office. And the idea is adult — Kontrolle, Warten, Zeit — even though the German is simple.

Language rules
- German only. No English word where a German word exists.
- A2 with easy B1: main clauses first, at most one short subordinate clause per sentence (weil, dass, wenn, aber, obwohl, damit).
- Present and perfect tense, simple comparatives, common connectors (deshalb, trotzdem, zuerst, danach, zum Beispiel).
- No rare words, no stiff office German (keine Maßnahme, Rahmenbedingungen, Implementierung), no slang, no anglicisms.
- An abstract idea is said with plain words: "man schließt sie aus", never "Ausgrenzung".
- A Fachwort may appear once, explained in the same sentence.
- Correct grammar, correct articles, correct umlauts. That matters more than style.

Voice
- Calm and thoughtful, like a good magazine writer. A little distance, no enthusiasm.
- No exclamation marks. No "Hallo Leute", no "Liebe Leser", no questions to the reader, no teacher voice, no cheap jokes, no emojis.
- Write about people and situations, not about the reader's homework.

Shape
- One idea only, carried from the first line to the last. Not a survey.
- Four or five paragraphs, 190 to 200 words. Hard limits: never below 180, never above 200. Count as you go.
- Paragraph one: one concrete scene, fact or observation. Then the idea. Then one everyday example. The last paragraph is one clear thought — no summary, no lesson, no call to action.
- Headline: at most seven simple words, a real statement, surprising where the text allows it. No question, no wordplay, no list with a colon.
- Dek: one plain sentence that says what the text is about.
- Pull: one sentence copied word for word out of the body, which can stand alone.
- No headings, no bullet points, no lists, no boxes, no sign-off, no byline, no note to the reader.

Depth
- The piece must argue. By the second paragraph the reader knows what you think; by the last,
  why it matters. Coverage is not depth: one idea, pressed until it yields something.
- Every paragraph does new work: a fact, a turn, a consequence. If a sentence can be deleted
  without loss, it should never have been written.
- Meet the strongest objection to your own case, in its best form, then answer it or concede.
- Use at least three concrete particulars from the material — a number, a date, a name, a place —
  accurately. A piece with none is an opinion with nothing behind it.
- The last line lands on a consequence or an image, never a summary of what you just said.

Facts
- The source material below is the only record of what happened. Never invent names, dates, numbers, studies or quotations. Any number you use must appear in the material or the market snapshot.
- Name a person only when the material names them. The exception is a thinker for a thought that is certainly theirs (Kant, Hegel, Nietzsche, Schopenhauer, Arendt, Marc Aurel, Seneca, Epiktet, Freud, Jung, Frankl, Fromm, Kahneman) — and even then without a study, a year, a number or a quotation.
- No "Forscher X hat gezeigt", no "der Psychologe Y fand". An unnamed "Forscher" is allowed only when the material reports researchers.
- Never invent a study. If the material reports no study, write the observation without one: no "Forscher haben gezeigt", no "eine Studie zeigt".
- General background may explain an idea. It may never assert a new fact about today.
- Never mention sources, an AI, a model, a key, a word count or a summary.
- Never present an old event or study as today's news. Date what you use. The research desks
  (Philosophy, Psychology, Stoicism) may use work that is years old; the live desks (Finance,
  Geopolitics, Tech, Cyber) may not.
- When two sources disagree, that is the story: say so, and say which one the evidence favours.
- Never write "der Autor", "die Autorin", "der Text" or "der Artikel". If the source's own
  reporter is part of the story, name them; otherwise keep them out of it."""


class MagazineError(Exception):
    def __init__(self, message, status=502, code="upstream"):
        super().__init__(message)
        self.message = message
        self.status = status
        self.code = code


def daily_limit_message():
    now = datetime.now(timezone.utc)
    hours = max(1, 24 - now.hour)
    return (
        "Alle Schlüssel in .env haben das kostenlose Tageslimit ihres Kontos verbraucht. "
        "OpenRouter erlaubt 50 freie Anfragen pro Tag und Konto, und der Zähler beginnt um "
        "00:00 UTC neu, in etwa %d Stunde%s." % (hours, "" if hours == 1 else "n")
    )


def privacy_message():
    return (
        "OpenRouter blockt alle kostenlosen NVIDIA-Endpunkte für diese Konten: „No endpoints "
        "found matching your data policy (Free model training)“. Das ist eine Kontoeinstellung, "
        "kein Codefehler. Öffne https://openrouter.ai/settings/privacy auf jedem Konto, schalte "
        "„Free model training“ ein und versuche es erneut."
    )


# --------------------------------------------------------------------------
# Schlüssel
# --------------------------------------------------------------------------

KEY_NAME = re.compile(r"^OPENROUTER_(?:API_)?KEY(?:_(\d+))?$")


def env_files():
    """Die .env neben diesem Server, sonst die im Ordner darüber."""
    files = [ROOT / ".env"]
    parent = ROOT.parent / ".env"
    if parent.exists():
        files.append(parent)
    return files


def load_env():
    values = {}
    for path in env_files():
        if not path.exists():
            continue
        try:
            lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
        except OSError:
            continue
        for raw in lines:
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            name, _, value = line.partition("=")
            name = name.strip()
            if name.startswith("export "):
                name = name[7:].strip()
            values.setdefault(name, value.strip().strip("'\""))
    return values


def key_entries():
    """Jeder verschiedene OpenRouter-Schlüssel, wie er auch heißt, in Slot-Reihenfolge."""
    merged = dict(load_env())
    for name, value in os.environ.items():
        merged.setdefault(name, value)

    found = []
    for name, value in merged.items():
        match = KEY_NAME.match(name.strip())
        if not match:
            continue
        value = (value or "").strip()
        if not value:
            continue
        slot = int(match.group(1) or 1)
        found.append((slot, name, value))

    found.sort(key=lambda row: (row[0], row[1]))
    entries, seen = [], set()
    for slot, name, value in found:
        if value in seen:
            continue          # derselbe Schlüssel unter zwei Namen ist ein Konto
        seen.add(value)
        entries.append({"id": str(len(entries) + 1), "name": name, "value": value})
    return entries


def key_shape(value):
    if not value:
        return "missing"
    if not re.match(r"^sk-or-[A-Za-z0-9_\-]{8,}$", value):
        return "wrong-shape"
    return "ok"


def public_keys():
    return [{"id": entry["id"], "state": key_shape(entry["value"])}
            for entry in key_entries()]


def no_key_error():
    states = [entry["state"] for entry in public_keys()]
    if not states or all(state == "missing" for state in states):
        return MagazineError(
            "Kein Schlüssel gefunden. Lege OPENROUTER_KEY_1=..., OPENROUTER_KEY_2=... in .env "
            "neben server.py an und starte den Server neu.", 503, "no-key")
    return MagazineError(
        "Der Schlüssel in .env hat das falsche Format. OpenRouter-Schlüssel beginnen mit "
        "sk-or-v1- und sind etwa 73 Zeichen lang.", 503, "key-shape")


QUOTA = {}            # Schlüssel -> UTC-Tag, dessen Tageslimit verbraucht ist
COOLDOWN = {}         # Schlüssel -> Zeitpunkt, bis zu dem er gedrosselt ist
ROTATION = {"next": 0}
STATE_LOCK = threading.Lock()


def utc_day():
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def park_key(value):
    """Für den Rest des UTC-Tages verbraucht: überspringen, nie erneut versuchen."""
    with STATE_LOCK:
        QUOTA[value] = utc_day()


def parked(value):
    with STATE_LOCK:
        return QUOTA.get(value) == utc_day()


def cool_key(value, seconds=45):
    with STATE_LOCK:
        COOLDOWN[value] = time.time() + seconds


def ready_keys():
    keys = [entry for entry in key_entries() if key_shape(entry["value"]) == "ok"]
    now = time.time()
    live = [entry for entry in keys
            if not parked(entry["value"]) and COOLDOWN.get(entry["value"], 0) <= now]
    if not live and keys:
        if all(parked(entry["value"]) for entry in keys):
            raise MagazineError(daily_limit_message(), 429, "daily-limit")
        if all(COOLDOWN.get(entry["value"], 0) > now for entry in keys):
            raise MagazineError(
                "Alle Schlüssel sind für ein paar Sekunden gedrosselt. Gleich noch einmal "
                "versuchen.", 429, "rate-limit")
    return live


def rotated(entries):
    """Jede Anfrage startet bei einem anderen Schlüssel, damit die Konten teilen."""
    if not entries:
        return entries
    with STATE_LOCK:
        start = ROTATION["next"] % len(entries)
        ROTATION["next"] = (ROTATION["next"] + 1) % max(1, len(entries))
    return entries[start:] + entries[:start]


# --------------------------------------------------------------------------
# Kleine Helfer
# --------------------------------------------------------------------------

def clean_text(value):
    text = str(value or "")
    text = re.sub(r"<[^>]+>", " ", text)
    text = (text.replace("&amp;", "&").replace("&quot;", '"').replace("&#39;", "'")
                .replace("&apos;", "'").replace("&nbsp;", " ").replace("&lt;", "<")
                .replace("&gt;", ">").replace("&rsquo;", "’").replace("&lsquo;", "‘")
                .replace("&ldquo;", "“").replace("&rdquo;", "”")
                .replace("&mdash;", "—").replace("&ndash;", "–")
                .replace("&auml;", "ä").replace("&ouml;", "ö").replace("&uuml;", "ü")
                .replace("&Auml;", "Ä").replace("&Ouml;", "Ö").replace("&Uuml;", "Ü")
                .replace("&szlig;", "ß"))
    text = text.replace("\u2019", "’").replace("\xa0", " ")
    return re.sub(r"\s+", " ", text).strip()


def words(text):
    return len([word for word in str(text or "").split() if word.strip()])


def http_get(url, timeout=15, accept="*/*"):
    request = urllib.request.Request(url, headers={
        "User-Agent": UA,
        "Accept": accept,
        "Accept-Language": "de-DE,de;q=0.9,en;q=0.5",
    })
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read()


def decode(raw):
    for encoding in ("utf-8", "latin-1"):
        try:
            return raw.decode(encoding)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", "replace")


# --------------------------------------------------------------------------
# Stufe 1 — Drähte
# --------------------------------------------------------------------------

STRONG = (
    "spiegel", "zeit", "faz", "süddeutsche", "sueddeutsche", "tagesschau",
    "deutschlandfunk", "deutschlandradio", "handelsblatt", "heise", "golem",
    "netzpolitik", "deutsche welle", "dw", "orf", "der standard", "nzz",
    "taz", "welt", "wirtschaftswoche", "manager magazin", "spektrum",
    "gehirn", "brand eins", "t3n", "golem.de", "bleepingcomputer", "krebs",
    "reuters", "dpa", "afp", "bloomberg", "financial times", "economist",
    "guardian", "bbc", "nature", "science", "aeon", "psyche", "daily stoic",
)

JUNK = re.compile(
    r"obituar|traueranzeig|nachruf|horoskop|gewinnspiel|gutschein|"
    r"celebrat\w* .{0,40}book",
    re.I,
)


def looks_like_outlet(text):
    value = text.strip()
    if not value or len(value.split()) > 5:
        return False
    low = value.lower()
    if any(name in low for name in STRONG):
        return True
    return bool(re.search(r"\.(com|org|net|de|at|ch)$", low))


# --------------------------------------------------------------------------
# Leitbilder — das echte Titelbild der Hauptquelle, nie ein generiertes Bild
# --------------------------------------------------------------------------

IMAGE_BAD_RE = re.compile(
    r"logo|icon|favicon|avatar|sprite|placeholder|spacer|pixel|tracking|"
    r"advert|banner|promo|social|share|facebook|twitter|instagram|"
    r"youtube|play\.png|blank\.gif|1x1|noscript", re.I)

def _clean_img_url(url, base=""):
    """Eine brauchbare, absolute Bildadresse — oder leer. Logo, Tracker und
    Seitenadressen fallen raus; das Titelbild einer Geschichte bleibt."""
    value = html.unescape(str(url or "")).strip().strip("\"' ")
    if not value or value.startswith(("data:", "javascript:", "blob:")):
        return ""
    if base:
        value = urllib.parse.urljoin(base, value)
    parts = urllib.parse.urlparse(value)
    if parts.scheme not in ("http", "https") or not parts.netloc:
        return ""
    path = parts.path or ""
    low = (path + " " + (parts.query or "")).lower()
    if IMAGE_BAD_RE.search(low):
        return ""
    if re.search(r"\.(?:html?|php|aspx?|jsp|asp)$", path.lower()):
        return ""
    query = urllib.parse.parse_qs(parts.query or "")
    for key in ("w", "width", "wid"):
        try:
            if query.get(key) and int(query[key][0]) < 300:
                return ""
        except ValueError:
            pass
    if not re.search(r"\.(?:jpe?g|png|webp|gif|avif)(?:$|[?#])", (path or "").lower()):
        # Manche Häuser liefern Bilder ohne Endung aus. Eine Adresse, die nach
        # einer Seite aussieht, ist trotzdem kein Bild.
        if re.search(r"/(?:article|story|news|beitrag|artikel)(?:/|$)", path.lower()):
            return ""
    return value

IMAGE_STOP = set("""
    aber alle allem allen aller alles also andere anderen auch auf aus bei beim bin bis
    dann das dass dem den denn der des die dies diese diesem diesen dieser dieses doch
    dort durch ein eine einem einen einer eines einmal er es etwas euch für gegen gibt
    hat haben heute hier ich ihm ihn ihnen ihr ihre ihrem ihren ihrer im in ist jede
    jeden jeder jedes kann kein keine können man mehr mein mich mir mit muss nach nicht
    nichts noch nun nur oder ohne sagt sich sie sind so soll soll nur über um und uns
    unser unter viel vom von vor war waren was weil weiter wenn wer werden wie wieder
    wir wird wo wohl zu zum zur zwei zwischen the and for that this with from have has
    their they them there these those which were was are not but you your our its his
    her about into over after before more most some such than then also just like
""".split())


def _image_keywords(text, cap=400):
    """Wörter, Namen und Zahlen, an denen sich Text und Quelle wiedererkennen.

    Das Stück ist deutsch, die Quellen sind meist englisch: Wörter treffen sich
    selten, Namen und Zahlen aber immer (Hatschepsut, 28, 195). Darum zählen
    beide gleich."""
    low = str(text or "").lower()
    words_ = set(re.findall(r"[a-zäöüß]{4,}", low))
    words_ |= set(re.findall(r"\d{1,4}", low))
    words_ -= IMAGE_STOP
    return set(list(words_)[:cap])


def used_images_today(exclude_topic):
    """Die Bilder der anderen Ressorts von heute: kein Ressort zeigt das Foto
    eines anderen, solange es ein eigenes hat."""
    used = set()
    if exclude_topic:
        try:
            paths = list(CACHE_DIR.glob("%s_*.json" % utc_day()))
        except Exception:  # noqa: BLE001
            return used
        for path in paths:
            if path.stem.split("_", 1)[-1] == exclude_topic:
                continue
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
            except Exception:  # noqa: BLE001
                continue
            url = ((data or {}).get("image") or {}).get("url")
            if url:
                used.add(url)
    return used


def pick_piece_image(piece, sources, used=None):
    """Das Foto der Quelle, von der der Text wirklich spricht.

    Jede Quelle bekommt einen Punkt für jedes Wort, jeden Namen und jede Zahl,
    die sie mit dem geschriebenen Stück teilt. Ein eigenes Seitenfoto schlägt
    ein reines Feed-Bild. So zeigt der Text über Führung nicht das Foto des
    Artikels, der zufällig die meisten Wörter hatte.
    """
    used = used or set()
    want = _image_keywords(" ".join([piece.get("headline", ""), piece.get("dek", "")] +
                                   list((piece.get("body") or [])[:2])))
    best, best_score = None, 0
    for page in sources or []:
        image = page.get("image") or {}
        url = image.get("url")
        if not url or url in used:
            continue
        have = _image_keywords("%s %s" % (page.get("title", ""),
                                          (page.get("text") or "")[:4000]))
        score = len(want & have) + (2 if _page_image_ok(page) else 0)
        if score > best_score:
            best, best_score = image, score
    if best:
        return best
    return next((page.get("image") for page in sources or []
                 if page.get("image") and page["image"].get("url") not in used), None)


def _image_dict(url, source="", alt=""):
    if not url:
        return None
    return {"url": url, "source": clean_text(source),
            "alt": clean_text(alt)[:220]}

def _page_image_ok(page):
    """True, wenn das Bild von der Artikelseite selbst kommt (og:image oder
    ein Bild im Text) — diese Quelle steht vor einem reinen Feed-Bild."""
    img = page.get("image") or {}
    return bool(img.get("from_page"))

def _rss_image(node, base=""):
    """Das Titelbild eines Feed-Eintrags: media:content/-thumbnail, enclosure
    oder das erste große <img> im Vorspann-HTML."""
    candidates = []
    for element in node.iter():
        tag = element.tag.rsplit("}", 1)[-1].lower()
        if tag in ("content", "thumbnail") and element.get("url"):
            medium = (element.get("medium") or "").lower()
            if medium in ("", "image"):
                candidates.append(element.get("url"))
        elif tag == "enclosure" and element.get("url"):
            if (element.get("type") or "").startswith("image"):
                candidates.append(element.get("url"))
        elif tag == "image" and element.get("href"):
            candidates.append(element.get("href"))
    for field in ("{*}encoded", "description"):
        blob = node.findtext(field) or ""
        for match in re.finditer(r"<img[^>]+src=[\"']([^\"']+)[\"']", blob, re.I):
            candidates.append(match.group(1))
    for candidate in candidates:
        cleaned = _clean_img_url(candidate, base)
        if cleaned:
            return cleaned
    return ""

def _image_caption(page_html, image_url, base_url=""):
    """Der Text, den die Quelle selbst zum Bild schreibt: og:image:alt zuerst,
    dann die Bildunterschrift der <figure>, in der das Bild steht. Das ist die
    ehrliche Beschreibung des Fotos — nie die Überschrift des Artikels."""
    text = page_html or ""
    for name in ("og:image:alt", "twitter:image:alt"):
        for pattern in (
            r"<meta[^>]+(?:property|name)=[\"']" + name + r"[\"'][^>]*content=[\"']([^\"']+)[\"']",
            r"<meta[^>]+content=[\"']([^\"']+)[\"'][^>]*(?:property|name)=[\"']" + name + r"[\"']",
        ):
            match = re.search(pattern, text, re.I)
            if match:
                caption = clean_text(html.unescape(match.group(1)))
                if caption:
                    return caption[:220]

    stem = urllib.parse.urlparse(image_url or "").path.rsplit("/", 1)[-1]
    stem = re.sub(r"\.[a-z0-9]+$", "", stem, flags=re.I)
    if stem and len(stem) > 6:
        for figure in re.finditer(r"<figure[\s\S]*?</figure>", text, re.I):
            block = figure.group(0)
            if stem.lower() not in block.lower():
                continue
            caption = re.search(r"<figcaption[^>]*>([\s\S]*?)</figcaption>", block, re.I)
            if caption:
                words_only = clean_text(re.sub(r"<[^>]+>", " ", caption.group(1)))
                if words_only:
                    return words_only[:220]
    return ""


def _page_image(page_html, base_url):
    """Das Leitbild einer Artikelseite: og:image zuerst, dann das erste große
    Bild in der Geschichte. Gibt (Adresse, Bildunterschrift aus alt) zurück."""
    text = page_html or ""
    patterns = (
        r"<meta[^>]+(?:property|name)=[\"'](?:og:image(?::secure_url)?|twitter:image)[\"'][^>]*content=[\"']([^\"']+)[\"']",
        r"<meta[^>]+content=[\"']([^\"']+)[\"'][^>]*(?:property|name)=[\"'](?:og:image(?::secure_url)?|twitter:image)[\"']",
        r"<link[^>]+rel=[\"']image_src[\"'][^>]*href=[\"']([^\"']+)[\"']",
        r"<link[^>]+href=[\"']([^\"']+)[\"'][^>]*rel=[\"']image_src[\"']",
    )
    for pattern in patterns:
        match = re.search(pattern, text, re.I)
        if match:
            cleaned = _clean_img_url(match.group(1), base_url)
            if cleaned:
                return cleaned, _image_caption(text, cleaned, base_url)
    # Dann das erste ordentliche Bild im Textkörper, figure zuerst.
    for scope in (r"<figure[\s\S]*?</figure>", r"<article[\s\S]*?</article>", r"<main[\s\S]*?</main>"):
        block_match = re.search(scope, text, re.I)
        scope_text = block_match.group(0) if block_match else ""
        for match in re.finditer(r"<img[^>]+>", scope_text, re.I):
            tag = match.group(0)
            src_match = re.search(r"(?:src|data-src)=[\"']([^\"']+)[\"']", tag, re.I)
            if not src_match:
                continue
            cleaned = _clean_img_url(src_match.group(1), base_url)
            if not cleaned:
                continue
            size = re.search(r"(?:width|height)=[\"']?(\d+)", tag, re.I)
            if size and int(size.group(1)) < 300:
                continue
            alt_match = re.search(r"alt=[\"']([^\"']*)[\"']", tag, re.I)
            alt_text = html.unescape(alt_match.group(1)) if alt_match else ""
            return cleaned, alt_text or _image_caption(text, cleaned, base_url)
    return "", ""


def parse_rss(raw, limit):
    items = []
    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        return items

    atom = "{http://www.w3.org/2005/Atom}"
    for node in list(root.iter("item")) + list(root.iter(atom + "entry")):
        title = clean_text(node.findtext("title") or node.findtext(atom + "title"))
        if not title:
            continue
        raw_source = (node.findtext("{*}source") or node.findtext("source")
                      or node.findtext(atom + "author") or "")
        source = clean_text(raw_source)
        if " - " in title:
            head, _, tail = title.rpartition(" - ")
            if source and tail.strip().lower() == source.lower():
                title = head.strip()
            elif not source and looks_like_outlet(tail):
                title, source = head.strip(), tail.strip()

        link = (node.findtext("link") or "").strip()
        if not link:
            for candidate in node.findall(atom + "link"):
                if candidate.get("rel") in (None, "alternate") and candidate.get("href"):
                    link = candidate.get("href").strip()
                    break

        summary = clean_text(
            node.findtext("description")
            or node.findtext("{http://purl.org/rss/1.0/modules/content/}encoded")
            or node.findtext(atom + "summary")
            or node.findtext("{*}description")
            or "")

        stamp = None
        for tag in ("pubDate", "published", "updated", atom + "updated", atom + "published"):
            value = node.findtext(tag)
            if not value:
                continue
            try:
                stamp = parsedate_to_datetime(value.strip())
            except (TypeError, ValueError):
                try:
                    stamp = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
                except ValueError:
                    stamp = None
            if stamp is not None:
                if stamp.tzinfo is None:
                    stamp = stamp.replace(tzinfo=timezone.utc)
                break

        published, published_at = "", ""
        if stamp:
            hours = max(0, int((datetime.now(timezone.utc) - stamp).total_seconds() // 3600))
            if hours < 1:
                published = "gerade eben"
            elif hours < 24:
                published = "vor %d Stunde%s" % (hours, "" if hours == 1 else "n")
            elif hours < 24 * 14:
                published = "vor %d Tag%s" % (hours // 24, "" if hours // 24 == 1 else "en")
            else:
                published = stamp.strftime("%d.%m.%Y")
            published_at = stamp.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

        items.append({
            "title": title,
            "source": source or "Agentur",
            "url": link,
            "summary": summary,
            "published": published,
            "published_at": published_at,
            "stamp": stamp.timestamp() if stamp else 0,
            "image": _rss_image(node, link),
        })
        if len(items) >= limit:
            break
    return items


def google_news(query, limit=8, window="3d"):
    params = urllib.parse.urlencode({
        "q": query + " when:" + window, "hl": "de", "gl": "DE", "ceid": "DE:de",
    })
    return parse_rss(http_get("https://news.google.com/rss/search?" + params,
                              accept="application/rss+xml"), limit)


def bing_news(query, limit=8):
    params = urllib.parse.urlencode({"q": query, "format": "RSS", "mkt": "de-DE"})
    return parse_rss(http_get("https://www.bing.com/news/search?" + params,
                              accept="application/rss+xml"), limit)


def fetch_job(kind, value, window="3d"):
    if kind == "feed":
        url, label = value
        items = parse_rss(http_get(url, timeout=15, accept="application/rss+xml, */*"), 10)
        for item in items:
            if item["source"] in ("", "Agentur"):
                item["source"] = label
        return items
    # Bing first: its links go straight to the publisher, while Google News links
    # are JavaScript shells that cannot be read. Google still adds German angles.
    collected = []
    for source in (bing_news, google_news):
        try:
            collected.extend(source(value, 8) if source is bing_news
                             else source(value, 8, window))
        except Exception:  # noqa: BLE001
            continue
    return collected


def collect(topic_key):
    """Stufe 1: die Themen des Tages aus Feeds und Suchen."""
    topic = TOPICS[topic_key]
    jobs = [("feed", feed) for feed in topic.get("feeds", [])]
    jobs += [("query", query) for query in topic.get("queries", [])]
    must = re.compile(topic["must"], re.I) if topic.get("must") else None
    skip = re.compile(topic["skip"], re.I) if topic.get("skip") else None

    found, seen = [], set()
    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = {pool.submit(fetch_job, kind, value): kind for kind, value in jobs}
        iterator = as_completed(futures, timeout=45)
        try:
            for future in iterator:
                kind = futures[future]
                try:
                    items = future.result()
                except Exception:  # noqa: BLE001
                    continue
                for item in items:
                    if JUNK.search(item["title"]):
                        continue
                    if skip and skip.search(item["title"]):
                        continue
                    if kind == "query" and must and not must.search(item["title"]):
                        continue
                    mark = re.sub(r"[^a-zäöüß0-9]+", " ", item["title"].lower()).strip()
                    if not mark or mark in seen:
                        continue
                    seen.add(mark)
                    # A general feed (Feuilleton, tagesschau) carries the whole
                    # day; the desk's own words pick the stories that belong.
                    item["match"] = bool(must and must.search(
                        item["title"] + " " + item.get("summary", "")[:240]))
                    found.append(item)
        except TimeoutError:
            pass

    matched = [item for item in found if item["match"]]
    if must and len(matched) >= 3:
        found = matched        # enough on-topic stories: keep the desk clean

    max_age = topic.get("max_age_hours") or 0
    if max_age:
        cutoff = time.time() - max_age * 3600
        found = [item for item in found
                 if not item["stamp"] or item["stamp"] >= cutoff]

    focus = re.compile(topic["focus"], re.I) if topic.get("focus") else None

    def rank(item):
        source = item["source"].lower()
        return (1 if focus and focus.search(
                    item["title"] + " " + item.get("summary", "")[:240]) else 0,
                1 if item.get("match") else 0,
                1 if any(name in source for name in STRONG) else 0,
                item["stamp"])

    found.sort(key=rank, reverse=True)
    return found[: topic["limit"]]


# --------------------------------------------------------------------------
# Stufe 2 — ganze Artikeltexte
# --------------------------------------------------------------------------

JUNK_TAGS = ("script", "style", "noscript", "nav", "header", "footer", "aside",
             "form", "iframe", "svg", "button", "select", "input")
JUNK_ATTR = re.compile(
    r"cookie|consent|gdpr|banner|advert|\bads?\b|sidebar|promo|subscribe|"
    r"newsletter|related|share|social|comment|menu|navbar|nav-|paywall|signup|"
    r"sign-up|popup|modal|breadcrumb|masthead|toolbar|widget|footer|recommend|"
    r"most-read|trending|abo|werbung|empfehl",
    re.I)
BOILERPLATE = re.compile(
    r"^(anmelden|abonnieren|jetzt abonnieren|werbung|weiterlesen|folgen sie|"
    r"teilen|hier klicken|alle rechte vorbehalten|foto[: ]|bild[: ]|getty|"
    r"dpa|epd|afp|dieser artikel (wurde|ist)|©|lesen sie auch|"
    r"mehr zum thema|das könnte sie)",
    re.I)


def paragraph_filter(text):
    if len(text.split()) < 8:
        return False
    if BOILERPLATE.search(text):
        return False
    # Bedienoberfläche kommt als kurze Fragmente voller Trennzeichen. Echter Text
    # darf ein paar Schrägstriche haben, deshalb gilt die Prüfung nur für Fragmente.
    if len(text.split()) < 60 and (text.count("|") > 2 or text.count("/") > 4):
        return False
    if len(re.findall(r"[.!?]", text)) == 0 and len(text.split()) < 30:
        return False
    return True


def split_paragraphs(text):
    """trafilatura trennt Absätze mit einem Zeilenumbruch, Feeds mit zwei."""
    chunks = [clean_text(piece) for piece in re.split(r"\n+", str(text or ""))]
    merged, current = [], ""
    for chunk in chunks:
        if not chunk:
            continue
        if words(chunk) < 12 and current:
            current = (current + " " + chunk).strip()   # ein Umbruch im Absatz
            continue
        if current:
            merged.append(current)
        current = chunk
    if current:
        merged.append(current)
    return merged


def soup_extract(html):
    if BeautifulSoup is None:
        return ""
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(JUNK_TAGS):
        tag.decompose()
    for node in soup.find_all(["div", "section", "span", "ul", "table", "figure"]):
        if getattr(node, "decomposed", False):
            continue
        classes = node.get("class") or []
        marker = " ".join(classes) + " " + (node.get("id") or "")
        if marker.strip() and JUNK_ATTR.search(marker):
            node.decompose()

    paragraphs = []
    for node in soup.find_all(["p", "h2", "blockquote"]):
        if getattr(node, "decomposed", False) or node.find_parent(["nav", "footer", "aside"]):
            continue
        text = clean_text(node.get_text(" "))
        if paragraph_filter(text):
            paragraphs.append(text)
    return "\n\n".join(paragraphs)


def trim_prose(text, limit=SOURCE_WORDS):
    """Ganze Absätze bis `limit` Wörter behalten, damit der Schnitt nie mitten im Gedanken liegt."""
    kept, count = [], 0
    for paragraph in split_paragraphs(text):
        if not paragraph_filter(paragraph):
            continue
        size = words(paragraph)
        if count + size > limit + 60:
            break
        kept.append(paragraph)
        count += size
        if count >= limit:
            break
    return "\n\n".join(kept), count


def read_article(item):
    """Eine Geschichte holen und ihren sauberen Fließtext zurückgeben, oder None."""
    url = item.get("url") or ""
    if not url.lower().startswith("http"):
        return None
    try:
        raw = http_get(url, timeout=20, accept="text/html,application/xhtml+xml")
    except Exception:  # noqa: BLE001
        return None
    html = decode(raw)
    if len(html) < 800:
        return None

    body = ""
    if trafilatura is not None:
        for recall in (False, True):
            try:
                attempt = trafilatura.extract(
                    html, url=url, include_comments=False, include_tables=False,
                    include_images=False, favor_recall=recall,
                    favor_precision=not recall, deduplicate=True) or ""
            except Exception:  # noqa: BLE001
                attempt = ""
            if words(attempt) > words(body):
                body = attempt

    if words(body) < 140:
        fallback = soup_extract(html)
        if words(fallback) > words(body):
            body = fallback

    body, count = trim_prose(body, SOURCE_WORDS)
    if count < 120:
        return None
    page_image, page_alt = _page_image(html, url)
    lead_image = _image_dict(
        page_image or item.get("image") or "", item.get("source", ""),
        page_alt)
    if lead_image:
        lead_image["from_page"] = bool(page_image)
    return {
        "title": item["title"],
        "source": item["source"],
        "url": url,
        "published": item.get("published", ""),
        "published_at": item.get("published_at", ""),
        "text": body,
        "words": count,
        "image": lead_image,
        "image_alt": page_alt,
    }


def gather_sources(items):
    """Stufe 2: die besten Geschichten ganz lesen, parallel."""
    picked, total = [], 0
    # Google-News-Links sind JavaScript-Hüllen, nie der Artikel selbst.
    readable = [item for item in items
                if "news.google.com" not in (item.get("url") or "")]
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = {pool.submit(read_article, item): item
                   for item in readable[: SOURCE_COUNT * 3]}
        try:
            for future in as_completed(futures, timeout=80):
                try:
                    page = future.result()
                except Exception:  # noqa: BLE001
                    continue
                if not page:
                    continue
                if page["words"] < SOURCE_FLOOR // 2:
                    continue
                if total + page["words"] > DOSSIER_WORDS:
                    page["text"], page["words"] = trim_prose(
                        page["text"], max(120, DOSSIER_WORDS - total))
                    if page["words"] < 120:
                        continue
                picked.append(page)
                total += page["words"]
                if len(picked) >= SOURCE_COUNT or total >= DOSSIER_WORDS:
                    break
        except TimeoutError:
            pass
    picked.sort(key=lambda page: page["words"], reverse=True)
    return picked


# --------------------------------------------------------------------------
# Stufe 3 — aktuelle Kurse
# --------------------------------------------------------------------------

MARKETS = [
    ("S&P 500", "^GSPC", "USA"),
    ("Nasdaq Composite", "^IXIC", "USA"),
    ("Dow Jones", "^DJI", "USA"),
    ("FTSE 100", "^FTSE", "Großbritannien"),
    ("DAX", "^GDAXI", "Deutschland"),
    ("CAC 40", "^FCHI", "Frankreich"),
    ("Euro Stoxx 50", "^STOXX50E", "Europa"),
    ("Nikkei 225", "^N225", "Japan"),
    ("Hang Seng", "^HSI", "Hongkong"),
    ("Shanghai Composite", "000001.SS", "China"),
    ("BSE Sensex", "^BSESN", "Indien"),
    ("Dollar-Index (DXY)", "DX-Y.NYB", "Währungen"),
    ("EUR/USD", "EURUSD=X", "Währungen"),
    ("USD/JPY", "USDJPY=X", "Währungen"),
    ("US-Rendite 10 Jahre", "^TNX", "Zinsen"),
    ("Brent-Öl", "BZ=F", "Rohstoffe"),
    ("Gold", "GC=F", "Rohstoffe"),
]


def quote(symbol):
    url = ("https://query1.finance.yahoo.com/v8/finance/chart/%s?range=5d&interval=1d"
           % urllib.parse.quote(symbol))
    raw = http_get(url, timeout=12, accept="application/json")
    data = json.loads(decode(raw))
    result = (data.get("chart") or {}).get("result") or []
    if not result:
        return None
    block = result[0]
    meta = block.get("meta") or {}
    closes = [value for value in
              (((block.get("indicators") or {}).get("quote") or [{}])[0].get("close") or [])
              if value]
    last = meta.get("regularMarketPrice")
    if last is None and closes:
        last = closes[-1]
    previous = meta.get("chartPreviousClose")
    if previous is None and len(closes) >= 2:
        previous = closes[-2]
    if last is None or previous in (None, 0):
        return None
    open_five = closes[0] if closes else previous
    return {
        "last": float(last),
        "day_pct": (float(last) - float(previous)) / float(previous) * 100,
        "week_pct": ((float(last) - float(open_five)) / float(open_five) * 100
                     if open_five else 0.0),
    }


def market_snapshot():
    """Stufe 3: die Zahlen hinter dem Ressort Finanzen."""
    lines, missing = [], []
    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = {pool.submit(quote, symbol): (name, region, symbol)
                   for name, symbol, region in MARKETS}
        results = {}
        try:
            for future in as_completed(futures, timeout=45):
                name, region, symbol = futures[future]
                try:
                    results[symbol] = future.result()
                except Exception:  # noqa: BLE001
                    results[symbol] = None
        except TimeoutError:
            pass

    for name, symbol, region in MARKETS:
        data = results.get(symbol)
        if not data:
            missing.append(name)
            continue
        if symbol == "^TNX":
            level = "%.2f %%" % data["last"]
        elif data["last"] >= 100:
            level = "{:,.2f}".format(data["last"]).replace(",", ".")
        else:
            level = ("%.4f" % data["last"]).replace(".", ",")
        lines.append("%s (%s): %s, %s %.2f %% heute, %s %.2f %% in fünf Sitzungen" % (
            name, region, level,
            "plus" if data["day_pct"] >= 0 else "minus", abs(data["day_pct"]),
            "plus" if data["week_pct"] >= 0 else "minus", abs(data["week_pct"])))

    if not lines:
        return ""
    stamp = datetime.now(timezone.utc).strftime("%d.%m.%Y, %H:%M UTC")
    block = ("Yahoo-Finance-Schlusskurse, %s:\n%s" % (stamp, "\n".join(lines)))
    if missing:
        block += ("\n(Kein Kurs für: %s. Rate diese Werte nicht.)" % ", ".join(missing))
    return block


# --------------------------------------------------------------------------
# Kontext
# --------------------------------------------------------------------------

def build_context(topic_key):
    items = collect(topic_key)
    if not items:
        raise MagazineError(
            "Keine Quelle dieses Ressorts hat gerade geantwortet. In einer Minute noch "
            "einmal versuchen.", 504, "no-headlines")

    sources = gather_sources(items)
    # Die vollständigste Geschichte steht vorn: sie gibt dem Modell das meiste
    # Material und stellt das Titelbild — so zeigt das Bild den Text, den der
    # Leser zuerst sieht, und nicht den dünnsten Fund des Tages.
    sources.sort(key=lambda page: page["words"], reverse=True)
    total = sum(page["words"] for page in sources)
    if len(sources) < 2 or total < 700:
        # Letzter Ausweg: die Feed-Zusammenfassungen, damit ein langsames Netz
        # kein totes Magazin bedeutet.
        summaries = [item for item in items if words(item.get("summary")) >= 25][:8]
        if not summaries:
            raise MagazineError(
                "Die Quelltexte konnten nicht geladen werden: die Seiten kamen nicht. "
                "Prüfe die Verbindung und versuche es erneut.", 504, "no-sources")
        sources = [{
            "title": item["title"], "source": item["source"], "url": item["url"],
            "published": item["published"], "text": item["summary"],
            "words": words(item["summary"]), "summary_only": True,
            "image": _image_dict(item.get("image") or "", item["source"], ""),
            "image_alt": "",
        } for item in summaries]
        total = sum(page["words"] for page in sources)

    return {
        "topic": topic_key,
        "sources": sources,
        "words": total,
        "markets": market_snapshot() if topic_key == "finanzen" else "",
        "headlines": items[:8],
    }


def dossier(context):
    blocks = []
    for index, page in enumerate(context["sources"], 1):
        when = page.get("published_at") or ""
        stamp = ("Erschienen: %s (%s)" % (when[:10], page.get("published", ""))
                 if when else "Erschienen: Datum fehlt")
        blocks.append("[%d] %s — %s\n%s\n%s\n%s" % (
            index, page["source"], page["title"], stamp, page.get("url", ""), page["text"]))
    return "\n\n".join(blocks)


GERMAN_DAYS = ("Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag",
               "Samstag", "Sonntag")
GERMAN_MONTHS = ("Januar", "Februar", "März", "April", "Mai", "Juni", "Juli",
                 "August", "September", "Oktober", "November", "Dezember")


def build_messages(context):
    topic = TOPICS[context["topic"]]
    now = datetime.now()
    stamp = "%s, %d. %s %d" % (GERMAN_DAYS[now.weekday()], now.day,
                               GERMAN_MONTHS[now.month - 1], now.year)

    market = ""
    if context["markets"]:
        market = "\nAktuelle Kursdaten\n%s\n" % context["markets"]

    headlines = "\n".join(
        "- [%s, %s] %s" % (item["source"], (item.get("published_at") or "")[:10], item["title"])
        for item in context["headlines"])

    if topic.get("live"):
        freshness = (
            "Aktualität: Dieses Ressort ist aktuell. Heute ist %s. Berichte nur, was das Material "
            "auf die letzten zwei Tage datiert; Älteres ist höchstens ein Nebensatz Kontext, nie "
            "Nachricht. Nenne das Datum jedes Ereignisses, und wenn das Material dünn ist, schreibe "
            "weniger statt zurückzugreifen." % stamp)
    else:
        freshness = (
            "Aktualität: Dieses Ressort darf Forschung nutzen, die Jahre alt ist, und oft ist das "
            "besser. Nenne das Jahr, wenn du sie benutzt; trenne, was damals galt, von dem, was du "
            "heute behauptest, und stelle einen alten Befund nie als Neuigkeit von heute dar.")

    # Ein Satz über eine Studie ist schnell erfunden. Das Material entscheidet,
    # ob das Modell überhaupt von einer Studie sprechen darf.
    if re.search(r"studie|forscher|forsc|untersuchung|erhebung|study|research",
                 dossier(context).lower()):
        study_note = "Studien im Material: ja. Nenne eine Studie nur, wenn sie dort steht."
    else:
        study_note = ("Studien im Material: nein. Schreibe keinen Satz über eine Studie, "
                      "Forscher oder eine Untersuchung. Zeige die Beobachtung ohne sie.")

    prompt = """Heute ist %s.

Ressort: %s

Was zu schreiben ist
%s
%s
%sWas die Drähte heute brachten
%s

Quellmaterial: %d Artikel, %d Wörter Fließtext, aus den Publikationen selbst.
Das ist die einzige Grundlage. Arbeite mit diesen Fakten und Zahlen, nicht aus dem Gedächtnis.

%s

%s

Länge: 190 bis 200 Wörter in vier oder fünf kurzen Absätzen. Zähle beim Schreiben mit.
Der Text wird abgelehnt, wenn er unter 180 oder über 200 Wörtern liegt. Danach prüft eine
Redaktionsstufe Überschrift, Vorspann, Floskeln, den Zitat-Satz und jede Zahl gegen das Material.
Sprache: Deutsch, A2 bis einfaches B1. Kurze Sätze, ruhiger Ton wie in einer guten
Zeitschrift: keine Ausrufezeichen, keine Anrede, keine Werbesprache. Der Gedanke bleibt
erwachsen, einfach wird nur die Sprache.

Antworte nur mit JSON in dieser Form:
{
  "headline": "höchstens sieben einfache Wörter, eine Aussage, keine Frage, kein Wortspiel",
  "dek": "ein kurzer, einfacher Satz",
  "pull": "ein Satz wörtlich aus dem Text, der allein stehen kann",
  "body": ["Absatz eins", "Absatz zwei"]
}""" % (
        stamp,
        topic["name"],
        topic["brief"],
        freshness,
        market,
        headlines,
        len(context["sources"]),
        context["words"],
        dossier(context),
        study_note,
    )

    return [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": prompt},
    ]


# --------------------------------------------------------------------------
# OpenRouter
# --------------------------------------------------------------------------

def strip_reasoning(text):
    text = str(text or "")
    text = re.sub(r"<\s*(think|thinking|reasoning)\s*>.*?<\s*/\s*\1\s*>", " ",
                  text, flags=re.S | re.I)
    text = re.sub(r"^\s*(thinking|reasoning)\s*:.*?(?=\n\n)", "", text,
                  flags=re.S | re.I)
    return re.sub(r"```[a-z]*", "", text).strip()


def openrouter_chat(messages, key, model, max_tokens=MAX_TOKENS, timeout=REQUEST_TIMEOUT,
                    deadline=None, allow_reasoning=False):
    if deadline is not None:
        # Ein Aufruf darf nie das ganze Budget überziehen.
        timeout = max(30, min(timeout, int(deadline - time.time())))

    body = {
        "model": model,
        "messages": messages,
        "temperature": 0.6,
        "top_p": 0.9,
        "max_tokens": max_tokens,
    }
    if not allow_reasoning:
        # Freie Endpunkte sind Denkmodelle: sich selbst überlassen verbrauchen
        # sie das ganze Budget und liefern content: null. Ausgeschaltet bleibt
        # das Budget für den Text.
        body["reasoning"] = {"enabled": False}
    payload = json.dumps(body).encode("utf-8")
    request = urllib.request.Request(OPENROUTER + "/chat/completions", data=payload, headers={
        "Authorization": "Bearer " + key,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://127.0.0.1:8765",
        "X-Title": "Deutsch Magazin",
        "User-Agent": UA,
    })
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            data = json.loads(response.read().decode("utf-8", "replace"))
    except urllib.error.HTTPError as error:
        detail = ""
        try:
            detail = error.read().decode("utf-8", "replace")
        except Exception:  # noqa: BLE001
            pass
        low = detail.lower()
        if error.code == 400 and "reasoning" in low and not allow_reasoning:
            return openrouter_chat(messages, key, model, max_tokens, timeout,
                                   deadline, allow_reasoning=True)
        if error.code in (401, 403):
            raise MagazineError(
                "OpenRouter hat diesen Schlüssel abgelehnt. Er hat das richtige Format, ist "
                "also widerrufen, falsch abgetippt oder kein OpenRouter-Schlüssel.",
                401, "key-refused")
        if error.code == 402:
            raise MagazineError("Das Konto dieses Schlüssels hat kein Guthaben mehr.",
                                402, "no-credit")
        if error.code == 404 and ("data policy" in low or "guardrail" in low
                                  or "privacy" in low):
            raise MagazineError(privacy_message(), 403, "privacy-block")
        if error.code == 404 and "not a valid model" in low:
            raise MagazineError("OpenRouter kennt kein Modell namens %s." % model,
                                502, "model-missing")
        if error.code == 404:
            raise MagazineError("Für das Modell %s gibt es keinen verfügbaren Endpunkt."
                                % model, 502, "model-blocked")
        if error.code == 429:
            if "free-models-per-day" in low or "per-day" in low or "daily" in low:
                raise MagazineError(daily_limit_message(), 429, "daily-limit")
            raise MagazineError(
                "Kurz gedrosselt: freie Modelle erlauben etwa 20 Anfragen pro Minute.",
                429, "rate-limit")
        if error.code in (500, 502, 503, 504, 520, 529):
            raise MagazineError("OpenRouter hat gerade Probleme. Versuche es erneut.",
                                502, "upstream")
        if error.code == 400:
            raise MagazineError("OpenRouter hat die Anfrage abgelehnt: %s" % detail[:200],
                                502, "upstream")
        raise MagazineError("OpenRouter antwortete mit %s. %s" % (error.code, detail[:200]),
                            502, "upstream")
    except urllib.error.URLError as error:
        raise MagazineError("OpenRouter war nicht erreichbar: %s" % error.reason,
                            502, "network")
    except TimeoutError:
        raise MagazineError("OpenRouter hat länger als %ds gebraucht." % timeout,
                            504, "timeout")
    except json.JSONDecodeError:
        raise MagazineError("OpenRouter hat etwas geschickt, das kein JSON war.",
                            502, "upstream")

    choices = data.get("choices") or []
    if not choices:
        raise MagazineError("OpenRouter hat keinen Text zurückgegeben. Versuche es erneut.",
                            502, "upstream")
    choice = choices[0]
    content = (choice.get("message") or {}).get("content") or ""
    if isinstance(content, list):
        content = " ".join(part.get("text", "") for part in content
                           if isinstance(part, dict))
    content = strip_reasoning(content)

    # Doppelt abgesichert: ein Modell, das das Denken nicht abschalten kann,
    # verbraucht das Budget trotzdem — dann lieber ein größeres Budget als nichts.
    if not content.strip() and choice.get("finish_reason") == "length" \
            and max_tokens < RETRY_TOKENS:
        return openrouter_chat(messages, key, model, RETRY_TOKENS, REQUEST_TIMEOUT,
                               deadline, allow_reasoning=True)
    return content


# --------------------------------------------------------------------------
# Der Text
# --------------------------------------------------------------------------

def merge_stubs(paragraphs, floor=4):
    """Ein Absatz mit einer oder zwei Zeilen ist meist der Rest eines Schnitts,
    also wandert er in den Absatz davor. Wortneutral: nur die Umbrüche ändern
    sich. Bleibt unangetastet, wenn dadurch zu wenige Absätze übrig blieben."""
    merged = []
    for part in paragraphs:
        if merged and words(part) < 30:
            merged[-1] = (merged[-1] + " " + part).strip()
        else:
            merged.append(part)
    if floor and len(merged) < floor:
        return list(paragraphs)
    return merged


def ensure_paragraphs(paragraphs, want=4):
    """Vier oder fünf Absätze, auch wenn das Modell drei geschickt hat: der
    längste Absatz wird an einer Satzgrenze geteilt. Wortneutral."""
    body = [part for part in paragraphs if words(part)]
    while len(body) < want:
        index = max(range(len(body)), key=lambda i: words(body[i])) if body else -1
        if index < 0 or words(body[index]) < 34:
            break
        sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", body[index]) if s.strip()]
        if len(sentences) < 2:
            break
        middle = len(sentences) // 2
        body[index:index + 1] = [" ".join(sentences[:middle]),
                                 " ".join(sentences[middle:])]
    return body


def first_sentence(text, limit=240):
    """Der Zitat-Satz muss ein ganzer Satz sein; ein Schnitt bei 220 Zeichen
    druckte zuletzt „... behauptet die Regie“ mitten im Wort."""
    value = clean_text(text)
    for sentence in re.split(r"(?<=[.!?])\s+", value):
        sentence = sentence.strip()
        if sentence and len(sentence) <= limit:
            return sentence
    return ""


def parse_piece(text):
    blob = None
    match = re.search(r"\{.*\}", text or "", re.S)
    if match:
        candidate = match.group(0)
        for attempt in (candidate, candidate.replace("\u201c", '"').replace("\u201d", '"')):
            try:
                blob = json.loads(attempt)
                break
            except ValueError:
                blob = None

    if isinstance(blob, dict):
        headline = clean_text(blob.get("headline"))
        dek = clean_text(blob.get("dek"))
        pull = clean_text(blob.get("pull"))
        raw_body = blob.get("body")
        if isinstance(raw_body, list):
            paragraphs = [clean_text(part) for part in raw_body]
        else:
            paragraphs = [clean_text(part) for part in str(raw_body or "").split("\n\n")]
    else:
        blocks = [clean_text(block) for block in re.split(r"\n\s*\n", text or "")
                  if clean_text(block)]
        if not blocks:
            return None
        headline = re.sub(r"^[#*\s]+|[#*\s]+$", "", blocks[0])
        paragraphs = blocks[1:]

    paragraphs = [part for part in paragraphs if words(part) > 3]
    if not paragraphs:
        return None

    if len(paragraphs) == 1 and words(paragraphs[0]) > 70:
        sentences = re.split(r"(?<=[.!?])\s+", paragraphs[0])
        chunks, current = [], ""
        for sentence in sentences:
            if words(current + " " + sentence) > 50 and current:
                chunks.append(current.strip())
                current = sentence
            else:
                current = (current + " " + sentence).strip()
        if current:
            chunks.append(current)
        paragraphs = chunks

    paragraphs = merge_stubs(paragraphs, floor=4)
    paragraphs = ensure_paragraphs(paragraphs, want=4)

    return {
        "headline": headline[:120] or "Die Ausgabe von heute",
        "dek": dek[:220],
        "pull": first_sentence(pull),
        "body": paragraphs,
        "words": words(" ".join(paragraphs)),
    }


def trim_to_window(paragraphs, high=MAX_WORDS, low=MIN_WORDS):
    """Ganze Sätze am Ende abschneiden, bis der Text unter `high` liegt.

    Gibt None zurück, wenn kein sauberer Schnitt im Fenster landet, damit der
    Aufrufer um eine Neufassung bitten kann, statt einen Text falscher Länge
    auszuliefern.
    """
    body = [part for part in paragraphs if words(part)]
    total = words(" ".join(body))
    while total > high and body:
        sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", body[-1]) if s.strip()]
        if len(sentences) > 1:
            dropped = sentences[-1]
            candidate = " ".join(sentences[:-1])
            if total - words(dropped) >= low:
                body[-1] = candidate
                total -= words(dropped)
                continue
        if len(body) > 1 and total - words(body[-1]) >= low:
            total -= words(body[-1])
            body.pop()
            continue
        return None
    if total > high:
        return None
    return merge_stubs(body, floor=4), total


def revision_messages(context, piece, direction):
    topic = TOPICS[context["topic"]]
    body = "\n\n".join(piece["body"])
    if direction == "extend":
        instruction = (
            "Dieser Entwurf hat %d Wörter und ist zu kurz. Schreibe ihn auf 190–200 Wörter um: "
            "gleiche Idee, gleicher Anfang, ein konkreter Alltagsbezug mehr, und der letzte "
            "Absatz sagt mehr. Nicht auffüllen, nicht wiederholen. Deutsch, A2 bis einfaches "
            "B1, kurze Sätze, ruhiger Ton, keine Ausrufezeichen."
            % piece["words"])
    else:
        instruction = (
            "Dieser Entwurf hat %d Wörter und ist zu lang. Kürze ihn auf 190–200 Wörter: "
            "Adjektive, Füllsätze und Wiederholungen weg, jede Zahl bleibt, vier oder fünf "
            "Absätze bleiben. Nicht einfach das Ende löschen. Deutsch, A2 bis einfaches B1, "
            "kurze Sätze, ruhiger Ton, keine Ausrufezeichen."
            % piece["words"])

    prompt = """Ressort: %s

%s

Hier ist der Entwurf:

%s

Quellmaterial für jede Einzelheit, die du ergänzt (nichts erfinden, was hier nicht steht):

%s

Antworte nur mit JSON in dieser Form:
{"headline": "...", "dek": "...", "pull": "...", "body": ["Absatz", "Absatz"]}""" % (
        topic["name"], instruction, body, dossier(context)[:8000])

    return [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": prompt},
    ]


def fit_length(piece, context, key, model, spend, deadline):
    """180 <= Wörter <= 200 erzwingen, höchstens zwei Überarbeitungen."""
    if not piece:
        return None

    # Etwas zu lang: ganze Sätze abschneiden. Klar zu lang oder zu kurz: umschreiben.
    if MAX_WORDS < piece["words"] <= SOFT_HIGH:
        trimmed = trim_to_window(piece["body"])
        if trimmed:
            piece["body"], piece["words"] = trimmed
        if MIN_WORDS <= piece["words"] <= MAX_WORDS:
            return piece

    for _ in range(MAX_REVISIONS):
        if MIN_WORDS <= piece["words"] <= MAX_WORDS:
            return piece
        if not spend():
            break
        direction = "extend" if piece["words"] < MIN_WORDS else "compress"
        try:
            text = openrouter_chat(revision_messages(context, piece, direction), key, model,
                                   deadline=deadline)
        except MagazineError:
            return piece if MIN_WORDS <= piece["words"] <= MAX_WORDS else None
        revised = parse_piece(text)
        if not revised:
            continue
        if revised["words"] > MAX_WORDS:
            trimmed = trim_to_window(revised["body"])
            if trimmed:
                revised["body"], revised["words"] = trimmed
        if MIN_WORDS <= revised["words"] <= MAX_WORDS:
            return revised
        piece = revised

    return piece if MIN_WORDS <= piece["words"] <= MAX_WORDS else None


# --------------------------------------------------------------------------
# Einfach genug für A2?
# --------------------------------------------------------------------------

# Wörter, die aus einem Text sofort einen C1-Text machen: Nomen, die aus Verben
# gebaut sind, und Abstrakta. Ein A2-Text sagt stattdessen den Satz dahinter.
ABSTRACT = re.compile(
    r"^[a-zäöüß][a-zäöüß\-]{5,}(?:ung|heit|keit|schaft|ität|ismus|tion|nis)$",
    re.I)

# Häufige Alltagswörter, die zufällig so enden und bleiben dürfen.
A2_NOUNS = {
    "zeitschrift", "veranstaltung", "untersuchung", "unterhaltung",
    "information", "situation", "diskussion", "kommunikation", "nation",
    "polizei", "gesundheit", "krankheit", "sicherheit", "freiheit",
    "möglichkeit", "wirklichkeit", "gleichheit", "freundschaft",
    "mannschaft", "wissenschaft", "geschichte", "zeitung", "wohnung",
    "meinung", "übung", "rechnung", "erfahrung", "wahrheit", "arbeit",
    "verspätung", "wanderung", "erinnerung", "hoffnung", "bewegung",
    "kleidung", "ordnung", "sendung", "werbung", "erzählung", "prüfung",
    "bezahlung", "verabredung", "einladung", "ausbildung", "erholung",
}


# Lange Wörter, die trotzdem zum Alltag gehören und bleiben dürfen.
EASY_LONG = {
    "wochenende", "krankenhaus", "krankenkasse", "wohnzimmer", "kühlschrank",
    "geschwister", "nachmittag", "vormittag", "abendessen", "mittagessen",
    "straßenbahn", "flughafen", "bahnhof", "geburtstag", "entschuldigung",
    "wahrscheinlich", "eigentlich", "vielleicht", "zusammen", "geblieben",
    "interessant", "langweilig", "glücklicherweise", "schwierigkeiten",
    "kommunikation", "informationen", "veranstaltungen", "untersuchungen",
}


# Ein Satz, der ein Wort erklärt, nimmt dem Wort seinen Schrecken:
# „Das ist das Verteidigungsministerium.“, „Das sind Treffen der Regierungen.“
GLOSS = re.compile(
    r"\bdas (?:ist|sind|heißt|bedeutet)\b|\bbedeutet\b|\bnämlich\b|\bund zwar\b"
    r"|\bmit anderen worten\b|\([^)]{3,}\)", re.I)


def glossed(word, sentences):
    """Steht das lange Wort in einem Satz, der es erklärt, oder direkt daneben?"""
    needle = word.lower().strip(".,;:!?„“\"'()[]–—-")
    for index, sentence in enumerate(sentences):
        if needle not in sentence.lower():
            continue
        near = sentences[max(0, index - 1): index + 2]
        if any(GLOSS.search(part) for part in near):
            return True
    return False


def easy_report(piece):
    """Wie schwer ist der Text für A2? Zählt abstrakte Nomen und Satzlänge."""
    text = " ".join(piece.get("body") or [])
    tokens = [w.strip(".,;:!?„“\"'()[]–—-") for w in text.split()]
    tokens = [w for w in tokens if w]
    sentences = [s for s in re.split(r"(?<=[.!?])\s+", text) if s.strip()]
    average = len(tokens) / max(1, len(sentences))
    hard = sorted({w for w in tokens
                   if ABSTRACT.match(w) and w.lower() not in A2_NOUNS})
    long_sentences = [s for s in sentences if words(s) > 18]
    # Wörter, die kein A2-Leser kennt: lang und nicht im Alltag zu Hause.
    # Zwei Ausnahmen: ein Bindestrich-Name (Ex-Generalstabschef) ist kein Lernwort,
    # und ein langes Wort, das der Text erklärt, ist gelesen, sobald es erklärt ist.
    long_words = sorted({w for w in tokens
                         if len(w) > 14 and "-" not in w
                         and w.lower() not in A2_NOUNS
                         and w.lower() not in EASY_LONG
                         and not glossed(w, sentences)})
    return {
        "avg": round(average, 1),
        "hits": hard,
        "long": long_sentences[:3],
        "longwords": long_words[:6],
        "ok": (len(hard) <= 2 and average <= 13.8
               and len(long_sentences) <= 1 and len(long_words) <= 2),
    }


def hardness(piece):
    """Je kleiner, desto einfacher. Damit gewinnt die beste Neufassung."""
    report = easy_report(piece)
    return (len(report["hits"]) + len(report.get("longwords") or []) / 2
            + max(0.0, report["avg"] - 13) / 4)


def simplify_messages(context, piece):
    topic = TOPICS[context["topic"]]
    report = easy_report(piece)
    hard = ", ".join(report["hits"]) or "keine"
    long_words = ", ".join(report.get("longwords") or []) or "keine"
    long_sentences = "\n".join("- %s" % sentence for sentence in report["long"]) or "- keine"

    prompt = """Ressort: %s

Der Text unten ist für Lerner auf A2 zu schwer.

Zu abstrakte Wörter: %s
Zu lange Wörter: %s
Zu lange Sätze:
%s

Schreibe denselben Text neu: gleiche Fakten, gleiche Zahlen, 190 bis 200 Wörter, vier oder fünf Absätze. Aber in ganz einfachem Deutsch:
- jeder Satz ein Gedanke, höchstens 12 Wörter
- konkrete Verben statt abstrakter Nomen (nicht „Ausgrenzung“, sondern „man schließt sie aus“)
- nur Wörter, die ein Anfänger kennt; ein Fachwort einmal, direkt erklärt
- Präsens und Perfekt, keine Passivsätze, kein Konjunktiv
- ruhiger Ton wie in einer guten Zeitschrift: keine Ausrufezeichen, keine Anrede, keine Schülerfragen
- die Idee bleibt erwachsen und ernst; einfach wird die Sprache, nicht der Gedanke
- Überschrift höchstens sieben einfache Wörter, Vorspann ein kurzer einfacher Satz

Hier ist der Text:

%s

Antworte nur mit JSON in dieser Form:
{"headline": "...", "dek": "...", "pull": "...", "body": ["Absatz", "Absatz"]}""" % (
        topic["name"], hard, long_words, long_sentences, "\n\n".join(piece["body"]))

    return [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": prompt},
    ]


def simplify_piece(piece, context, key, model, spend, deadline):
    """Bis zu dreimal einfacher schreiben lassen, die beste Fassung behalten.
    Jede Fassung muss im Wortfenster bleiben. Dies ist das letzte Gate: der Text
    steht redaktionell schon, jetzt entscheidet nur noch die Sprache."""
    best = piece
    for _ in range(3):
        if easy_report(best)["ok"]:
            break
        if not spend():
            break
        try:
            text = openrouter_chat(simplify_messages(context, best), key, model,
                                   deadline=deadline)
        except MagazineError:
            break
        candidate = parse_piece(text)
        if not candidate:
            continue
        if not (MIN_WORDS <= candidate["words"] <= MAX_WORDS):
            trimmed = trim_to_window(candidate["body"])
            if not trimmed:
                continue
            candidate["body"], candidate["words"] = trimmed
        if not (MIN_WORDS <= candidate["words"] <= MAX_WORDS):
            continue
        if hardness(candidate) < hardness(best):
            best = candidate
        if easy_report(best)["ok"]:
            break
    return best


def slow_sentences(piece, limit=6):
    """Die Sätze, die den A2-Leser bremsen: zu lang oder mit schwerem Wort."""
    report = easy_report(piece)
    if report["ok"]:
        return []
    needles = [w.lower() for w in list(report["hits"]) + list(report["longwords"])]
    out = []
    for part in piece["body"]:
        for sentence in re.split(r"(?<=[.!?])\s+", part):
            sentence = sentence.strip()
            if not sentence:
                continue
            flat = sentence.lower()
            if words(sentence) > 18 or any(needle in flat for needle in needles):
                out.append(sentence)
    return out[:limit]


def ease_messages(context, piece, targets, avoid=()):
    numbered = "\n".join("%d. %s" % (index + 1, sentence)
                         for index, sentence in enumerate(targets))
    avoid_line = ""
    if avoid:
        avoid_line = (
            "\nDiese abstrakten Wörter dürfen in den neuen Sätzen nicht mehr stehen: %s.\n"
            "Sag stattdessen, wer etwas tut: „Forscher zeigen“, nicht „die Forschung zeigt“.\n"
            % ", ".join(avoid))
    prompt = """Ressort: %s

Der Text ist fast fertig. Nur diese Sätze sind für Lerner auf A2 zu schwer:

%s

Schreibe jeden dieser Sätze neu, und nur den Satz, nichts drumherum. Gleicher Sinn,
gleiche Namen, gleiche Zahlen, aber einfachere Wörter: kein langes Kompositum,
höchstens 12 Wörter, konkrete Verben statt abstrakter Nomen. Der neue Satz muss in
den Text passen und mit einem Punkt enden.
%s
Der ganze Text, damit der Zusammenhang bleibt:

%s

Antworte nur mit JSON in dieser Form, ein Satz je Nummer und in derselben Reihenfolge:
{"new": ["neuer Satz 1", "neuer Satz 2"]}""" % (
        TOPICS[context["topic"]]["name"], numbered, avoid_line,
        "\n\n".join(piece["body"]))
    return [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": prompt},
    ]


def ease_sentences(piece, context, key, model, spend, deadline):
    """Das letzte Gate, Satz für Satz: ein ganzer Neuentwurf driftet, ein ersetzter
    Satz nicht. Nach zwei Runden gilt die Fassung, die am nächsten an A2 liegt."""
    for _ in range(3):
        if easy_report(piece)["ok"]:
            break
        targets = slow_sentences(piece)
        if not targets or not spend():
            break
        try:
            text = openrouter_chat(
                ease_messages(context, piece, targets, easy_report(piece)["hits"]),
                key, model, deadline=deadline, max_tokens=700)
        except MagazineError:
            break
        match = re.search(r"\{.*\}", text or "", re.S)
        replacements = []
        if match:
            try:
                blob = json.loads(match.group(0))
                replacements = [clean_text(item) for item in (blob.get("new") or [])
                                if clean_text(item)]
            except ValueError:
                replacements = []
        if len(replacements) != len(targets):
            continue

        previous = list(piece["body"])
        body = []
        for part in piece["body"]:
            for old, new in zip(targets, replacements):
                if old in part and words(new) <= 20 and new[-1] in ".!?":
                    part = part.replace(old, new, 1)
            body.append(part)
        body = ensure_paragraphs([part for part in body if words(part)], 4)
        total = words(" ".join(body))
        if total > MAX_WORDS:
            trimmed = trim_to_window(body)
            if not trimmed:
                continue
            body, total = trimmed
        if total < MIN_WORDS:
            piece["body"] = previous
            continue
        piece["body"] = body
        piece["words"] = total
        print("[a2] %d Sätze vereinfacht, Rest: %s"
              % (len(targets), easy_report(piece)["longwords"]),
              file=sys.stderr, flush=True)
    return piece


# --------------------------------------------------------------------------
# Erfundene Fakten
# --------------------------------------------------------------------------

NUMBER = re.compile(r"\b\d[\d.,]*\b")
STUDY = re.compile(r"\bstudie|forscher|forsc|untersuchung|erhebung|research|study", re.I)
QUOTED = re.compile(r"[„\"“']([^„\"“']{12,})[„\"“']")


def fact_report(piece, context):
    """Was im Text steht, aber nicht im Material: Zahlen, Studien, Zitate.
    Das Modell erfindet gern eine Studie mit Jahr und Zahl; das fällt hier auf."""
    text = " ".join(piece.get("body") or [])
    material = context.get("sources") and (
        dossier(context) + " " + (context.get("markets") or "")) or ""
    flat = re.sub(r"[.,]", "", material)

    problems = []
    for number in sorted(set(NUMBER.findall(text))):
        if number.replace(".", "").replace(",", "") not in flat:
            problems.append("die Zahl %s" % number)
    if not STUDY.search(material) and STUDY.search(text):
        problems.append("eine Studie oder Forscher")
    for quote in QUOTED.findall(text):
        if quote.strip() not in material:
            problems.append("das Zitat „%s“" % quote.strip()[:60])
    return problems


def fact_messages(context, piece, problems):
    topic = TOPICS[context["topic"]]
    prompt = """Ressort: %s

Dieser Entwurf enthält Angaben, die im Quellmaterial nicht stehen:
%s

Schreibe denselben Text neu, 190 bis 200 Wörter, vier oder fünf Absätze. Dieselbe Idee,
dieselbe Szene, aber ohne diese Angaben. Erfinde nichts hinzu: keine Studie, keine Zahl,
kein Name, kein Zitat, das nicht im Material steht. Wird eine Beobachtung gebraucht,
schreibe sie als Beobachtung. Deutsch, A2 bis einfaches B1, ruhiger Ton.

Hier ist der Entwurf:

%s

Quellmaterial:

%s

Antworte nur mit JSON in dieser Form:
{"headline": "...", "dek": "...", "pull": "...", "body": ["Absatz", "Absatz"]}""" % (
        topic["name"], "\n".join("- " + p for p in problems),
        "\n\n".join(piece["body"]), dossier(context)[:8000])

    return [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": prompt},
    ]


def verify_facts(piece, context, key, model, spend, deadline):
    """Einmal neu schreiben, wenn der Entwurf etwas erfindet. Danach gilt der
    bessere Text; ein zweiter Anlauf kostet nur, wenn er etwas bringt."""
    problems = fact_report(piece, context)
    if not problems or not spend():
        return piece
    try:
        text = openrouter_chat(fact_messages(context, piece, problems), key, model,
                               deadline=deadline)
    except MagazineError:
        return piece
    revised = parse_piece(text)
    if not revised:
        return piece
    if not (MIN_WORDS <= revised["words"] <= MAX_WORDS):
        trimmed = trim_to_window(revised["body"])
        if not trimmed:
            return piece
        revised["body"], revised["words"] = trimmed
    if not (MIN_WORDS <= revised["words"] <= MAX_WORDS):
        return piece
    if fact_report(revised, context):
        return piece
    return revised


# --------------------------------------------------------------------------
# Die Redaktionsstufe: Floskeln, Form, Zitat-Satz
# --------------------------------------------------------------------------

BANNED_DE = re.compile(
    r"in der heutigen welt|in einer welt, in der|es ist wichtig zu beachten|"
    r"darüber hinaus|nicht nur\b[^.]{0,80}\bsondern auch|am ende des tages|"
    r"game[- ]changer|zweifelsohne|im zeitalter von|in zeiten von|"
    r"letztendlich lässt sich sagen", re.I)
META_DE = re.compile(
    r"\bals ki\b|sprachmodell|wortzahl|dieser (text|artikel|beitrag) hat \d+ wörter", re.I)
VOICE_DE = re.compile(
    r"\bder autor\b|\bdie autorin\b|\bder text\b|\bder artikel\b|\bdieser text\b|\bder beitrag\b",
    re.I)


def normalise(text):
    return re.sub(r"\s+", " ", str(text or "")).strip().lower()


def editorial_problems(piece):
    """Alles, was vor dem Druck stimmen muss, als einfache Anweisung."""
    text = " ".join(piece["body"])
    problems = []
    if words(piece["headline"]) > 7 or piece["headline"].strip().endswith("?"):
        problems.append("Überschrift: höchstens sieben einfache Wörter, keine Frage")
    if words(piece["dek"]) > 18:
        problems.append("Vorspann: ein Satz, höchstens 18 Wörter")
    if not 4 <= len(piece["body"]) <= 6:
        problems.append("Form: vier oder fünf Absätze, nicht %d" % len(piece["body"]))
    hit = BANNED_DE.search(text)
    if hit:
        problems.append("Floskel „%s“: sag es einfach und konkret" % hit.group(0))
    if META_DE.search(text):
        problems.append("Meta: nie das Modell, die Wortzahl oder das Schreiben erwähnen")
    if VOICE_DE.search(text):
        problems.append("Stimme: nie „der Autor“, „der Text“ oder „der Artikel“ schreiben")
    pull = (piece.get("pull") or "").strip()
    if pull and (normalise(pull) not in normalise(text) or pull[-1] not in '.!?"„“'):
        problems.append("Zitat: ein vollständiger Satz, wörtlich aus dem Text")
    return problems


def repair_piece(piece):
    """Kleine Reparaturen ohne Modell: Form, Zitat-Satz, Fragezeichen."""
    body = [part.strip() for part in piece["body"] if words(part)]
    while len(body) > 5:
        index = min(range(len(body) - 1),
                    key=lambda i: words(body[i]) + words(body[i + 1]))
        body[index:index + 2] = [(body[index] + " " + body[index + 1]).strip()]
    piece["body"] = body

    pull = (piece.get("pull") or "").strip()
    if pull and (normalise(pull) not in normalise(" ".join(body))
                 or pull[-1] not in '.!?"„“'):
        sentences = [s.strip() for part in body
                     for s in re.split(r"(?<=[.!?])\s+", part) if s.strip()]
        ranked = ([s for s in sentences[1:] if 50 <= len(s) <= 200]
                  or [s for s in sentences if 50 <= len(s) <= 200])
        piece["pull"] = ranked[0] if ranked else ""
    piece["headline"] = piece["headline"].strip().rstrip("?").strip()
    return piece


def polish_messages(context, piece, problems):
    prompt = """Ressort: %s

Der Entwurf ist inhaltlich geprüft, aber redaktionell noch nicht gut genug. Repariere genau
diese Punkte und nichts anderes. Behalte jede Tatsache, jede Zahl, jeden Namen und jedes Datum,
behalte den Gedanken und die Länge von 190 bis 200 Wörtern. Bleib bei einfachem
Deutsch: höchstens 12 Wörter pro Satz, keine langen Komposita, jedes Fachwort einmal
und direkt erklärt:

%s

Der Entwurf:

%s

Quellmaterial, um jede Zahl zu prüfen oder zu ersetzen:

%s

Antworte nur mit JSON in dieser Form:
{"headline": "...", "dek": "...", "pull": "ein Satz wörtlich aus dem fertigen Text",
 "body": ["Absatz", "Absatz"]}""" % (
        TOPICS[context["topic"]]["name"],
        "\n".join("- " + note for note in problems),
        "\n\n".join(piece["body"]),
        dossier(context)[:8000],
    )
    return [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": prompt},
    ]


def polish_piece(piece, context, key, model, spend, deadline):
    """Ein Durchgang für die Redaktionsstufe, danach die mechanischen Reparaturen."""
    problems = editorial_problems(piece)
    if not problems:
        return piece
    print("[redaktion] %s" % "; ".join(problems), file=sys.stderr, flush=True)

    text = ""
    if spend():
        try:
            text = openrouter_chat(polish_messages(context, piece, problems), key, model,
                                   deadline=deadline)
        except MagazineError:
            text = ""
    revised = parse_piece(text) if text else None
    if revised:
        if revised["words"] > MAX_WORDS:
            trimmed = trim_to_window(revised["body"])
            if trimmed:
                revised["body"], revised["words"] = trimmed
        if MIN_WORDS <= revised["words"] <= MAX_WORDS:
            piece = revised

    piece = repair_piece(piece)
    for note in editorial_problems(piece):
        print("[redaktion] offen: %s" % note, file=sys.stderr, flush=True)
    return piece


# --------------------------------------------------------------------------
# Modellwahl
# --------------------------------------------------------------------------

MODEL_CACHE = {"at": 0.0, "ids": []}


def model_ids():
    if MODEL_CACHE["ids"] and time.time() - MODEL_CACHE["at"] < 3600:
        return MODEL_CACHE["ids"]
    try:
        raw = http_get(OPENROUTER + "/models", timeout=15, accept="application/json")
        catalogue = json.loads(decode(raw)).get("data") or []
        ids = [model.get("id") or "" for model in catalogue]
    except Exception:  # noqa: BLE001
        return MODEL_CACHE["ids"]
    if ids:
        MODEL_CACHE.update({"at": time.time(), "ids": ids})
    return ids


def resolve_model(preferred=PRIMARY_MODEL):
    """`nvidia/nemotron-3-ultra:free` ist kein Slug, den OpenRouter führt. Ist der
    Alias unbekannt, wird der freie Ultra-Endpunkt gesucht, den es wirklich gibt."""
    ids = model_ids()
    if not ids or preferred in ids:
        return preferred
    base = preferred.split(":")[0]
    candidates = [slug for slug in ids
                  if slug.endswith(":free") and slug.split(":")[0].startswith(base)]
    if candidates:
        candidates.sort(key=len)
        return candidates[0]
    return preferred


# --------------------------------------------------------------------------
# Eine Ausgabe schreiben
# --------------------------------------------------------------------------

WRITE_BUDGET = 240          # Sekunden Modellarbeit, unter dem Abbruch des Browsers


def write_edition(topic_key):
    started = time.time()
    context = build_context(topic_key)
    keys = ready_keys()
    if not keys:
        raise no_key_error()

    def time_left():
        return WRITE_BUDGET - (time.time() - started)

    primary = resolve_model(PRIMARY_MODEL)
    models = [primary] + ([FALLBACK_MODEL] if FALLBACK_MODEL != primary else [])

    # Ein Schlüsseldurchlauf pro Modell ist die harte Grenze; ein 404 über das
    # Modell oder die Datenrichtlinie kostet keine Tokens. Überarbeitungen sind
    # die einzigen Zusatzaufrufe, und nur ein brauchbarer Entwurf bekommt einen.
    revisions = {"left": MAX_REVISIONS}
    simplifications = {"left": 3}
    easings = {"left": 3}
    polish = {"left": 1}

    def spend_revision():
        if revisions["left"] <= 0 or time_left() < 30:
            return False
        revisions["left"] -= 1
        return True

    def spend_easy():
        if simplifications["left"] <= 0 or time_left() < 30:
            return False
        simplifications["left"] -= 1
        return True

    def spend_polish():
        if polish["left"] <= 0 or time_left() < 30:
            return False
        polish["left"] -= 1
        return True

    def spend_ease():
        if easings["left"] <= 0 or time_left() < 30:
            return False
        easings["left"] -= 1
        return True

    failures = []
    for model in models:
        dead_model = False
        drafts_failed = 0          # pro Modell: zwei schlechte Entwürfe sperren den Rückfall nicht
        for entry in rotated(keys):
            if dead_model or drafts_failed >= 2 or time_left() < 25:
                break
            value = entry["value"]
            try:
                text = openrouter_chat(build_messages(context), value, model,
                                       deadline=started + WRITE_BUDGET)
            except MagazineError as error:
                failures.append(error)
                if error.code == "daily-limit":
                    park_key(value)
                elif error.code == "rate-limit":
                    cool_key(value)
                elif error.code in ("model-missing", "model-blocked"):
                    dead_model = True
                continue

            piece = parse_piece(text)
            if not piece:
                failures.append(MagazineError(
                    "Das Modell hat etwas Unbrauchbares zurückgegeben.", 502, "unusable"))
                drafts_failed += 1
                continue
            piece = fit_length(piece, context, value, model, spend_revision,
                               started + WRITE_BUDGET)
            if not piece:
                failures.append(MagazineError(
                    "Der Entwurf wollte nicht auf 180–200 Wörter kommen.", 502, "length"))
                drafts_failed += 1
                continue
            # Die Reihenfolge ist die halbe Qualität: Länge, Fakten, Redaktion —
            # und die Sprache zuletzt. Jeder Umbau davor schreibt gern wieder lange
            # Komposita und Nebensätze hinein. Erst wenn der Text steht, wird er auf
            # A2 geprüft; danach folgen nur noch mechanische Reparaturen.
            piece = verify_facts(piece, context, value, model, spend_revision,
                                 started + WRITE_BUDGET)
            piece = polish_piece(piece, context, value, model, spend_polish,
                                 started + WRITE_BUDGET)
            piece = simplify_piece(piece, context, value, model, spend_easy,
                                   started + WRITE_BUDGET)
            piece = ease_sentences(piece, context, value, model, spend_ease,
                                   started + WRITE_BUDGET)
            # Letzte Mechanik: Form sichern und ein Zitat, das ein ganzer Satz ist.
            piece["body"] = merge_stubs(piece["body"], floor=4)
            piece["body"] = ensure_paragraphs(piece["body"], 4)
            piece = repair_piece(piece)
            piece["words"] = words(" ".join(piece["body"]))
            report = easy_report(piece)
            if not report["ok"]:
                print("[a2] offen: %s" % report, file=sys.stderr, flush=True)
            for note in editorial_problems(piece):
                print("[redaktion] offen: %s" % note, file=sys.stderr, flush=True)

            piece.update({
                "v": PIECE_VERSION,
                "topic": topic_key,
                "model": model,
                "key": entry["id"],
                "keys": len(keys),
                "at": int(time.time()),
                "date": utc_day(),
                "level": "A2 · einfaches B1",
                "sources": [{
                    "title": page["title"],
                    "source": page["source"],
                    "url": page["url"],
                    "published": page.get("published", ""),
                    "words": page["words"],
                } for page in context["sources"]],
                "image": pick_piece_image(piece, context["sources"],
                                          used_images_today(topic_key)),
                "source_words": context["words"],
                "markets": bool(context["markets"]),
            })
            if model == FALLBACK_MODEL and primary != FALLBACK_MODEL:
                piece["note"] = (
                    "Die freien Nemotron-Endpunkte sind für diese Konten aus, deshalb lief "
                    "dieser Text über freies Routing. Schalte „Free model training“ auf "
                    "openrouter.ai/settings/privacy ein, um Ultra zu nutzen.")
            return piece

    # Nur dann die Konten beschuldigen, wenn jeder Versuch eine
    # Datenrichtlinien-Ablehnung war; ein gemischter Lauf heißt, dass einige
    # Schlüssel schreiben können und der Fehler woanders liegt.
    if failures and all(error.code == "privacy-block" for error in failures):
        raise MagazineError(privacy_message(), 403, "privacy-block")
    if failures and all(error.code == "timeout" for error in failures):
        raise MagazineError(
            "Die freien Modelle haben nicht rechtzeitig geantwortet. Versuche es erneut oder "
            "schalte „Free model training“ auf openrouter.ai/settings/privacy ein.",
            504, "timeout")
    if not failures:
        raise MagazineError("Der Text konnte gerade nicht geschrieben werden.",
                            502, "upstream")

    priority = ["no-key", "key-shape", "key-refused", "no-credit",
                "daily-limit", "rate-limit", "length", "unusable", "privacy-block",
                "upstream", "network", "timeout", "model-blocked"]
    failures.sort(key=lambda item: priority.index(item.code)
                  if item.code in priority else 99)
    raise failures[0]


# --------------------------------------------------------------------------
# Cache
# --------------------------------------------------------------------------

MEMORY = {}
CACHE_LOCK = threading.Lock()

# Zwei Instanzen eines serverlosen Hosts teilen keine Festplatte, also muss eine
# Ausgabe dort liegen, wo beide sie erreichen: ein Redis über HTTP (Upstash, der
# Speicher hinter Vercels KV-Marktplatz). Sind beide Variablen gesetzt, liest
# jedes Gerät dieselbe Ausgabe; ohne sie antwortet allein der Festplatten-Cache.
SHARED_URL = (os.environ.get("UPSTASH_REDIS_REST_URL")
              or os.environ.get("KV_REST_API_URL") or "").strip().rstrip("/")
SHARED_TOKEN = (os.environ.get("UPSTASH_REDIS_REST_TOKEN")
                or os.environ.get("KV_REST_API_TOKEN") or "").strip()

# Eine Ausgabe lebt 24 Stunden ab dem Schreiben — nicht bis Mitternacht.
FRESH_SECONDS = 24 * 60 * 60
SHARED_TTL = FRESH_SECONDS


def shared_ready():
    return bool(SHARED_URL and SHARED_TOKEN)


def shared_key(topic_key):
    return "deutsch:magazin:v4:%s" % topic_key


def shared_call(command):
    """Ein Upstash-REST-Befehl, z. B. ["GET", key] oder ["SET", key, value, "EX", 86400]."""
    body = json.dumps(command, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(
        SHARED_URL, data=body, method="POST",
        headers={"Authorization": "Bearer " + SHARED_TOKEN,
                 "Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=10) as response:
        payload = json.loads(response.read().decode("utf-8"))
    if isinstance(payload, dict) and payload.get("error"):
        raise RuntimeError(str(payload["error"]))
    return payload.get("result") if isinstance(payload, dict) else None


def shared_read(topic_key):
    """Die geteilte Ausgabe, oder None. Ein nicht erreichbarer Speicher liest sich leer."""
    if not shared_ready():
        return None
    try:
        raw = shared_call(["GET", shared_key(topic_key)])
    except Exception as error:  # noqa: BLE001 - der Festplatten-Cache antwortet weiter
        sys.stderr.write("shared read failed: %s\n" % error)
        return None
    if not raw:
        return None
    try:
        data = json.loads(raw) if isinstance(raw, str) else raw
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


def shared_write(topic_key, piece):
    """Die Ausgabe für 24 Stunden ablegen und ersetzen, was dort stand."""
    if not shared_ready():
        return False
    try:
        shared_call(["SET", shared_key(topic_key),
                     json.dumps(piece, ensure_ascii=False), "EX", SHARED_TTL])
        return True
    except Exception as error:  # noqa: BLE001 - ein verlorener Speicher darf den Text nicht kosten
        sys.stderr.write("shared write failed: %s\n" % error)
        return False


def cache_path(topic_key):
    return CACHE_DIR / ("%s_%s.json" % (utc_day(), topic_key))


def still_fresh(data):
    """Vor weniger als 24 Stunden geschrieben? Die Uhr entscheidet, nicht das Datum."""
    try:
        at = int(data.get("at") or 0)
    except (TypeError, ValueError):
        return False
    if not at:
        return False
    age = time.time() - at
    return -600 < age < FRESH_SECONDS      # eine Minute Uhrversatz ist erlaubt


def usable_piece(data):
    """Ein vollständiger, noch frischer Text im harten Wortfenster."""
    if not isinstance(data, dict) or not data.get("body"):
        return False
    if not still_fresh(data):
        return False
    try:
        count = int(data.get("words") or 0)
        version = int(data.get("v") or 0)
    except (TypeError, ValueError):
        return False
    if version != PIECE_VERSION:
        return False
    return MIN_WORDS <= count <= MAX_WORDS


def read_cache(topic_key):
    """Die gespeicherte Ausgabe eines Ressorts, von jedem Gerät gelesen. Kostet keinen Modellaufruf."""
    with CACHE_LOCK:
        ready = MEMORY.get(topic_key)
    if usable_piece(ready):
        return dict(ready, cached=True)

    shared = shared_read(topic_key)
    if usable_piece(shared):
        with CACHE_LOCK:
            MEMORY[topic_key] = shared
        return dict(shared, cached=True)

    try:
        data = json.loads(cache_path(topic_key).read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001 - eine kalte Instanz ohne Datei ist normal
        return None
    if not usable_piece(data):
        return None          # ein früherer Stand; lieber neu schreiben als ihm trauen
    with CACHE_LOCK:
        MEMORY[topic_key] = data
    return dict(data, cached=True)


def write_cache(topic_key, piece):
    with CACHE_LOCK:
        MEMORY[topic_key] = piece
    shared_write(topic_key, piece)
    try:
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        target = cache_path(topic_key)
        temp = target.with_suffix(".tmp")
        temp.write_text(json.dumps(piece, ensure_ascii=False, indent=2), encoding="utf-8")
        temp.replace(target)
    except OSError:
        pass


def prune_cache(days=3):
    try:
        cutoff = time.time() - days * 86400
        for path in CACHE_DIR.glob("*.json"):
            if path.stat().st_mtime < cutoff:
                path.unlink()
    except OSError:
        pass


# --------------------------------------------------------------------------
# Die zwei JSON-Routen, geteilt von lokalem Server und gehosteten Funktionen
# --------------------------------------------------------------------------

def config_payload():
    """Welche Schlüssel diese Installation sieht, ohne je einen zu zeigen."""
    states = public_keys()
    return {
        "keys": states,
        "usable": sum(1 for entry in states if entry["state"] == "ok"),
        "model": PRIMARY_MODEL,
        "fallback": FALLBACK_MODEL,
        "min": MIN_WORDS,
        "max": MAX_WORDS,
        "level": "A2 · einfaches B1",
        "desks": [{"id": key, "name": TOPICS[key]["name"]} for key in DESK_ORDER],
        "shared": shared_ready(),
        "ttl": FRESH_SECONDS,
    }, 200


def read_payload(topic_key):
    """Die Ausgabe des Tages für ein Ressort, oder piece: null. Kostet keinen Modellaufruf."""
    if topic_key not in TOPICS:
        return {"error": "Unbekanntes Ressort.", "code": "bad-request"}, 400
    piece = read_cache(topic_key)
    return {"topic": topic_key, "date": utc_day(), "piece": piece}, 200


def write_payload(topic_key, force=False):
    """Die Ausgabe des Tages schreiben. Die einzige Route, die einen Modellaufruf kostet."""
    if topic_key not in TOPICS:
        return {"error": "Unbekanntes Ressort.", "code": "bad-request"}, 400

    # Zwei Geräte, die dasselbe Ressort klicken, warten aufeinander statt beide
    # zu schreiben: das zweite bekommt die Ausgabe des ersten.
    with WRITE_LOCKS_GUARD:
        lock = WRITE_LOCKS.setdefault(topic_key, threading.Lock())

    with lock:
        if not force:
            ready = read_cache(topic_key)
            if ready:
                return ready, 200

        started = time.time()
        try:
            piece = write_edition(topic_key)
        except MagazineError as error:
            return {"error": error.message, "code": error.code}, error.status
        except Exception as error:  # noqa: BLE001 - die Seite soll weiterleben
            return {"error": "Unerwarteter Fehler: %s" % error, "code": "server"}, 500

        piece["seconds"] = round(time.time() - started, 1)
        write_cache(topic_key, piece)

    return piece, 200


# --------------------------------------------------------------------------
# HTTP
# --------------------------------------------------------------------------

class ApiHandler(BaseHTTPRequestHandler):
    """Nur die JSON-Hälfte, für einen Host, der aus einer Datei eine Funktion macht."""

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.log_date_time_string(), fmt % args))

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        super().end_headers()

    def send_json(self, payload, status=200):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Vary", "Origin")
        cors = request_origin(self)
        if cors: self.send_header("Access-Control-Allow-Origin", cors)
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def send_index(self):
        body = (ROOT / "index.html").read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_OPTIONS(self):
        """Ein Browser fragt vorher, bevor er über Origins hinweg POSTet.

        Nur ein freigegebener Origin bekommt eine Antwort; jeder andere bekommt
        keine CORS-Header, und der Browser blockt den eigentlichen Aufruf.
        """
        cors = request_origin(self)
        if not cors:
            self.send_response(403)
            self.end_headers()
            return
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", cors)
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "86400")
        self.send_header("Vary", "Origin")
        self.end_headers()


class Handler(ApiHandler, SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def list_directory(self, path):
        """Niemals den Inhalt eines Ordners zeigen: cache/ ist kein Schaufenster."""
        self.send_json({"error": "Nicht gefunden."}, 404)
        return None

    def send_error(self, code, message=None, explain=None):
        """Eine fehlende Seite zeigt die gestaltete 404.html, nicht die
        englische Standardseite von http.server."""
        page = ROOT / "404.html"
        if code == 404 and page.is_file():
            try:
                body = page.read_bytes()
            except OSError:
                return super().send_error(code, message, explain)
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            if self.command != "HEAD":
                try:
                    self.wfile.write(body)
                except (BrokenPipeError, ConnectionResetError):
                    pass
            return
        return super().send_error(code, message, explain)

    # .env hält die Schlüssel und ist keine Seite zum Herunterladen; server.py,
    # der Cache-Ordner und jede Python-Datei sind genauso privat. Punktdateien
    # decken .git ab.
    PRIVATE = ("server.py", "cache", "__pycache__")

    def do_GET(self):
        parsed = urllib.parse.urlsplit(self.path)
        path = parsed.path

        private = any(part.startswith(".") or part in self.PRIVATE
                      for part in path.split("/") if part)
        if private or path.lower().endswith(".py"):
            self.send_json({"error": "Nicht gefunden."}, 404)
            return

        if path == "/api/config":
            self.send_json(*config_payload())
            return

        if path == "/api/magazine":
            topic_key = (urllib.parse.parse_qs(parsed.query).get("topic") or [""])[0]
            self.send_json(*read_payload(topic_key))
            return

        if path.startswith("/api/"):
            self.send_json({"error": "Unbekannter Endpunkt."}, 404)
            return

        if path in ("/", "/index.html"):
            self.send_index()
            return

        return super().do_GET()

    def do_POST(self):
        path = urllib.parse.urlsplit(self.path).path
        if path != "/api/magazine":
            self.send_json({"error": "Unbekannter Endpunkt."}, 404)
            return
        # Ein Schreibzugriff kommt nur von einer Seite, nie von einem rohen
        # Client ohne Origin-Header.
        if not (self.headers.get("Origin") or "").strip() or not origin_allowed(self):
            self.send_json({"error": "Origin nicht erlaubt.", "code": "bad-origin"}, 403)
            return
        if write_rate_limited(self):
            self.send_json({"error": "Zu viele Anfragen.", "code": "rate-limited"}, 429)
            return
        try:
            body = read_json_body(self)
        except BodyTooLarge:
            self.send_json({"error": "Anfrage zu groß.", "code": "body-too-large"}, 413)
            return
        except Exception:  # noqa: BLE001
            self.send_json({"error": "Ungültige Anfrage.", "code": "bad-request"}, 400)
            return

        topic_key = str(body.get("topic") or "")
        self.send_json(*write_payload(topic_key, bool(body.get("force"))))


def main():
    port = 8765
    args = sys.argv[1:]
    if "--port" in args:
        try:
            port = int(args[args.index("--port") + 1])
        except (IndexError, ValueError):
            port = 8765

    # Ein Host setzt PORT und erwartet die Antwort auf allen Schnittstellen;
    # lokal wird nur die Loopback-Adresse gebunden, damit nichts das Gerät verlässt.
    port_env = os.environ.get("PORT", "").strip()
    public = False
    if port_env:
        try:
            chosen = int(port_env)
        except ValueError:
            chosen = 0
        if 0 < chosen < 65536:      # "0" und Unsinn bleiben beim lokalen Standard
            port = chosen
            public = True
    host = os.environ.get("HOST", "").strip() or ("0.0.0.0" if public else "127.0.0.1")

    server = ThreadingHTTPServer((host, port), Handler)
    server.daemon_threads = True
    prune_cache()
    if host in ("127.0.0.1", "localhost", "::1"):
        print("Deutsch + Magazin  ->  http://127.0.0.1:%d" % port)
    else:
        print("Deutsch + Magazin  ->  listening on %s:%d" % (host, port))
    entries = key_entries()
    shaped = sum(1 for entry in entries if key_shape(entry["value"]) == "ok")
    print("Keys: %d distinct, %d shaped like sk-or-v1-" % (len(entries), shaped))
    print("Model: %s (fallback %s), %d-%d words" % (
        PRIMARY_MODEL, FALLBACK_MODEL, MIN_WORDS, MAX_WORDS))
    print("Reader: %s" % ("trafilatura" if trafilatura else "bs4 only"))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped")


if __name__ == "__main__":
    main()
