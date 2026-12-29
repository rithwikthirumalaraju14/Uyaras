"""Optional merchandising data; legacy images remain universal."""
from alembic import op
import sqlalchemy as sa

revision = "uyaras_0005"
down_revision = "uyaras_0004"
branch_labels = depends_on = None

def upgrade():
    op.add_column("media", sa.Column("colour", sa.String(50), nullable=True))
    op.add_column("variants", sa.Column("swatch_hex", sa.String(7), nullable=True))
    for column in [sa.Column("fit", sa.String(20), nullable=False, server_default=""),
                   sa.Column("measurements", sa.JSON(), nullable=False, server_default="[]"),
                   sa.Column("model_reference", sa.String(200), nullable=False, server_default=""),
                   sa.Column("related_slugs", sa.JSON(), nullable=False, server_default="[]")]:
        op.add_column("products", column)

def downgrade():
    for column in ("fit", "measurements", "model_reference", "related_slugs"):
        op.drop_column("products", column)
    op.drop_column("variants", "swatch_hex")
    op.drop_column("media", "colour")
