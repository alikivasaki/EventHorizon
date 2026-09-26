"""events.description: VARCHAR(255) -> TEXT

Revision ID: c5e8a2d4f610
Revises: b7d3f19a2c54
Create Date: 2026-09-27 12:00:00.000000

Η εκφώνηση ζητά "πλήρη περιγραφή της εκδήλωσης", οπότε το όριο των 255 χαρακτήρων δεν αρκεί.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql


# revision identifiers, used by Alembic.
revision: str = 'c5e8a2d4f610'
down_revision: Union[str, Sequence[str], None] = 'b7d3f19a2c54'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.alter_column('events', 'description',
                    existing_type=mysql.VARCHAR(length=255), type_=sa.Text(), existing_nullable=True)


def downgrade() -> None:
    """Downgrade schema."""
    # Οι περιγραφές μεγαλύτερες από 255 χαρακτήρες κόβονται (η MySQL θα το επιτρέψει μόνο αν δεν υπάρχουν τέτοιες)
    op.alter_column('events', 'description',
                    existing_type=sa.Text(), type_=mysql.VARCHAR(length=255), existing_nullable=True)
