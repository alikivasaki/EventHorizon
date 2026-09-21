##############################################################
#   Χρήσιμο για το Alembic (initialize all models)
#   (μαζεμένες όλες οι κλάσεις/οντότητες)
##############################################################

from app.models.base import Base
from app.models.user import User
from app.models.event import Event
from app.models.category import Category
from app.models.eventCategory import EventCategory
from app.models.eventMedia import EventMedia
from app.models.ticketType import TicketType
from app.models.ticket import Ticket
from app.models.booking import Booking
from app.models.views import Views
from app.models.messages import Message

