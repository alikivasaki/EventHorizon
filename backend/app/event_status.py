"""
    Καταστάσεις εκδήλωσης (Status της εκφώνησης) και αυτόματη μετάβαση σε COMPLETED.

    DRAFT --publish--> PUBLISHED --(λήξη εκδήλωσης)--> COMPLETED
                           |
                           +--cancel--> CANCELLED
"""
from datetime import datetime

from sqlalchemy.orm import Session

from .models.event import Event

STATUS_DRAFT = "DRAFT"
STATUS_PUBLISHED = "PUBLISHED"
STATUS_COMPLETED = "COMPLETED"
STATUS_CANCELLED = "CANCELLED"

# Καταστάσεις στις οποίες ο διοργανωτής μπορεί ακόμα να αλλάξει στοιχεία / εισιτήρια / φωτογραφίες
EDITABLE_STATUSES = (STATUS_DRAFT, STATUS_PUBLISHED)

# Καταστάσεις που βλέπει και το κοινό (οι COMPLETED ήταν δημοσιευμένες, άρα παραμένουν ορατές ως ιστορικό)
PUBLIC_STATUSES = (STATUS_PUBLISHED, STATUS_COMPLETED)


def complete_finished_events(db: Session) -> int:
    """Οι δημοσιευμένες εκδηλώσεις που έχουν λήξει γίνονται COMPLETED. Επιστρέφει πόσες άλλαξαν."""
    changed = (
        db.query(Event)
        .filter(
            Event.status == STATUS_PUBLISHED,
            Event.endDateTime.isnot(None),
            Event.endDateTime < datetime.now(),
        )
        .update({Event.status: STATUS_COMPLETED}, synchronize_session=False)
    )
    if changed:
        db.commit()
    return changed
