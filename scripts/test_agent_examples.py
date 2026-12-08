"""Validate Codex agent examples and the portable skills they reference."""

from pathlib import Path
import re
import unittest

try:
    import tomllib
except ModuleNotFoundError:
    tomllib = None

ROOT = Path(__file__).resolve().parents[1]


@unittest.skipIf(tomllib is None, "TOML validation requires Python 3.11 or newer")
class CodexAgentExampleTests(unittest.TestCase):
    def test_example_profiles_reference_public_skills(self) -> None:
        paths = sorted((ROOT / "examples/agents/codex").glob("*.toml"))
        self.assertGreaterEqual(len(paths), 2)
        for path in paths:
            with self.subTest(path=path):
                data = tomllib.loads(path.read_text(encoding="utf-8"))
                self.assertEqual(data["name"], path.stem)
                self.assertTrue(data["description"].strip())
                matches = re.findall(r"\.agents/skills/([a-z-]+)/SKILL\.md", data["developer_instructions"])
                self.assertGreaterEqual(len(matches), 2)
                for name in matches:
                    self.assertTrue((ROOT / "skills" / name / "SKILL.md").is_file())
