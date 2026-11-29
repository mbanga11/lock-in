# Train & Track (web)

A mobile-first tracker for food, lifting, body stats and cardio, hosted on GitHub Pages.

- **Site (this repo, public):** just the page. No personal data lives here.
- **Data (private repo `lock-in-data`):** the page saves each day as JSON through the GitHub API, using a fine-grained token that only has Contents read/write on that one repo. The token is stored in the browser's localStorage and never committed.

## Data layout (in the data repo)

```
data/days/YYYY-MM-DD.json   one file per day
data/foods.json             saved favorite foods
data/targets.json           daily calorie/macro targets (the app and the Sunday review both write it)
data/meals/YYYY-MM-DD.json  weekly meal prep plan, keyed by the Monday it starts
```

## Meal prep

Nutrition → Meal Prep builds a week of home-cooked meals from the built-in recipe library
(breakfasts, lunch/dinner mains, snacks). Lunch and dinner portions scale so each day lands on
the calorie target, so when `data/targets.json` changes, the plan, groceries and prep amounts
rebalance on their own. Mon-Wed is prepped Sunday, Thu-Sun on Wednesday, and recipes from the
last 2 weeks are skipped.

Day file:

```json
{
  "date": "2026-11-30",
  "weight": 189.4, "waist": 38.5, "sleep": 8, "steps": 9200, "water": 3,
  "energy": 7, "soreness": 4, "shoulder": 8,
  "food": [{"name": "Chipotle bowl", "cal": 850, "p": 55, "c": 90, "f": 28, "time": "1:10 PM"}],
  "cardio": [{"type": "Basketball", "min": 75, "note": ""}],
  "lift": {"workout": "Push A", "exercises": [{"name": "Bench press", "target": "4 x 6-8", "sets": [{"w": "135", "r": "8", "d": true}]}]},
  "notes": "",
  "updated": "2026-11-30T21:04:11.000Z"
}
```

A weekly Claude check-in reads `data/days/` every Sunday evening.
