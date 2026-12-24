"""The real website must always reach its API, whatever the server's settings say."""

import pytest

from src.core.config import Settings

HOME = "https://snapconvert.space"


@pytest.mark.parametrize("origins", ["http://localhost:3000", "https://other.example", "", HOME + "/"])
def test_the_real_website_is_always_allowed(origins):
    allowed = Settings(_env_file=None, frontend_origins=origins).origins
    assert allowed.count(HOME) == 1


def test_a_developers_computer_is_not_live():
    assert not Settings(_env_file=None, frontend_origins="http://localhost:3000", render=False).is_live
    assert Settings(_env_file=None, frontend_origins="http://localhost:3000", render=True).is_live
