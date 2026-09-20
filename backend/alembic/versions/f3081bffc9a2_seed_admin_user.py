"""seed admin user

Revision ID: f3081bffc9a2
Revises: 7188e1f19557
Create Date: 2026-09-08 14:38:31.295727

"""
import os
from typing import Sequence, Union
from uuid import uuid4

from alembic import op
import sqlalchemy as sa

from app.core.security import hash_password


# revision identifiers, used by Alembic.
revision: str = 'f3081bffc9a2'
down_revision: Union[str, Sequence[str], None] = '7188e1f19557'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


ADMIN_USERNAME = "admin"   #αν η εφαρμογή πήγαινε σε επίπεδο παραγωγής, αυτό θα έπρεπε να αλλάξει, για λόγους ασφαλείας


# Χρησιμοποιούμε sa.table (από Alembic) και όχι απευθείας τον πίνακα από SQLAlchemy model
# ώστε άμα γίνει κάποια μελλοντική αλλαγή (migration) στο σχήμα της βάσης, να μην "σπάσει"
# ο εμφυτευμένος χρήστης (αυτό το αρχείο)
users_table = sa.table(
    "users",
    sa.column("userID", sa.String),
    sa.column("username", sa.String),
    sa.column("hashed_password", sa.String),
    sa.column("name", sa.String),
    sa.column("surname", sa.String),
    sa.column("vat", sa.String),
    sa.column("email", sa.String),
    sa.column("phone", sa.String),
    sa.column("city", sa.String),
    sa.column("country", sa.String),
    sa.column("address", sa.String),
    sa.column("latitude", sa.Float),
    sa.column("longtitude", sa.Float),
    sa.column("onBoarding_status", sa.String),
    sa.column("isAdmin", sa.Boolean),
)


def upgrade() -> None:
    """Upgrade schema."""
    # ΝΑ ΔΩ ΑΝ ΧΡΕΙΑΖΕΤΑΙ ΝΑ ΜΠΕΙ ΤΟ ΠΑΡΑΚΑΤΩ
    # # ΑΚΡΑΙΑ ΠΕΡΙΠΤΩΣΗ: Υπάρχει ήδη admin user (πχ από μη καθαρό upgrade->downgrade->upgrade ή upgrade->upgrade)
    # conn = op.get_bind()   #retrieve τωρινή σύνδεση με τη βάση
    # existing = conn.execute(
    #     sa.text("SELECT 1 FROM users WHERE username = :u"),
    #     {"u": ADMIN_USERNAME}
    # ).first()
    # if existing:   
    #     return   #αν υπάρχει ήδη skip


    # 1. Δημιουργία / Retrieve admin password
    admin_password = os.environ.get("ADMIN_SEED_PASSWORD", "ChangeMe123!")  # διαβάζει το πεδίο ADMIN_SEED_PASSWORD από το τοπικό .env
                                                                            # άμα δεν υπάρχει, το admin_password παίρνει την τιμή ChangeMe123! (placeholder) 
    

    # 2. Εισαγωγή

    # bulk_insert είναι εισαγωγή (κάτι σαν INSERT) αλλά για τον sa.table
    # bulk_insert(που_θέλουμε_να_γίνει_inserted, insertion)
    op.bulk_insert(users_table, [{
        "userID": str(uuid4()),
        "username": ADMIN_USERNAME,
        "hashed_password": hash_password(admin_password),
        "name": "System",
        "surname": "Admin",
        "vat": None,
        "email": "admin@eventhorizon.com",
        "phone": None,   #ανάλογα με το αν αποφασίσω το τηλ να γίνει προαιρετικό (είναι για την ώρα)
        "city": "Athens",
        "country": "Greece",
        "address": None,
        "longtitude": None,
        "latitude": None,
        "onBoarding_status": "APPROVED",   #υποχρεωτικά - ως admin
        "isAdmin": True,    #υποχρεωτικά - ως admin
    }])


# Σε περίπτωση που θέλουμε να απεγκαταστήσουμε τον admin από το σύστημα, 
# θα πρέπει το σχήμα να διαγραφεί από την βάση
def downgrade() -> None:
    """Downgrade schema."""
    op.execute(
        sa.text("DELETE FROM users WHERE username = :username")
        .bindparams(username=ADMIN_USERNAME)   #λειτουργεί κάπως σαν το ("%d", variable) στην C
    )
