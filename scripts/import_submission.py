#!/usr/bin/env python3
"""Validate a game-submission issue and import its ZIP into the approved catalog."""

import datetime
import html
import json
import os
import re
import shutil
import stat
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path, PurePosixPath

MAX_ARCHIVE_SIZE = 20 * 1024 * 1024
MAX_CONTENT_SIZE = 15 * 1024 * 1024
MAX_FILES = 500
ALLOWED_EXTENSIONS = {
    ".html", ".htm", ".css", ".js", ".json", ".txt", ".md",
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg",
    ".mp3", ".ogg", ".wav", ".woff", ".woff2", ".ttf", ".otf",
}
SAFE_SEGMENT = re.compile(r"^[A-Za-z0-9._-]+$")
SAFE_SLUG = re.compile(r"^[a-z0-9-]{1,50}$")
ZIP_LINK = re.compile(r"https://github\.com/user-attachments/(?:files|assets)/[^\s)<>]+", re.I)
METADATA_BLOCK = re.compile(r"```json\s*(\{.*?\})\s*```", re.S)
ALLOWED_CATEGORIES = {"Action", "Puzzle", "Arcade", "Racing", "Quiz"}
ENTRY_FIELDS = {
    "id", "status", "title", "developer", "category", "poster", "entry",
    "description", "controls", "rating", "plays", "addedAt",
}
ALLOWED_DOWNLOAD_HOSTS = {
    "github.com",
    "github-production-user-asset-6210df.s3.amazonaws.com",
}


def fail(message):
    raise ValueError(message)


def parse_entry(body):
    matches = METADATA_BLOCK.findall(body or "")
    if len(matches) != 1:
        fail("Issue me ek valid games.json JSON block hona chahiye")
    try:
        entry = json.loads(matches[0])
    except json.JSONDecodeError as error:
        fail(f"Submission JSON invalid hai: {error.msg}")
    if not isinstance(entry, dict):
        fail("Submission JSON object nahi hai")
    if set(entry) != ENTRY_FIELDS:
        fail("Submission JSON me missing ya extra fields hain")

    slug = entry.get("id")
    if not isinstance(slug, str) or not SAFE_SLUG.fullmatch(slug):
        fail("Game ID invalid hai")
    fields = {
        "title": 40,
        "developer": 30,
        "description": 200,
        "controls": 200,
    }
    for field, max_length in fields.items():
        value = entry.get(field)
        if not isinstance(value, str) or not value.strip() or len(value) > max_length:
            fail(f"Submission field {field} invalid hai")
        if field in {"title", "developer"} and any(ord(char) < 32 or ord(char) == 127 for char in value):
            fail(f"Submission field {field} me control characters allowed nahi hain")
    if not isinstance(entry.get("category"), str) or entry["category"] not in ALLOWED_CATEGORIES:
        fail("Game category invalid hai")
    if entry.get("status") != "pending":
        fail("Nayi submissions pending status me honi chahiye")
    if entry.get("entry") != f"games/{slug}/index.html":
        fail("Game entry path ID se match nahi karta")
    if entry.get("poster") != f"games/{slug}/poster.jpg":
        fail("Poster path ID se match nahi karta")
    if type(entry.get("rating")) is not int or entry["rating"] != 0:
        fail("Nayi submission ki rating zero honi chahiye")
    if type(entry.get("plays")) is not int or entry["plays"] != 0:
        fail("Nayi submission ke plays zero hone chahiye")
    try:
        datetime.date.fromisoformat(entry["addedAt"])
    except (KeyError, TypeError, ValueError):
        fail("Submission addedAt date invalid hai")
    return entry


def attachment_url(body):
    urls = []
    for match in ZIP_LINK.finditer(body or ""):
        url = html.unescape(match.group(0)).rstrip(".,;:")
        parsed = urllib.parse.urlparse(url)
        if (
            parsed.scheme == "https"
            and parsed.hostname == "github.com"
            and parsed.path.startswith(("/user-attachments/files/", "/user-attachments/assets/"))
            and urllib.parse.unquote(parsed.path).lower().endswith(".zip")
        ):
            urls.append(url)
    if len(urls) != 1:
        fail("Issue me exactly ek ZIP attachment hona chahiye")
    return urls[0]


def validate_issue(issue):
    if "pull_request" in issue:
        fail("Pull request ko game submission ke roop me import nahi kar sakte")
    if issue.get("state") != "open":
        fail("Submission issue open hona chahiye")
    if not isinstance(issue.get("title"), str) or not issue["title"].startswith("Submission: "):
        fail("Issue title Submission: se shuru hona chahiye")
    issue_labels = issue.get("labels")
    if not isinstance(issue_labels, list):
        fail("Issue labels read nahi hue")
    labels = {
        label.get("name")
        for label in issue_labels
        if isinstance(label, dict)
    }
    if "enhancement" not in labels:
        fail("Issue par enhancement label hona chahiye")
    body = issue.get("body")
    if not isinstance(body, str):
        fail("Issue body khali hai")
    entry = parse_entry(body)
    if issue["title"] != f"Submission: {entry['title']}":
        fail("Issue title aur submission JSON ka game naam match nahi karta")
    return entry, attachment_url(body)


def is_allowed_download_host(host):
    return (
        host in ALLOWED_DOWNLOAD_HOSTS
        or (host or "").endswith(".githubusercontent.com")
    )


class SafeRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, new_url):
        parsed = urllib.parse.urlparse(new_url)
        if parsed.scheme != "https" or not is_allowed_download_host(parsed.hostname):
            fail("ZIP attachment ne untrusted host par redirect kiya")
        return super().redirect_request(request, response, code, message, headers, new_url)


def download_archive(url, destination):
    request = urllib.request.Request(url, headers={"User-Agent": "CrezyGamers-Submission-Importer"})
    opener = urllib.request.build_opener(SafeRedirectHandler())
    with opener.open(request, timeout=30) as response:
        final_url = urllib.parse.urlparse(response.geturl())
        if final_url.scheme != "https" or not is_allowed_download_host(final_url.hostname):
            fail("ZIP attachment ka final host allowed nahi hai")
        content_length = response.headers.get("Content-Length")
        if content_length and int(content_length) > MAX_ARCHIVE_SIZE:
            fail("ZIP attachment 20 MB se bada hai")
        with open(destination, "wb") as output:
            size = 0
            while True:
                chunk = response.read(64 * 1024)
                if not chunk:
                    break
                size += len(chunk)
                if size > MAX_ARCHIVE_SIZE:
                    fail("ZIP attachment 20 MB se bada hai")
                output.write(chunk)


def checked_members(archive, slug):
    files = []
    seen = set()
    total_size = 0
    expected_prefix = ("games", slug)
    if len(archive.infolist()) > MAX_FILES:
        fail("ZIP me 500 se zyada entries hain")

    for info in archive.infolist():
        raw_name = info.filename
        if "\\" in raw_name or raw_name.startswith("/"):
            fail("ZIP me unsafe file path mila")
        name = raw_name[:-1] if info.is_dir() and raw_name.endswith("/") else raw_name
        parts = name.split("/")
        if not parts or any(
            not part or part in {".", ".."} or not SAFE_SEGMENT.fullmatch(part)
            for part in parts
        ):
            fail("ZIP me unsafe file path mila")
        if tuple(parts[:2]) != expected_prefix or len(parts) < 3:
            fail("ZIP files games/<id>/ folder ke andar hone chahiye")

        mode = (info.external_attr >> 16) & 0xFFFF
        file_type = stat.S_IFMT(mode)
        if file_type not in (0, stat.S_IFREG, stat.S_IFDIR) or info.flag_bits & 1:
            fail("ZIP me symlink, special, ya encrypted file allowed nahi hai")
        if info.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
            fail("ZIP compression method supported nahi hai")
        key = name.casefold()
        if key in seen:
            fail("ZIP me duplicate file path mila")
        seen.add(key)

        if info.is_dir():
            continue
        if Path(parts[-1]).suffix.lower() not in ALLOWED_EXTENSIONS:
            fail(f"ZIP me unsupported file type: {parts[-1]}")
        total_size += info.file_size
        if total_size > MAX_CONTENT_SIZE:
            fail("ZIP content 15 MB se bada hai")
        files.append((info, PurePosixPath(*parts[2:])))
        if len(files) > MAX_FILES:
            fail("ZIP me 500 se zyada files hain")

    relative_paths = {str(relative_path) for _, relative_path in files}
    if "index.html" not in relative_paths or "poster.jpg" not in relative_paths:
        fail("ZIP me root index.html aur poster.jpg dono zaroori hain")
    return files


def extract_game(archive_path, repo_root, slug):
    try:
        archive_size = Path(archive_path).stat().st_size
    except OSError as error:
        fail(f"ZIP file read nahi hui: {error}")
    if archive_size > MAX_ARCHIVE_SIZE:
        fail("ZIP attachment 20 MB se bada hai")

    repo_root = Path(repo_root).resolve()
    destination = repo_root / "games" / slug
    if destination.exists():
        fail(f"Game folder pehle se maujood hai: {slug}")

    with zipfile.ZipFile(archive_path) as archive:
        members = checked_members(archive, slug)
        with tempfile.TemporaryDirectory(dir=repo_root) as temporary:
            staged_game = Path(temporary) / "game"
            staged_game.mkdir()
            for info, relative_path in members:
                target = staged_game.joinpath(*relative_path.parts)
                target.parent.mkdir(parents=True, exist_ok=True)
                with archive.open(info) as source, target.open("wb") as output:
                    shutil.copyfileobj(source, output)

            destination.parent.mkdir(parents=True, exist_ok=True)
            os.replace(staged_game, destination)
    return destination


def add_to_catalog(entry, repo_root):
    catalog_path = Path(repo_root) / "data" / "games.json"
    with catalog_path.open(encoding="utf-8") as source:
        catalog = json.load(source)
    if not isinstance(catalog, dict) or not isinstance(catalog.get("games"), list):
        fail("data/games.json ka format invalid hai")
    if any(game.get("id") == entry["id"] for game in catalog["games"] if isinstance(game, dict)):
        fail(f"Game ID pehle se maujood hai: {entry['id']}")

    catalog["games"].append(entry)
    catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def import_submission(issue, archive_path, repo_root):
    entry, _ = validate_issue(issue)
    entry["status"] = "approved"
    destination = extract_game(archive_path, repo_root, entry["id"])
    try:
        add_to_catalog(entry, repo_root)
    except Exception:
        shutil.rmtree(destination)
        raise
    return entry


def fetch_issue(repository, issue_number, token):
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repository):
        fail("Repository name invalid hai")
    url = f"https://api.github.com/repos/{repository}/issues/{issue_number}"
    request = urllib.request.Request(
        url,
        headers={
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {token}",
            "User-Agent": "CrezyGamers-Submission-Importer",
        },
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def main():
    issue_number = os.environ.get("ISSUE_NUMBER", "")
    if not re.fullmatch(r"[1-9][0-9]*", issue_number):
        fail("Workflow input me valid issue number dein")
    token = os.environ.get("GH_TOKEN")
    repository = os.environ.get("GITHUB_REPOSITORY")
    output_path = os.environ.get("GITHUB_OUTPUT")
    if not token or not repository or not output_path:
        fail("GitHub Actions environment incomplete hai")

    issue = fetch_issue(repository, issue_number, token)
    _, url = validate_issue(issue)
    with tempfile.TemporaryDirectory() as temporary:
        archive_path = Path(temporary) / "submission.zip"
        download_archive(url, archive_path)
        entry = import_submission(issue, archive_path, Path.cwd())

    with open(output_path, "a", encoding="utf-8") as output:
        output.write(f"slug={entry['id']}\n")
        output.write(f"title={entry['title']}\n")
        output.write(f"status={entry['status']}\n")
    print(f"Automatically approved game {entry['id']} from issue #{issue_number}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, zipfile.BadZipFile, urllib.error.URLError) as error:
        print(f"Submission import failed: {error}", file=sys.stderr)
        sys.exit(1)
