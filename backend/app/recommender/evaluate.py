"""
evaluate.py

Offline αξιολόγηση και tuning του recommender πάνω στα δεδομένα της βάσης.

Μέθοδος (leave-one-out holdout):
    Για κάθε χρήστη με >= 3 θετικά interactions (booking ή view) κρύβουμε
    τυχαία 2 από αυτά: ένα για VALIDATION και ένα για TEST. Εκπαιδεύουμε το
    μοντέλο με τα υπόλοιπα και ελέγχουμε σε ποια θέση της κατάταξης βγαίνει
    το κρυμμένο event, ανάμεσα σε όλα τα events που ο χρήστης δεν έχει δει.

Μετρικές (για λίστα top-K, όπως τη βλέπει ο χρήστης στο "Για εσένα"):
    HitRate@K  : % χρηστών για τους οποίους το κρυμμένο event είναι στις top-K
    NDCG@K     : όπως το HitRate, αλλά "ανταμείβει" περισσότερο τις ψηλές θέσεις
                 (θέση 1 -> 1.0, θέση 2 -> 0.63, θέση 3 -> 0.5, ...)
    warm HR    : HitRate μόνο για τα κρυμμένα events που έχουν >= 1 interaction
                 στο train. Ένα event χωρίς ΚΑΝΕΝΑ άλλο interaction (cold-start)
                 δεν μπορεί να προταθεί από κανέναν collaborative αλγόριθμο,
                 οπότε το warm HR δείχνει πόσο καλά δουλεύει το BMF εκεί που
                 ΜΠΟΡΕΙ να δουλέψει.

Tuning:
    Random search σε συνδυασμούς υπερπαραμέτρων. Η ΕΠΙΛΟΓΗ γίνεται μόνο με
    το validation set· το test set χρησιμοποιείται μόνο στο τέλος για την
    τελική, αμερόληπτη μέτρηση (αλλιώς θα κάναμε "overfit" στο test).
    Όλα επαναλαμβάνονται σε πολλά τυχαία splits και βγαίνει ο μέσος όρος,
    γιατί με λίγους χρήστες ένα μόνο split έχει πολύ θόρυβο.

Χρήση (από τον φάκελο backend/):
    python -m app.recommender.evaluate            # αξιολόγηση των τωρινών TRAINING_PARAMS
    python -m app.recommender.evaluate --dataset  # ... πάνω στο dataset της εκφώνησης (CSV)
    python -m app.recommender.evaluate --tune     # αναζήτηση καλύτερων υπερπαραμέτρων
    python -m app.recommender.evaluate --tune --trials 60 --splits 5 --k 10
"""

from __future__ import annotations

import argparse
import itertools
import random
import time
from concurrent.futures import ProcessPoolExecutor

import numpy as np

import app.models  # noqa: F401  (κάνει register όλα τα models)
from app.core.database import SessionLocal
from app.models.booking import Booking
from app.models.event import Event
from app.models.views import Views
from app.recommender.dataset import DEFAULT_DATASET_DIR, load_interactions
from app.recommender.bmf import TrainingDivergedError
from app.routers.recommendations import BOOKING_RATING, TRAINING_PARAMS, fit_model


SEARCH_SPACE = {
    "n_factors": [5, 10, 20, 30],
    "n_epochs": [50, 100, 150],
    "lr": [0.02, 0.05, 0.1],
    "reg": [0.01, 0.02, 0.05, 0.1],
    "negatives_per_positive": [1, 3, 5, 8, 12],
    "view_rating": [0.3, 0.5, 0.8, 1.0],
}


# ---------------------------------------------------------------------------
# Δεδομένα
# ---------------------------------------------------------------------------
def load_data():
    """Διαβάζει ΜΙΑ φορά τα interactions από τη βάση (όχι σε κάθε trial)."""
    db = SessionLocal()
    try:
        bookings = {
            (u, e) for u, e in db.query(Booking.userID, Booking.eventID)
            .filter(Booking.status != "CANCELLED").distinct().all()
        }
        views = {(u, e) for u, e in db.query(Views.userID, Views.eventID).distinct().all()}
        published = {e for (e,) in db.query(Event.eventID).filter(Event.status == "PUBLISHED").all()}
    finally:
        db.close()
    catalog = sorted(published | {e for _, e in bookings | views})
    return bookings, views, catalog


def load_dataset(dataset_dir):
    """Το dataset της εκφώνησης: κρατήσεις/επισκέψεις από τα CSV (βλ. dataset.py)."""
    bookings, views, _ = load_interactions(dataset_dir)
    catalog = sorted({e for _, e in bookings | views})
    return bookings, views, catalog


def make_split(bookings, views, seed):
    """Επιστρέφει (train_pairs, val, test) με val/test: {userID: eventID}."""
    rng = random.Random(seed)
    per_user: dict[str, list[str]] = {}
    for u, e in sorted(bookings | views):
        per_user.setdefault(u, []).append(e)

    val, test = {}, {}
    held_out = set()
    for u, events in per_user.items():
        if len(events) < 3:   # κρατάμε >= 1 interaction στο train
            continue
        v, t = rng.sample(events, 2)
        val[u], test[u] = v, t
        held_out |= {(u, v), (u, t)}

    train_pairs = (bookings | views) - held_out
    return train_pairs, val, test


def build_rows(train_pairs, bookings, view_rating):
    # Ίδια λογική με _build_interactions: booking -> 1.0, μόνο view -> view_rating
    # sorted: η σειρά ενός set αλλάζει σε κάθε εκτέλεση (hash randomization),
    # οπότε χωρίς αυτό τα αποτελέσματα δεν θα ήταν αναπαραγώγιμα
    return [(u, e, BOOKING_RATING if (u, e) in bookings else view_rating) for u, e in sorted(train_pairs)]


# ---------------------------------------------------------------------------
# Μετρικές
# ---------------------------------------------------------------------------
def _metrics_from_ranks(ranks, k, warm):
    ranks, warm = np.asarray(ranks), np.asarray(warm, dtype=bool)
    hit = ranks < k
    ndcg = np.where(hit, 1.0 / np.log2(ranks + 2), 0.0)
    return {
        "hr": float(hit.mean()),
        "ndcg": float(ndcg.mean()),
        "hr_warm": float(hit[warm].mean()) if warm.any() else float("nan"),
    }


def _rank_of(scores: np.ndarray, target_idx: int, seen_idx: list[int]) -> int:
    """Θέση (0 = πρώτο) του target ανάμεσα στα events που δεν έχει δει ο χρήστης."""
    scores = scores.copy()
    scores[seen_idx] = -np.inf
    return int(np.sum(scores > scores[target_idx]))


def evaluate_model(model, user_to_idx, event_to_idx, train_seen, train_items, holdout, k):
    ranks = []
    for u, e in holdout.items():
        scores = model.predict_all_items(user_to_idx[u])
        seen = [event_to_idx[x] for x in train_seen[u]]
        ranks.append(_rank_of(scores, event_to_idx[e], seen))
    return _metrics_from_ranks(ranks, k, [e in train_items for e in holdout.values()])


def evaluate_popularity(train_pairs, catalog, train_seen, train_items, holdout, k):
    """Baseline: ίδια κατάταξη για όλους, με βάση πόσοι αλληλεπίδρασαν με κάθε event."""
    event_to_idx = {e: i for i, e in enumerate(catalog)}
    counts = np.zeros(len(catalog))
    for _, e in train_pairs:
        counts[event_to_idx[e]] += 1
    ranks = [
        _rank_of(counts, event_to_idx[e], [event_to_idx[x] for x in train_seen[u]])
        for u, e in holdout.items()
    ]
    return _metrics_from_ranks(ranks, k, [e in train_items for e in holdout.values()])


def evaluate_random(catalog, train_seen, holdout, k):
    # Αναμενόμενο HitRate όταν η κατάταξη είναι τυχαία: K / #υποψηφίων
    return {
        "hr": float(np.mean([min(1.0, k / (len(catalog) - len(train_seen[u]))) for u in holdout])),
        "ndcg": float("nan"),
        "hr_warm": float("nan"),
    }


# ---------------------------------------------------------------------------
# Εκτέλεση
# ---------------------------------------------------------------------------
def _average(metrics):
    return {key: float(np.mean([m[key] for m in metrics])) for key in metrics[0]}


def run_config(params, splits, bookings, catalog, k):
    """Μέσος όρος val/test μετρικών ενός συνδυασμού πάνω σε όλα τα splits."""
    val_m, test_m = [], []
    for train_pairs, val, test, train_seen, train_items in splits:
        rows = build_rows(train_pairs, bookings, params["view_rating"])
        try:
            model, u2i, e2i = fit_model(rows, catalog, params)
        except TrainingDivergedError:
            # Ο συνδυασμός δεν εκπαιδεύεται σταθερά: μετράει ως "αποτυχία",
            # ώστε το tuning να συνεχίσει και να μην τον επιλέξει ποτέ
            failed = {"hr": 0.0, "ndcg": 0.0, "hr_warm": 0.0}
            return failed, failed
        val_m.append(evaluate_model(model, u2i, e2i, train_seen, train_items, val, k))
        test_m.append(evaluate_model(model, u2i, e2i, train_seen, train_items, test, k))
    return _average(val_m), _average(test_m)


# Για το παράλληλο tuning: τα δεδομένα μπαίνουν σε global πριν ξεκινήσουν οι
# διεργασίες, ώστε με fork να τα "κληρονομούν" χωρίς να αντιγράφονται ανά trial
_SHARED = {}


def _run_trial(params):
    d = _SHARED
    return run_config(params, d["splits"], d["bookings"], d["catalog"], d["k"])


def _fmt(m):
    ndcg = "   -  " if np.isnan(m["ndcg"]) else f"{m['ndcg']:.3f}"
    warm = "" if np.isnan(m["hr_warm"]) else f"  warmHR={m['hr_warm']:6.1%}"
    return f"HR={m['hr']:6.1%}  NDCG={ndcg}{warm}"


def _fmt_params(p):
    return ", ".join(f"{k}={v}" for k, v in p.items())


def main():
    parser = argparse.ArgumentParser(description="Offline αξιολόγηση / tuning του recommender")
    parser.add_argument("--tune", action="store_true", help="random search υπερπαραμέτρων")
    parser.add_argument("--trials", type=int, default=40, help="πόσοι συνδυασμοί δοκιμάζονται")
    parser.add_argument("--splits", type=int, default=3, help="πόσα τυχαία holdout splits")
    parser.add_argument("--k", type=int, default=10, help="μέγεθος λίστας προτάσεων (top-K)")
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--jobs", type=int, default=1, help="παράλληλες διεργασίες για το tuning")
    parser.add_argument("--dataset", nargs="?", const=DEFAULT_DATASET_DIR, default=None,
                        help="αξιολόγηση στα CSV του dataset αντί για τη βάση (προαιρετικά φάκελος)")
    args = parser.parse_args()
    k = args.k

    bookings, views, catalog = load_dataset(args.dataset) if args.dataset else load_data()
    splits = []
    for s in range(args.splits):
        train_pairs, val, test = make_split(bookings, views, seed=args.seed + s)
        train_seen: dict[str, set] = {}
        for u, e in train_pairs:
            train_seen.setdefault(u, set()).add(e)
        train_items = {e for _, e in train_pairs}
        splits.append((train_pairs, val, test, train_seen, train_items))

    n_users = len({u for u, _ in bookings | views})
    print(f"Δεδομένα: {n_users} χρήστες, {len(catalog)} events, "
          f"{len(bookings)} bookings, {len(views - bookings)} views χωρίς booking")
    print(f"Holdout: {len(splits[0][2])} χρήστες ανά split, {args.splits} splits, top-{k}\n")

    # Baselines (στο test set)
    pop = _average([evaluate_popularity(tp, catalog, ts, ti, te, k) for tp, _, te, ts, ti in splits])
    rnd = _average([evaluate_random(catalog, ts, te, k) for _, _, te, ts, _ in splits])
    cold = np.mean([np.mean([e not in ti for e in te.values()]) for _, _, te, _, ti in splits])
    print(f"Cold-start: {cold:.0%} των κρυμμένων test events δεν έχουν ΚΑΝΕΝΑ interaction στο train")
    print("Baselines (test):")
    print(f"  Τυχαία σειρά        {_fmt(rnd)}")
    print(f"  Δημοφιλή events     {_fmt(pop)}")

    t0 = time.time()
    cur_val, cur_test = run_config(TRAINING_PARAMS, splits, bookings, catalog, k)
    print(f"  Τωρινό μοντέλο      {_fmt(cur_test)}   (val: {_fmt(cur_val)})")
    print(f"  [{_fmt_params(TRAINING_PARAMS)}]")
    if not args.tune:
        return

    # Random search: τυχαίοι συνδυασμοί από το SEARCH_SPACE (χωρίς επανάληψη)
    all_combos = [
        {**TRAINING_PARAMS, **dict(zip(SEARCH_SPACE, vals))}
        for vals in itertools.product(*SEARCH_SPACE.values())
    ]
    rng = random.Random(args.seed)
    combos = rng.sample(all_combos, min(args.trials, len(all_combos)))
    per_trial = time.time() - t0
    eta = per_trial * len(combos) / max(1, args.jobs) / 60
    print(f"\nTuning: {len(combos)} συνδυασμοί, {args.jobs} παράλληλα (~{eta:.0f} λεπτά)...")

    _SHARED.update(splits=splits, bookings=bookings, catalog=catalog, k=k)
    results = []
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        for i, (params, (val_m, test_m)) in enumerate(zip(combos, pool.map(_run_trial, combos)), 1):
            results.append((val_m, test_m, params))
            print(f"  [{i:2d}/{len(combos)}] val {_fmt(val_m)}  |  {_fmt_params(params)}", flush=True)

    # Επιλογή ΜΟΝΟ με βάση το validation (HR, και NDCG για ισοβαθμίες)
    results.sort(key=lambda r: (r[0]["hr"], r[0]["ndcg"]), reverse=True)
    print("\nTop-5 (ταξινόμηση με validation):")
    for val_m, test_m, params in results[:5]:
        print(f"  val {_fmt(val_m)}  test {_fmt(test_m)}  |  {_fmt_params(params)}")

    best_val, best_test, best = results[0]
    print("\nΣύγκριση στο TEST set:")
    print(f"  Δημοφιλή events     {_fmt(pop)}")
    print(f"  Τωρινό μοντέλο      {_fmt(cur_test)}")
    print(f"  Καλύτερο (tuned)    {_fmt(best_test)}")
    print("\nΓια να εφαρμοστεί, βάλε στο TRAINING_PARAMS του app/routers/recommendations.py:")
    print("TRAINING_PARAMS = {")
    for key, v in best.items():
        print(f'    "{key}": {v!r},')
    print("}")


if __name__ == "__main__":
    main()
