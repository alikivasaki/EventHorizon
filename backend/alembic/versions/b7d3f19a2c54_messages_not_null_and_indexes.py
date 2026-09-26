"""messages: NOT NULL columns and indexes

Revision ID: b7d3f19a2c54
Revises: a41c9e2b7d10
Create Date: 2026-09-26 12:00:00.000000

Ένα μήνυμα χωρίς event, αποστολέα, παραλήπτη, κείμενο, ώρα ή κατάσταση ανάγνωσης δεν έχει νόημα,
οπότε τα πεδία γίνονται NOT NULL. Προστίθενται και δύο ευρετήρια για τα πιο συχνά queries
(πλήθος αδιάβαστων, φόρτωση συζήτησης).
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql


# revision identifiers, used by Alembic.
revision: str = 'b7d3f19a2c54'
down_revision: Union[str, Sequence[str], None] = 'a41c9e2b7d10'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Τιμές με λογική προεπιλογή συμπληρώνονται. Γραμμές χωρίς event/αποστολέα/παραλήπτη/κείμενο
    # δεν μπορούν να ανακατασκευαστούν, οπότε σβήνονται (δεν υπήρχε τρόπος να δημιουργηθούν από το API).
    op.execute("UPDATE messages SET isRead = 0 WHERE isRead IS NULL")
    op.execute("UPDATE messages SET sentAt = NOW() WHERE sentAt IS NULL")
    op.execute(
        "DELETE FROM messages WHERE eventID IS NULL OR from_userID IS NULL "
        "OR to_userID IS NULL OR text IS NULL"
    )

    op.alter_column('messages', 'eventID', existing_type=sa.String(length=36), nullable=False)
    op.alter_column('messages', 'from_userID', existing_type=sa.String(length=36), nullable=False)
    op.alter_column('messages', 'to_userID', existing_type=sa.String(length=36), nullable=False)
    op.alter_column('messages', 'text', existing_type=sa.Text(), nullable=False)
    # μικροδευτερόλεπτα (fsp=6) για σωστή σειρά μηνυμάτων μέσα στο ίδιο δευτερόλεπτο
    op.alter_column('messages', 'sentAt', existing_type=sa.DateTime(), type_=mysql.DATETIME(fsp=6), nullable=False)
    op.alter_column('messages', 'isRead', existing_type=sa.Boolean(), nullable=False)

    op.create_index('ix_messages_to_isRead', 'messages', ['to_userID', 'isRead'])
    op.create_index('ix_messages_thread', 'messages', ['eventID', 'from_userID', 'to_userID'])


def downgrade() -> None:
    """Downgrade schema."""
    # Η MySQL αντικαθιστά τους απλούς indexes των FKs όταν φτιαχτεί σύνθετος index που ξεκινά από την ίδια
    # στήλη, και δεν αφήνει να σβηστεί ο σύνθετος όσο ο FK τον χρειάζεται. Τους ξαναφτιάχνουμε πρώτα.
    existing = {index['name'] for index in sa.inspect(op.get_bind()).get_indexes('messages')}
    for column in ('eventID', 'from_userID', 'to_userID'):
        if column not in existing:
            op.create_index(column, 'messages', [column])

    op.drop_index('ix_messages_thread', table_name='messages')
    op.drop_index('ix_messages_to_isRead', table_name='messages')

    op.alter_column('messages', 'isRead', existing_type=sa.Boolean(), nullable=True)
    op.alter_column('messages', 'sentAt', existing_type=mysql.DATETIME(fsp=6), type_=sa.DateTime(), nullable=True)
    op.alter_column('messages', 'text', existing_type=sa.Text(), nullable=True)
    op.alter_column('messages', 'to_userID', existing_type=sa.String(length=36), nullable=True)
    op.alter_column('messages', 'from_userID', existing_type=sa.String(length=36), nullable=True)
    op.alter_column('messages', 'eventID', existing_type=sa.String(length=36), nullable=True)
