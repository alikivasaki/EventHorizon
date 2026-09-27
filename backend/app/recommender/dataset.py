from __future__ import annotations

import csv
import os

DEFAULT_DATASET_DIR = os.path.join(
    os.path.dirname(__file__), "..", "..", "..", "..", "dataset", "rel_event_csvs"
)


def load_interactions(dataset_dir: str = DEFAULT_DATASET_DIR):
    """Επιστρέφει (bookings, views, explicit_negatives), σύνολα από (user, event).
    Τα IDs είναι strings, όπως στη βάση."""
    bookings, views, negatives = set(), set(), set()

    with open(os.path.join(dataset_dir, "event_attendees.csv"), newline="") as f:
        for row in csv.DictReader(f):
            user, event, status = row["user_id"], row["event"], row["status"]
            if not user:
                continue
            if status == "yes":
                bookings.add((user, event))
            elif status == "maybe":
                views.add((user, event))
            elif status == "no":
                negatives.add((user, event))

    with open(os.path.join(dataset_dir, "event_interest.csv"), newline="") as f:
        for row in csv.DictReader(f):
            pair = (row["user"], row["event"])
            if row["not_interested"] == "1":
                negatives.add(pair)
            else:
                views.add(pair)

    views -= bookings        # ένα ζευγάρι μετράει μία φορά, ως το ισχυρότερο σήμα
    negatives -= bookings | views
    return bookings, views, negatives
