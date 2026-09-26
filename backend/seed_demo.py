"""
seed_demo.py

Γεμίζει τη βάση με demo δεδομένα (organizers, events, ticket types, χρήστες,
views, bookings) ώστε να έχει νόημα ο recommender. ΔΕΝ πειράζει τα υπάρχοντα
δεδομένα: όλοι οι demo χρήστες έχουν username που ξεκινά με "demo_".

Κάθε demo χρήστης έχει 1-2 "γούστα" (π.χ. τζαζ + θέατρο) και μια πόλη, και
τα views/bookings του ακολουθούν κυρίως αυτά τα γούστα (με λίγο θόρυβο),
ώστε να υπάρχει πραγματικό μοτίβο για να μάθει το Matrix Factorization.

Χρήση (από τον φάκελο backend/):
    python seed_demo.py            # προσθέτει τα demo δεδομένα
    python seed_demo.py --reset    # σβήνει ΜΟΝΟ τα demo δεδομένα και τα ξαναφτιάχνει
    python seed_demo.py --delete   # σβήνει ΜΟΝΟ τα demo δεδομένα

Όλοι οι demo χρήστες έχουν κωδικό: demo1234
"""

import argparse
import random
import uuid
from datetime import datetime, timedelta

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import User, Event, Category, EventCategory, TicketType
from app.models.booking import Booking
from app.models.ticket import Ticket
from app.models.views import Views
from app.models.eventMedia import EventMedia
from app.models.messages import Message


DEMO_PREFIX = "demo_"
DEMO_PASSWORD = "demo1234"
N_PARTICIPANTS = 80
SEED = 7

rng = random.Random(SEED)


# ---------------------------------------------------------------------------
# "Γούστα": ομάδες events που αρέσουν σε παρόμοιους χρήστες
# ---------------------------------------------------------------------------
GROUPS = {
    "jazz": {
        "category": "Μουσική", "eventType": "Συναυλία", "image": "/images/events/jazz-night.svg",
        "price": (12, 25), "capacity": (80, 250),
        "titles": [
            "Blue Note Βραδιά", "Jazz Standards Live", "Swing Orchestra", "Latin Jazz Fiesta",
            "Piano Trio Sessions", "Blues Brothers Tribute", "Bossa Nova κάτω από τα αστέρια",
            "Big Band Night", "Vocal Jazz Ensemble", "Late Night Jam Session",
        ],
        "desc": "Ζωντανή jazz μουσική σε ατμοσφαιρικό χώρο, με κορυφαίους μουσικούς της σκηνής.",
    },
    "rock": {
        "category": "Μουσική", "eventType": "Φεστιβάλ", "image": "/images/events/indie-rock-festival.svg",
        "price": (18, 45), "capacity": (300, 1500),
        "titles": [
            "Rockwave Warm-Up", "Indie Nights Vol. 3", "Garage Rock Party", "Punk's Not Dead Fest",
            "Alternative Sounds", "Heavy Riffs Live", "Post-Rock Ταξίδια", "Stoner Rock Βραδιά",
            "Local Bands Showcase", "Unplugged Rock Session",
        ],
        "desc": "Δυνατές κιθάρες και ζωντανή ενέργεια με μπάντες από την ελληνική και διεθνή σκηνή.",
    },
    "theatre": {
        "category": "Θέατρο", "eventType": "Θεατρική παράσταση", "image": "/images/events/theatre.svg",
        "price": (14, 30), "capacity": (100, 400),
        "titles": [
            "Ο Βυσσινόκηπος", "Αντιγόνη", "Ο Γλάρος", "Ο Θείος Βάνιας", "Λυσιστράτη",
            "Βρυκόλακες", "Ο Άμλετ", "Ένας Ταξιδιώτης", "Η Κωμωδία των Παρεξηγήσεων", "Το Κουκλόσπιτο",
        ],
        "desc": "Μια νέα σκηνοθετική ματιά σε ένα κλασικό έργο, με εξαιρετικό θίασο.",
    },
    "comedy": {
        "category": "Stand-Up Comedy", "eventType": "Stand-Up", "image": "/images/events/stand-up.svg",
        "price": (10, 20), "capacity": (80, 300),
        "titles": [
            "Open Mic Βραδιά", "Γέλια στο Υπόγειο", "Stand-Up Marathon", "Comedy Club Live",
            "Improv Show", "Αυτοσαρκασμός Live", "Νέα Πρόσωπα της Κωμωδίας", "Roast Night",
            "Κωμωδία στα Γρήγορα", "Late Laughs",
        ],
        "desc": "Stand-up κωμωδία από καταξιωμένους και νέους κωμικούς. Για ενήλικο κοινό.",
    },
    "cinema": {
        "category": "Κινηματογράφος", "eventType": "Προβολή", "image": "/images/events/open-air-cinema.svg",
        "price": (6, 10), "capacity": (100, 300),
        "titles": [
            "Αφιέρωμα στον Κιούμπρικ", "Film Noir Βραδιά", "Ελληνικό Σινεμά του '60",
            "Sci-Fi Κλασικά", "Μικρού Μήκους Φεστιβάλ", "Anime Night", "Χίτσκοκ στο Θερινό",
            "Ντοκιμαντέρ Εβδομάδα", "Cult Movies Marathon", "Βουβός Κινηματογράφος με Live Μουσική",
        ],
        "desc": "Προβολή ταινιών σε ειδικά διαμορφωμένο χώρο, με σύντομη εισαγωγή πριν την έναρξη.",
    },
}

# Αντιστοίχιση των υπαρχόντων (μη demo) events σε ομάδες μέσω του eventType,
# ώστε οι demo χρήστες να αλληλεπιδρούν και με αυτά.
EXISTING_EVENTTYPE_TO_GROUP = {
    "Συναυλία": "jazz", "Φεστιβάλ": "rock", "Θεατρική παράσταση": "theatre",
    "Stand-Up": "comedy", "Προβολή": "cinema",
}

CITIES = {
    "Αθήνα": [
        ("Αίθουσα Γκάζι", "Περσεφόνης 30", 37.9785, 23.7127),
        ("Θέατρο Εξαρχείων", "Θεμιστοκλέους 69", 37.9869, 23.7334),
        ("Κέντρο Τεχνών Ψυρρή", "Αισχύλου 12", 37.9781, 23.7236),
        ("Θερινός Κήπος Πλάκας", "Κυδαθηναίων 7", 37.9722, 23.7310),
    ],
    "Θεσσαλονίκη": [
        ("Αποθήκη Λιμανιού", "Λιμάνι Θεσσαλονίκης", 40.6346, 22.9330),
        ("Θέατρο Λαδάδικα", "Κατούνη 8", 40.6360, 22.9380),
        ("Αίθουσα Ροτόντα", "Φιλίππου 40", 40.6329, 22.9519),
    ],
    "Πάτρα": [
        ("Πολυχώρος Πάτρας", "Γούναρη 50", 38.2466, 21.7346),
        ("Αίθουσα Αγίου Νικολάου", "Αγίου Νικολάου 15", 38.2480, 21.7350),
    ],
    "Ηράκλειο": [
        ("Πολιτιστικό Κέντρο Ηρακλείου", "Λεωφ. Ανδρόγεω 2", 35.3387, 25.1442),
        ("Αίθουσα Λιμανιού Ηρακλείου", "25ης Αυγούστου 20", 35.3410, 25.1350),
    ],
}
CITY_WEIGHTS = {"Αθήνα": 0.5, "Θεσσαλονίκη": 0.25, "Πάτρα": 0.13, "Ηράκλειο": 0.12}

FIRST_NAMES = [
    "Γιώργος", "Μαρία", "Νίκος", "Ελένη", "Κώστας", "Κατερίνα", "Δημήτρης", "Σοφία",
    "Γιάννης", "Αναστασία", "Παναγιώτης", "Δέσποινα", "Χρήστος", "Ιωάννα", "Αλέξανδρος",
    "Βασιλική", "Θοδωρής", "Χριστίνα", "Μιχάλης", "Αγγελική", "Σταύρος", "Φωτεινή",
]
SURNAMES = [
    "Παπαδόπουλος", "Νικολάου", "Γεωργίου", "Οικονόμου", "Αντωνίου", "Δημητρίου",
    "Ιωάννου", "Κωνσταντίνου", "Μιχαηλίδης", "Αλεξίου", "Βασιλείου", "Χριστοδούλου",
]


def _pick_city() -> str:
    return rng.choices(list(CITY_WEIGHTS), weights=list(CITY_WEIGHTS.values()))[0]


def _demo_user(username: str, hashed: str, city: str) -> User:
    return User(
        userID=str(uuid.uuid4()),
        username=username,
        hashed_password=hashed,
        name=rng.choice(FIRST_NAMES),
        surname=rng.choice(SURNAMES),
        email=f"{username}@example.com",
        phone=f"+3069{rng.randint(10000000, 99999999)}",
        address="Demo 1",
        city=city,
        country="Ελλάδα",
        latitude=CITIES[city][0][2],
        longtitude=CITIES[city][0][3],
        vat=str(rng.randint(100000000, 999999999)),
        isAdmin=False,
        onBoarding_status="APPROVED",
    )


# ---------------------------------------------------------------------------
# Διαγραφή demo δεδομένων (και ό,τι εξαρτάται από αυτά)
# ---------------------------------------------------------------------------
def delete_demo(db) -> None:
    demo_user_ids = [u for (u,) in db.query(User.userID).filter(User.username.like(f"{DEMO_PREFIX}%")).all()]
    if not demo_user_ids:
        print("Δεν υπάρχουν demo δεδομένα.")
        return
    demo_event_ids = [e for (e,) in db.query(Event.eventID).filter(Event.organizerID.in_(demo_user_ids)).all()]

    # Bookings που θα σβηστούν: των demo χρηστών + (οποιουδήποτε) στα demo events
    bookings = db.query(Booking).filter(
        Booking.userID.in_(demo_user_ids) | Booking.eventID.in_(demo_event_ids or [""])
    ).all()
    booking_ids = [b.bookingID for b in bookings]

    # Επιστροφή των εισιτηρίων στη διαθεσιμότητα (έχει σημασία για τα ΜΗ demo events)
    if booking_ids:
        for ticket in db.query(Ticket).filter(Ticket.bookingID.in_(booking_ids)).all():
            tt = db.query(TicketType).filter(TicketType.ticketTypeID == ticket.ticketTypeID).first()
            if tt and tt.eventID not in demo_event_ids and tt.available is not None:
                tt.available += 1
        db.query(Ticket).filter(Ticket.bookingID.in_(booking_ids)).delete(synchronize_session=False)
        db.query(Booking).filter(Booking.bookingID.in_(booking_ids)).delete(synchronize_session=False)

    db.query(Views).filter(
        Views.userID.in_(demo_user_ids) | Views.eventID.in_(demo_event_ids or [""])
    ).delete(synchronize_session=False)
    db.query(Message).filter(
        Message.from_userID.in_(demo_user_ids) | Message.to_userID.in_(demo_user_ids)
        | Message.eventID.in_(demo_event_ids or [""])
    ).delete(synchronize_session=False)

    if demo_event_ids:
        db.query(TicketType).filter(TicketType.eventID.in_(demo_event_ids)).delete(synchronize_session=False)
        db.query(EventCategory).filter(EventCategory.eventID.in_(demo_event_ids)).delete(synchronize_session=False)
        db.query(EventMedia).filter(EventMedia.eventID.in_(demo_event_ids)).delete(synchronize_session=False)
        db.query(Event).filter(Event.eventID.in_(demo_event_ids)).delete(synchronize_session=False)

    db.query(User).filter(User.userID.in_(demo_user_ids)).delete(synchronize_session=False)
    db.commit()
    print(f"Σβήστηκαν {len(demo_user_ids)} demo χρήστες, {len(demo_event_ids)} events, {len(booking_ids)} bookings.")


# ---------------------------------------------------------------------------
# Δημιουργία
# ---------------------------------------------------------------------------
def _get_or_create_category(db, name: str) -> Category:
    cat = db.query(Category).filter(Category.name == name).first()
    if not cat:
        cat = Category(categoryID=str(uuid.uuid4()), name=name)
        db.add(cat)
        db.flush()
    return cat


def _make_event(db, group_key, title, organizer, start, status, categories):
    g = GROUPS[group_key]
    city = _pick_city()
    venue, address, lat, lng = rng.choice(CITIES[city])
    capacity = rng.randrange(g["capacity"][0], g["capacity"][1] + 1, 10)
    event = Event(
        eventID=str(uuid.uuid4()),
        organizerID=organizer.userID,
        title=title,
        eventType=g["eventType"],
        venue=venue,
        address=address,
        city=city,
        country="Ελλάδα",
        latitude=lat + rng.uniform(-0.002, 0.002),
        longitude=lng + rng.uniform(-0.002, 0.002),
        startDateTime=start,
        endDateTime=start + timedelta(hours=rng.choice([2, 2.5, 3, 5])),
        capacity=capacity,
        status=status,
        description=g["desc"],
    )
    db.add(event)
    db.add(EventCategory(eventID=event.eventID, categoryID=categories[g["category"]].categoryID))
    db.add(EventMedia(mediaID=str(uuid.uuid4()), eventID=event.eventID, url=g["image"], position=0))

    price = rng.randint(*g["price"])
    main_qty = int(capacity * 0.75)
    ticket_types = [
        TicketType(ticketTypeID=str(uuid.uuid4()), eventID=event.eventID, name="Κανονικό",
                   price=float(price), quantity=main_qty, available=main_qty),
        TicketType(ticketTypeID=str(uuid.uuid4()), eventID=event.eventID, name="Φοιτητικό",
                   price=float(round(price * 0.7)), quantity=capacity - main_qty,
                   available=capacity - main_qty),
    ]
    db.add_all(ticket_types)
    return event, ticket_types


def seed(db) -> None:
    if db.query(User).filter(User.username.like(f"{DEMO_PREFIX}%")).first():
        print("Υπάρχουν ήδη demo δεδομένα. Τρέξε με --reset για να ξαναφτιαχτούν.")
        return

    now = datetime.now().replace(second=0, microsecond=0)
    hashed = hash_password(DEMO_PASSWORD)  # ένα hash για όλους (το bcrypt είναι σκόπιμα αργό)
    categories = {g["category"]: _get_or_create_category(db, g["category"]) for g in GROUPS.values()}

    # Organizers
    organizers = []
    for i in range(1, 7):
        org = _demo_user(f"{DEMO_PREFIX}org{i}", hashed, _pick_city())
        organizers.append(org)
    db.add_all(organizers)
    db.flush()

    # Events: ανά ομάδα 8 μελλοντικά + 2 παρελθοντικά (τα παλιά δεν προτείνονται,
    # αλλά τα bookings σε αυτά είναι χρήσιμο σήμα για τα γούστα του χρήστη)
    # + λίγα DRAFT/CANCELLED για να φαίνεται ότι φιλτράρονται.
    events_by_group = {k: [] for k in GROUPS}   # (event, ticket_types)
    for key, g in GROUPS.items():
        titles = g["titles"][:]
        rng.shuffle(titles)
        for j, title in enumerate(titles):
            if j < 8:
                start = now + timedelta(days=rng.randint(3, 90))
            else:
                start = now - timedelta(days=rng.randint(5, 60))
            start = start.replace(hour=rng.choice([19, 20, 21]), minute=rng.choice([0, 30]))
            status = "PUBLISHED"
            if j == 0 and key in ("rock", "theatre"):
                status = "DRAFT"
            elif j == 1 and key == "comedy":
                status = "CANCELLED"
            ev, tts = _make_event(db, key, title, rng.choice(organizers), start, status, categories)
            if status == "PUBLISHED":
                events_by_group[key].append((ev, tts))
    db.flush()

    # Υπάρχοντα events (μη demo) μπαίνουν κι αυτά στις ομάδες
    for ev in db.query(Event).filter(Event.status == "PUBLISHED").all():
        key = EXISTING_EVENTTYPE_TO_GROUP.get(ev.eventType)
        if key and all(ev.eventID != e.eventID for e, _ in events_by_group[key]):
            tts = db.query(TicketType).filter(TicketType.eventID == ev.eventID).all()
            if tts:
                events_by_group[key].append((ev, tts))

    # Participants με γούστα
    group_keys = list(GROUPS)
    n_views = n_bookings = 0
    taste_log = {}
    for i in range(1, N_PARTICIPANTS + 1):
        city = _pick_city()
        user = _demo_user(f"{DEMO_PREFIX}user{i:02d}", hashed, city)
        db.add(user)
        db.flush()

        tastes = [rng.choice(group_keys)]
        if rng.random() < 0.4:
            tastes.append(rng.choice([k for k in group_keys if k != tastes[0]]))
        taste_log[user.username] = tastes

        liked_pool = [et for k in tastes for et in events_by_group[k]]
        other_pool = [et for k in group_keys if k not in tastes for et in events_by_group[k]]

        # Views: ~80% από τα γούστα του (με προτίμηση στην πόλη του), ~20% τυχαία
        viewed = {}
        for _ in range(rng.randint(5, 12)):
            if rng.random() < 0.8:
                local = [et for et in liked_pool if et[0].city == city]
                pool = local if local and rng.random() < 0.6 else liked_pool
            else:
                pool = other_pool
            ev, tts = rng.choice(pool)
            viewed[ev.eventID] = (ev, tts)
            for _ in range(rng.choice([1, 1, 1, 2, 3])):   # μερικοί ξαναβλέπουν το ίδιο event
                db.add(Views(viewID=str(uuid.uuid4()), userID=user.userID, eventID=ev.eventID))
                n_views += 1

        # Bookings: κυρίως σε events που είδε και ταιριάζουν στα γούστα του
        for ev, tts in viewed.values():
            in_taste = any(ev.eventID == e.eventID for e, _ in liked_pool)
            if rng.random() >= (0.45 if in_taste else 0.05):
                continue
            tt = rng.choice(tts)
            qty = rng.choice([1, 1, 2, 2, 3, 4])
            if tt.available is None or tt.available < qty:
                continue
            latest = min(now, ev.startDateTime - timedelta(days=1))
            booking = Booking(
                bookingID=str(uuid.uuid4()),
                userID=user.userID,
                eventID=ev.eventID,
                time=latest - timedelta(days=rng.randint(0, 30), minutes=rng.randint(0, 600)),
                status="CANCELLED" if rng.random() < 0.08 else "CONFIRMED",
                totalCost=tt.price * qty,
            )
            db.add(booking)
            if booking.status == "CONFIRMED":
                tt.available -= qty
                for _ in range(qty):
                    db.add(Ticket(ticketID=str(uuid.uuid4()), ticketTypeID=tt.ticketTypeID,
                                  bookingID=booking.bookingID))
            n_bookings += 1

    db.commit()
    n_events = sum(len(v) for v in events_by_group.values())
    print(f"Δημιουργήθηκαν: {len(organizers)} organizers, {N_PARTICIPANTS} χρήστες, "
          f"{n_events} published events στις ομάδες (+ draft/cancelled), {n_views} views, {n_bookings} bookings.")
    print(f"Κωδικός όλων των demo χρηστών: {DEMO_PASSWORD}")
    print("Παραδείγματα γούστων:")
    for name in list(taste_log)[:5]:
        print(f"  {name}: {', '.join(taste_log[name])}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--reset", action="store_true", help="σβήνει τα demo δεδομένα και τα ξαναφτιάχνει")
    parser.add_argument("--delete", action="store_true", help="σβήνει μόνο τα demo δεδομένα")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        if args.reset or args.delete:
            delete_demo(db)
        if not args.delete:
            seed(db)
    finally:
        db.close()
