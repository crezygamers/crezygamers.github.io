import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import import_submission


def submission_entry():
    return {
        "id": "test-game",
        "status": "pending",
        "title": "Test Game",
        "developer": "Tester",
        "category": "Arcade",
        "poster": "games/test-game/poster.jpg",
        "entry": "games/test-game/index.html",
        "description": "A test game.",
        "controls": "Arrow keys",
        "rating": 0,
        "plays": 0,
        "addedAt": "2026-12-23",
    }


def submission_issue(entry=None):
    entry = entry or submission_entry()
    body = (
        "Naya game submit hua hai.\n"
        "[test-game.zip](https://github.com/user-attachments/files/123/test-game.zip)\n"
        "```json\n"
        f"{json.dumps(entry, indent=2)}\n"
        "```"
    )
    return {
        "state": "open",
        "title": f"Submission: {entry['title']}",
        "labels": [{"name": "enhancement"}],
        "body": body,
    }


def create_archive(path, names):
    with zipfile.ZipFile(path, "w") as archive:
        for name, content in names.items():
            archive.writestr(name, content)


class ImportSubmissionTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary.name)
        (self.root / "games").mkdir()
        (self.root / "data").mkdir()
        (self.root / "data" / "games.json").write_text('{"games": []}\n', encoding="utf-8")
        self.archive = self.root / "submission.zip"

    def tearDown(self):
        self.temporary.cleanup()

    def test_imports_game_files_and_pending_catalog_entry(self):
        create_archive(self.archive, {
            "games/test-game/index.html": "<html></html>",
            "games/test-game/poster.jpg": "poster",
            "games/test-game/images/pixel.png": "pixel",
        })

        entry = import_submission.import_submission(
            submission_issue(), self.archive, self.root
        )

        self.assertEqual(entry["status"], "approved")
        self.assertEqual(
            (self.root / "games/test-game/images/pixel.png").read_text(),
            "pixel",
        )
        catalog = json.loads((self.root / "data/games.json").read_text())
        self.assertEqual(catalog["games"], [entry])

    def test_rejects_archive_path_traversal(self):
        create_archive(self.archive, {
            "games/test-game/index.html": "ok",
            "games/test-game/poster.jpg": "ok",
            "games/test-game/../../outside.txt": "bad",
        })

        with self.assertRaisesRegex(ValueError, "unsafe file path"):
            import_submission.import_submission(
                submission_issue(), self.archive, self.root
            )

        self.assertFalse((self.root / "outside.txt").exists())
        self.assertFalse((self.root / "games/test-game").exists())

    def test_rejects_metadata_and_issue_title_mismatch(self):
        issue = submission_issue()
        issue["title"] = "Submission: Different Game"

        with self.assertRaisesRegex(ValueError, "match nahi karta"):
            import_submission.validate_issue(issue)

    def test_rejects_pull_requests_as_submission_issues(self):
        issue = submission_issue()
        issue["pull_request"] = {"url": "https://api.github.com/repos/example/example/pulls/1"}

        with self.assertRaisesRegex(ValueError, "Pull request"):
            import_submission.validate_issue(issue)

    def test_removes_extracted_game_if_catalog_id_already_exists(self):
        existing = submission_entry()
        (self.root / "data/games.json").write_text(
            json.dumps({"games": [existing]}), encoding="utf-8"
        )
        create_archive(self.archive, {
            "games/test-game/index.html": "ok",
            "games/test-game/poster.jpg": "ok",
        })

        with self.assertRaisesRegex(ValueError, "pehle se maujood"):
            import_submission.import_submission(
                submission_issue(), self.archive, self.root
            )

        self.assertFalse((self.root / "games/test-game").exists())


if __name__ == "__main__":
    unittest.main()
