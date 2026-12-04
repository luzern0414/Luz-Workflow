"""Regression cases for handoffs and portable journey flowcharts."""

import copy
import json
import unittest
from pathlib import Path

from journey import InvalidJourney, render_html, validate

ROOT = Path(__file__).resolve().parents[1]


def example(name):
    return json.loads(
        (ROOT / "references" / "journeys" / f"{name}.json").read_text(encoding="utf-8")
    )


class JourneyTests(unittest.TestCase):
    def test_examples_render_offline(self):
        for name in ("acquisition", "repair"):
            doc = example(name)
            validate(doc)
            output = render_html(doc)
            self.assertIn('class="phase-map"', output)
            self.assertNotIn("<script", output)
            self.assertNotIn("<details", output)
            for step in doc["steps"]:
                self.assertIn(f'id="step-{step["id"]}"', output)
                for action in step.get("actions", []):
                    self.assertIn(f'id="action-{action["id"]}"', output)
            if name == "repair":
                self.assertNotIn("小红书", output)

    def test_bad_graphs(self):
        base = example("repair")
        for change in (
            "dangling",
            "orphan",
            "trap",
            "duplicate",
            "missing placement",
            "bad route",
        ):
            doc = copy.deepcopy(base)
            first, last = doc["steps"][0], doc["steps"][-1]
            if change == "dangling":
                first["actions"][0]["to"] = "typo"
            if change == "orphan":
                doc["steps"].append(dict(last, id="orphan", actions=[]))
            if change == "trap":
                first["actions"][0]["to"] = "trap"
                doc["steps"].append(
                    dict(
                        first, id="trap", actions=[dict(first["actions"][0], to="trap")]
                    )
                )
            if change == "duplicate":
                doc["steps"].append(first)
            if change == "missing placement":
                del first["actions"][0]["place"]
            if change == "bad route":
                doc["route"] = [doc["start"], last["id"]]
            with self.subTest(change=change), self.assertRaises(InvalidJourney):
                validate(doc)

    def test_branch_conditions_and_handoffs(self):
        for problem in ("field", "receipt", "scenario", "row"):
            doc = example("repair")
            if problem == "field":
                doc["steps"][0]["actions"][0]["ifField"] = {
                    "ref": "missing.field",
                    "equals": "yes",
                }
            if problem == "receipt":
                doc["steps"][-1]["receiptRequiresAny"] = ["missing"]
            if problem == "scenario":
                doc["scenarios"][0]["actions"].reverse()
            if problem == "row":
                doc["steps"][0]["fromRow"] = "missing"
            with self.subTest(problem=problem), self.assertRaises(InvalidJourney):
                validate(doc)

    def test_user_text_is_data(self):
        doc = example("repair")
        doc["steps"][0]["entry"] = "</script><img src=x onerror=alert(1)>"
        output = render_html(doc)
        self.assertNotIn(doc["steps"][0]["entry"], output)
        self.assertIn("&lt;/script&gt;", output)


if __name__ == "__main__":
    unittest.main()
