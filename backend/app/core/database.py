############################################################
#
#   Backend connection with MySQL Server
#
############################################################
import os
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker


# Διάβασμα .env και προσθήκη σε os.environ
load_dotenv()  

DATABASE_URL = os.getenv("DATABASE_URL")   #gets from .env

engine = create_engine(DATABASE_URL, echo=True)  #τυπώνει τα SQL queries που γίνονται στο console (προς διαγραφή - χρήσιμο για debugging)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)    #setup δημιουργού sessions (Session Maker)


# # ΓΙΑ ΤΑ ROUTES (already στο dependencies - πρέπει να το δω ποιο θα κρατήσω, ίσως αυτό)
# def get_db():
#     db = SessionLocal()
#     try:
#         yield db  #session->route->κλείσιμο
#     finally:
#         db.close()