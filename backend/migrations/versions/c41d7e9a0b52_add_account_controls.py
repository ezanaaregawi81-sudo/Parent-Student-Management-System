"""Add account controls and discipline review notes

Revision ID: c41d7e9a0b52
Revises: 83e9d852c7c9
Create Date: 2026-12-02 11:05:41.302117
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'c41d7e9a0b52'
down_revision: Union[str, None] = '83e9d852c7c9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.add_column(sa.Column("is_active", sa.Boolean(), server_default=sa.true(), nullable=False))
        batch_op.add_column(
            sa.Column("must_change_password", sa.Boolean(), server_default=sa.false(), nullable=False)
        )
        batch_op.add_column(sa.Column("token_version", sa.Integer(), server_default="0", nullable=False))
    with op.batch_alter_table("discipline_reviews") as batch_op:
        batch_op.add_column(sa.Column("admin_note", sa.Text(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("discipline_reviews") as batch_op:
        batch_op.drop_column("admin_note")
    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_column("token_version")
        batch_op.drop_column("must_change_password")
        batch_op.drop_column("is_active")
