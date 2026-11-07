"""Nomes de utilizador únicos para o registo direto."""

import sqlalchemy as sa
from alembic import op

revision = "0008_direct_registration"
down_revision = "4ad80acf6dbd"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("accounts", sa.Column("username", sa.String(30), nullable=True))
    op.create_index(
        "uq_accounts_username_lower", "accounts", [sa.text("lower(username)")], unique=True
    )
    op.execute("DELETE FROM account_tokens WHERE purpose = 'verify'")
    op.execute("DELETE FROM mail_outbox WHERE subject = 'Confirme o seu email · ADS Project'")


def downgrade():
    op.drop_index("uq_accounts_username_lower", table_name="accounts")
    op.drop_column("accounts", "username")
