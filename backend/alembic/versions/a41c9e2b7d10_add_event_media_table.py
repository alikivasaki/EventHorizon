"""add event media table

Revision ID: a41c9e2b7d10
Revises: 321c5ad28e34
Create Date: 2026-09-21 18:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a41c9e2b7d10'
down_revision: Union[str, Sequence[str], None] = '321c5ad28e34'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'eventMedia',
        sa.Column('mediaID', sa.String(length=36), nullable=False),
        sa.Column('eventID', sa.String(length=36), nullable=False),
        sa.Column('url', sa.String(length=500), nullable=False),
        sa.Column('position', sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(['eventID'], ['events.eventID']),
        sa.PrimaryKeyConstraint('mediaID'),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('eventMedia')
