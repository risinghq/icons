import unittest

from rank_logos import rank


def proof(name):
    return {"id": name, "gates": {"brief": "pass"},
            "scores": dict(fit=3, distinction=3, function=3, hook=3, craft=3)}


class Ranking(unittest.TestCase):
    def test_ties(self):
        first, second, third = map(proof, ("C", "B", "A"))
        first["scores"].update(fit=4, function=2, craft=2)
        rows = rank([second, third, first])["ranking"]
        self.assertEqual([r["id"] for r in rows], ["C", "A", "B"])
        self.assertEqual([r["total"] for r in rows], [60, 60, 60])

    def test_gates(self):
        missed, provisional = proof("A"), proof("B")
        missed["gates"]["print"] = "fail"
        provisional["gates"]["print"] = "pending"
        rows = rank([missed, provisional])
        self.assertEqual(rows["ranking"], [{"id": "B", "total": 60, "pending": ["print"]}])
        self.assertEqual(rows["rejected"], [{"id": "A", "failed": ["print"]}])

    def test_sketch(self):
        row = {"id": "A", "scores": dict(fit=5, distinction=5, hook=5)}
        self.assertEqual(rank([row], sketch=True)["ranking"][0]["total"], 100)

    def test_invalid(self):
        a = proof("A")
        with self.assertRaises(ValueError):
            rank([a, a])
        for invalid in (True, 1.5, 6, 0):
            a["scores"]["fit"] = invalid
            with self.assertRaises(ValueError):
                rank([a])


if __name__ == "__main__":
    unittest.main()
