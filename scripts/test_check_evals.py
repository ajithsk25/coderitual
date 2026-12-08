"""Regression checks for the deterministic fixture validation boundary."""

from pathlib import Path
import tempfile
import unittest

from check_evals import check_fixture, check_skill, ROOT


class EvaluationValidationTests(unittest.TestCase):
    def test_current_catalog(self) -> None:
        for skill in (ROOT / "skills").glob("*/SKILL.md"):
            with self.subTest(skill=skill.parent.name):
                check_skill(skill.parent.name)

    def test_missing_and_external_fixtures(self) -> None:
        with tempfile.TemporaryDirectory() as workspace:
            parent = Path(workspace).resolve()
            folder = parent / "cases"
            folder.mkdir()
            (parent / "external").touch()
            (folder / "link").symlink_to(parent / "external")
            for name in ("missing", "../external", "link"):
                with self.subTest(name=name), self.assertRaises(ValueError):
                    check_fixture(folder, name)

    def test_contained_fixture(self) -> None:
        with tempfile.TemporaryDirectory() as workspace:
            folder = Path(workspace).resolve()
            (folder / "fixture").touch()
            check_fixture(folder, "fixture")
