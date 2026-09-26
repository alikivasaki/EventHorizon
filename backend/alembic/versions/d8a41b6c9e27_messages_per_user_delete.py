"""messages: per-user deletion flags

Revision ID: d8a41b6c9e27
Revises: c5e8a2d4f610
Create Date: 2026-09-27 15:00:00.000000

Η εκφώνηση ζητά οι χρήστες να μπορούν να διαγράφουν μηνύματα από τους καταλόγους εισερχομένων / απεσταλμένων.
Η διαγραφή γίνεται ανά χρήστη (ο αποστολέας από τα Απεσταλμένα, ο παραλήπτης από τα Εισερχόμενα), χωρίς να
χάνει το μήνυμα ο άλλος. Όταν το έχουν διαγράψει και οι δύο, η γραμμή σβήνεται.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd8a41b6c9e27'
down_revision: Union[str, Sequence[str], None] = 'c5e8a2d4f610'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('messages', sa.Column('deletedBySender', sa.Boolean(), server_default=sa.false(), nullable=False))
    op.add_column('messages', sa.Column('deletedByRecipient', sa.Boolean(), server_default=sa.false(), nullable=False))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('messages', 'deletedByRecipient')
    op.drop_column('messages', 'deletedBySender')
