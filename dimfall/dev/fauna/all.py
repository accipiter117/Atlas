"""Every creature, by the name the game calls it."""
import hunters
BEASTS = {'stalk': hunters.stalk}
for n in ('husk', 'hang'):
    if hasattr(hunters, n): BEASTS[n] = getattr(hunters, n)
