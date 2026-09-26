import threading
from datetime import datetime, timezone
from typing import Dict, List, Optional

import numpy as np
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..core.database import SessionLocal
from ..dependencies import get_db, get_current_user, require_admin
from ..models.user import User
from ..models.event import Event
from ..models.booking import Booking
from ..models.views import Views
from ..recommender.bmf import BiasedMatrixFactorization, TrainingDivergedError
from .events import EventOut, _with_media  # ίδιο response schema (με φωτογραφίες) με τα events endpoints


router = APIRouter(tags=["recommendations"])

BOOKING_RATING = 1.0
DEFAULT_TOP_N = 10
NEGATIVE_RATING = 0.0
MIN_INTERACTIONS_TO_TRAIN = 5  # κάτω από αυτό, δεν έχει νόημα MF
RETRAIN_INTERVAL_SECONDS = 10 * 60  # περιοδικό retrain στο background

# Υπερπαράμετροι του recommender. Επιλέχθηκαν με tuning πάνω στο dataset της
# εκφώνησης (`python -m app.recommender.evaluate --dataset --tune ...`):
# επιλογή με validation set, μέτρηση σε ξεχωριστό test set.
# Αποτέλεσμα στο dataset (5 splits, test): HitRate@10 = 26.1% (39.3% στα events
# που έχουν ιστορικό), έναντι 10.5% των "δημοφιλών events" και 0.1% της τύχης.
TRAINING_PARAMS = {
    "n_factors": 64,               # διαστάσεις των latent vectors P/Q
    "n_epochs": 100,               # περάσματα SGD πάνω στα δεδομένα
    "lr": 0.1,                     # learning rate του SGD
    "reg": 0.01,                   # L2 regularization
    "negatives_per_positive": 15,  # "αρνητικά" events ανά θετικό interaction
    "view_rating": 1.0,            # rating ενός view χωρίς booking (booking = 1.0)
    "batch_size": 256,             # δείγματα ανά ενημέρωση του mini-batch SGD
}


class _ModelState:
    def __init__(self):
        self.lock = threading.Lock()
        # Ξεχωριστό lock ώστε να μην τρέχουν ταυτόχρονα δύο trainings
        # (π.χ. periodic thread + admin endpoint). Το `lock` κρατιέται μόνο
        # για το swap του μοντέλου, άρα τα requests δεν περιμένουν το training.
        self.train_lock = threading.Lock()
        self.model: Optional[BiasedMatrixFactorization] = None
        self.user_to_idx: Dict[str, int] = {}
        self.idx_to_event: Dict[int, str] = {}
        self.trained_at: Optional[datetime] = None
        self.n_interactions: int = 0


_state = _ModelState()


def _build_interactions(db: Session, view_rating: float = TRAINING_PARAMS["view_rating"]):
    booking_rows = (
        db.query(Booking.userID, Booking.eventID)
        .filter(Booking.status != "CANCELLED")
        .distinct()
        .all()
    )
    view_rows = db.query(Views.userID, Views.eventID).distinct().all()

    booking_pairs = {(u, e) for u, e in booking_rows if u and e}
    view_pairs = {(u, e) for u, e in view_rows if u and e}

    rows = [(u, e, BOOKING_RATING) for (u, e) in booking_pairs]
    rows += [(u, e, view_rating) for (u, e) in (view_pairs - booking_pairs)]
    return rows


def _make_negative_sampler(users, items, n_items, negatives_per_positive):
    """Επιστρέφει συνάρτηση που σε κάθε epoch διαλέγει, για κάθε θετικό
    interaction του χρήστη, `negatives_per_positive` τυχαία events που ΔΕΝ
    έχει δει/κλείσει, με rating 0.

    Χωρίς αυτό όλα τα ratings είναι θετικά (1.0 / view_rating), οπότε το
    μοντέλο μαθαίνει απλώς να προβλέπει ~1 για όλα και δεν ξεχωρίζει τις
    προτιμήσεις κάθε χρήστη (implicit feedback: "δεν αλληλεπίδρασε" ≈
    "μάλλον δεν ενδιαφέρεται")."""
    # Κάθε ζευγάρι (user, item) κωδικοποιείται σε έναν ακέραιο, ώστε ο έλεγχος
    # "είναι θετικό;" να γίνεται διανυσματικά με np.isin
    pos_keys = np.unique(users.astype(np.int64) * n_items + items)
    neg_users = np.repeat(users, negatives_per_positive)

    def sample(rng):
        neg_items = rng.integers(0, n_items, size=len(neg_users))
        # Όσα έπεσαν πάνω σε θετικά ξαναδιαλέγονται (είναι λίγα, αφού τα
        # δεδομένα είναι αραιά)· ό,τι μείνει μετά από 5 γύρους πετιέται
        for _ in range(5):
            clash = np.isin(neg_users.astype(np.int64) * n_items + neg_items, pos_keys)
            if not clash.any():
                break
            neg_items[clash] = rng.integers(0, n_items, size=int(clash.sum()))
        keep = ~np.isin(neg_users.astype(np.int64) * n_items + neg_items, pos_keys)
        return neg_users[keep], neg_items[keep], np.full(int(keep.sum()), NEGATIVE_RATING)

    return sample


def fit_model(rows, event_ids, params: dict, seed: int = 42):
    """Εκπαιδεύει ένα BMF πάνω σε θετικά interactions (user, event, rating).
    Κοινό για τον server (train_model) και το offline evaluation (evaluate.py),
    ώστε να αξιολογείται ακριβώς ο ίδιος κώδικας που τρέχει στην παραγωγή.
    Επιστρέφει (model, user_to_idx, event_to_idx)."""
    user_ids = sorted({u for u, _, _ in rows})
    user_to_idx = {uid: idx for idx, uid in enumerate(user_ids)}
    event_to_idx = {eid: idx for idx, eid in enumerate(event_ids)}

    users = np.array([user_to_idx[u] for u, _, _ in rows])
    items = np.array([event_to_idx[e] for _, e, _ in rows])
    ratings = np.array([r for _, _, r in rows], dtype=np.float64)

    model = BiasedMatrixFactorization(
        n_users=len(user_to_idx), n_items=len(event_to_idx),
        n_factors=params["n_factors"], seed=seed,
    )
    model.fit(
        (users, items, ratings),
        n_epochs=params["n_epochs"], lr=params["lr"], reg=params["reg"],
        batch_size=params["batch_size"], seed=seed, verbose=False,
        negative_sampler=_make_negative_sampler(
            users, items, len(event_to_idx), params["negatives_per_positive"],
        ),
    )
    return model, user_to_idx, event_to_idx


def train_model(db: Session) -> dict:
    # Καλείται στο startup, περιοδικά από το background thread και από το
    # POST /admin/recommendations/retrain.
    with _state.train_lock:
        return _train_model_locked(db)


def _train_model_locked(db: Session) -> dict:
    rows = _build_interactions(db)

    if len(rows) < MIN_INTERACTIONS_TO_TRAIN:
        with _state.lock:
            _state.model = None
            _state.user_to_idx = {}
            _state.idx_to_event = {}
            _state.trained_at = datetime.now(timezone.utc)
            _state.n_interactions = len(rows)
        return {
            "trained": False,
            "reason": f"not enough interactions ({len(rows)} < {MIN_INTERACTIONS_TO_TRAIN})",
            "n_interactions": len(rows),
        }

    # Ο κατάλογος items περιλαμβάνει ΟΛΑ τα published events (όχι μόνο όσα
    # έχουν interactions), ώστε να μπορούν να δειγματιστούν ως αρνητικά.
    published_ids = {e for (e,) in db.query(Event.eventID).filter(Event.status == "PUBLISHED").all()}
    event_ids = sorted({e for _, e, _ in rows} | published_ids)
    n_positive = len(rows)
    try:
        model, user_to_idx, event_to_idx = fit_model(rows, event_ids, TRAINING_PARAMS)
    except TrainingDivergedError as exc:
        # Το προηγούμενο μοντέλο (αν υπάρχει) μένει ως έχει και συνεχίζει να
        # εξυπηρετεί τα requests· απλώς δεν αντικαθίσταται από ένα χαλασμένο.
        print(f"[recommendations] {exc}")
        return {"trained": False, "reason": str(exc), "n_interactions": n_positive}

    with _state.lock:
        _state.model = model
        _state.user_to_idx = user_to_idx
        _state.idx_to_event = {idx: eid for eid, idx in event_to_idx.items()}
        _state.trained_at = datetime.now(timezone.utc)
        _state.n_interactions = n_positive

    return {
        "trained": True,
        "n_users": len(user_to_idx),
        "n_events": len(event_to_idx),
        "n_interactions": n_positive,
    }


def _run_periodic_training(stop_event: threading.Event) -> None:
    """Background loop: εκπαιδεύει αμέσως και μετά κάθε RETRAIN_INTERVAL_SECONDS.
    Ανοίγει δικό του DB session κάθε φορά (τα sessions δεν μοιράζονται μεταξύ threads)."""
    while not stop_event.is_set():
        db = SessionLocal()
        try:
            train_model(db)
        except Exception as exc:  # ένα αποτυχημένο training δεν πρέπει να "σκοτώσει" το thread
            print(f"[recommendations] training failed: {exc!r}")
        finally:
            db.close()
        stop_event.wait(RETRAIN_INTERVAL_SECONDS)


def start_background_training() -> threading.Event:
    """Καλείται από το lifespan του app. Επιστρέφει το Event που το σταματάει."""
    stop_event = threading.Event()
    threading.Thread(
        target=_run_periodic_training, args=(stop_event,),
        name="recommender-training", daemon=True,
    ).start()
    return stop_event


def _upcoming_published(query):
    # Μόνο published events που δεν έχουν ήδη ξεκινήσει (ή δεν έχουν ημερομηνία)
    return query.filter(
        Event.status == "PUBLISHED",
        (Event.startDateTime.is_(None)) | (Event.startDateTime >= datetime.now()),
    )


def _fallback_popular_events(db: Session, top_n: int, exclude: set) -> List[Event]:
    query = (
        _upcoming_published(
            db.query(Event, func.count(Booking.bookingID).label("cnt"))
            .outerjoin(
                Booking,
                (Booking.eventID == Event.eventID) & (Booking.status != "CANCELLED"),
            )
        )
        .group_by(Event.eventID)
        .order_by(func.count(Booking.bookingID).desc())
    )
    results = [e for e, _ in query.limit(top_n + len(exclude)).all()]
    return [e for e in results if e.eventID not in exclude][:top_n]


class RetrainOut(BaseModel):
    trained: bool
    n_users: Optional[int] = None
    n_events: Optional[int] = None
    n_interactions: int
    reason: Optional[str] = None


@router.post("/admin/recommendations/retrain", response_model=RetrainOut)
def retrain_recommendations(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return train_model(db)


@router.get("/recommendations", response_model=List[EventOut])
def get_recommendations(
    top_n: int = Query(DEFAULT_TOP_N, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    with _state.lock:
        model = _state.model
        user_to_idx = _state.user_to_idx
        idx_to_event = _state.idx_to_event

    booked = {e for (e,) in db.query(Booking.eventID).filter(Booking.userID == current_user.userID).all()}
    viewed = {e for (e,) in db.query(Views.eventID).filter(Views.userID == current_user.userID).all()}
    seen = booked | viewed

    # Δεν έχει εκπαιδευτεί ποτέ μοντέλο, ή αυτός ο χρήστης δεν έχει καθόλου
    # booking/view ιστορικό -> cold-start fallback σε δημοφιλή events
    if model is None or current_user.userID not in user_to_idx:
        return _with_media(_fallback_popular_events(db, top_n, exclude=seen), db)

    user_idx = user_to_idx[current_user.userID]
    scores = model.predict_all_items(user_idx)
    ranked = np.argsort(-scores)

    # Κρατάμε ΟΛΗ τη σειρά (όχι μόνο τα top_n), γιατί μερικά υψηλά
    # ranked events μπορεί να έχουν ήδη περάσει ή να μην είναι πλέον published
    # και θέλουμε τα επόμενα καλύτερα του μοντέλου, όχι αμέσως fallback.
    # Τα διαθέσιμα (μελλοντικά, published) events τα φέρνουμε με ένα απλό query
    # χωρίς τεράστιο IN (...) με όλα τα ranked IDs (χιλιάδες με το dataset).
    available = {e for (e,) in _upcoming_published(db.query(Event.eventID)).all()}
    top_ids = []
    for idx in ranked:
        eid = idx_to_event[int(idx)]
        if eid in available and eid not in seen:
            top_ids.append(eid)
            if len(top_ids) >= top_n:
                break

    by_id = {e.eventID: e for e in db.query(Event).filter(Event.eventID.in_(top_ids)).all()}
    events = [by_id[eid] for eid in top_ids if eid in by_id]

    # Αν το μοντέλο δεν έχει αρκετά υποψήφια (π.χ. events που δημιουργήθηκαν
    # μετά το τελευταίο training), γεμίζουμε τη διαφορά με fallback
    if len(events) < top_n:
        already = {e.eventID for e in events}
        events += _fallback_popular_events(db, top_n - len(events), exclude=seen | already)

    return _with_media(events, db)