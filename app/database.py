import os
from urllib.parse import quote_plus
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

db_password = quote_plus("FloanyVision123@")

SQLALCHEMY_DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    f"postgresql://postgres.tqylldzzapbivxnyfxpw:{db_password}@aws-1-us-west-1.pooler.supabase.com:6543/postgres?sslmode=require",
)

if SQLALCHEMY_DATABASE_URL.startswith("postgres://"):
    SQLALCHEMY_DATABASE_URL = SQLALCHEMY_DATABASE_URL.replace("postgres://", "postgresql://", 1)

engine = create_engine(SQLALCHEMY_DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()