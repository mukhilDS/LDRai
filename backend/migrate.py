"""Add missing tables without altering existing data."""

from spaces import Base
from database import engine

if __name__ == "__main__":
    with engine.begin() as conn:
        Base.metadata.create_all(conn, checkfirst=True)
        if conn.dialect.name == "postgresql":
            # Supabase public schema should not expose entries through its REST API.
            conn.exec_driver_sql(
                "ALTER TABLE relationship_entries ENABLE ROW LEVEL SECURITY"
            )
