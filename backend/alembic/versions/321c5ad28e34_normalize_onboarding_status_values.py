"""normalize onBoarding_status values

Revision ID: 321c5ad28e34
Revises: 336e794255a6
Create Date: 2026-09-20

Το onBoarding_status είναι String ("PENDING" | "APPROVED" | "REJECTED"), αλλά παλιότερες βάσεις
έχουν ακόμα τις Boolean τιμές '1'/'0' (πχ ο admin που είχε γίνει seed με το παλιό migration).
Ο έλεγχος στο login περιμένει ακριβώς "APPROVED", οπότε τέτοιες γραμμές δεν θα μπορούσαν να συνδεθούν.
"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = '321c5ad28e34'
down_revision: Union[str, Sequence[str], None] = '336e794255a6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # '1' ήταν "εγκεκριμένος", '0' "εκκρεμεί έγκριση"
    op.execute("UPDATE users SET onBoarding_status = 'APPROVED' WHERE onBoarding_status = '1'")
    op.execute("UPDATE users SET onBoarding_status = 'PENDING' WHERE onBoarding_status = '0'")
    # Ο admin είναι πάντα εγκεκριμένος
    op.execute("UPDATE users SET onBoarding_status = 'APPROVED' WHERE isAdmin = 1")


def downgrade() -> None:
    """Downgrade schema."""
    # Data-only migration, δεν υπάρχει τρόπος να ξέρουμε ποιες γραμμές είχαν τις παλιές τιμές
    pass
