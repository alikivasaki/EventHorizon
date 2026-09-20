############################################################
#
#   Backend connection with MySQL Server
#
############################################################
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from .config import settings   #διαβάζει το .env με απόλυτο path (ανεξάρτητα από το cwd)


engine = create_engine(settings.DATABASE_URL, echo=False)  #echo=True τυπώνει όλα τα SQL queries στο console (μόνο για debugging)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)    #setup δημιουργού sessions (Session Maker)


# # ΓΙΑ ΤΑ ROUTES (already στο dependencies - πρέπει να το δω ποιο θα κρατήσω, ίσως αυτό)
# def get_db():
#     db = SessionLocal()
#     try:
#         yield db  #session->route->κλείσιμο
#     finally:
#         db.close()