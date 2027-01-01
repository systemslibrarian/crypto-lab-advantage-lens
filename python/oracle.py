"""Public constructor."""

from labkit.game import DistinguishGame


def create_game(exercise="pure-pair", random_bytes=None):
    """Create one fresh game: the challenger prepares one of two states."""
    return DistinguishGame(exercise) if random_bytes is None else DistinguishGame(exercise, random_bytes)


__all__ = ["create_game"]
