"""Filter rules for the openFDA pet-product parser. Run: python -m pytest -q pipeline/registers/test_openfda_enforcement.py"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from parse_openfda_enforcement import classify  # noqa: E402


def test_pet_products_are_kept():
    assert classify("FRESHPET SELECT GRAIN FREE SMALL - REFRIGERATED DOG FOOD - 1LB") == "kept: pet product"
    assert classify("Chicken jerky treats for dogs, 12 oz") == "kept: pet product"


def test_false_matches_are_excluded():
    assert classify("Diet Dr. Pepper, 8 x 12 fl. oz. PET bottle") == "excluded: non-pet phrase"
    assert classify("Chili Cheese Dog on a Whole Grain Bun") == "excluded: non-pet phrase"
    assert classify("Hot Dog Buns, Bosket Bread brand") == "excluded: non-pet phrase"


def test_firm_names_go_to_review():
    assert classify("Organic Carrots, Brand Primal Pet Food Inc, Net Wt 50 lb").startswith("review")


def test_pet_product_beside_a_false_phrase_is_kept():
    assert classify("Dog food sampler packed with a PET bottle of water") == "kept: pet product"
