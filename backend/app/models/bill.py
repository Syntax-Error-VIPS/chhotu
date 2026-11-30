from sqlalchemy import Column, Integer, String, Float, DateTime
from datetime import datetime
from app.db.session import Base

class Bill(Base):
    __tablename__ = "bills"

    id = Column(Integer, primary_key=True, index=True)
    customer_name = Column(String, index=True)
    items = Column(String)
    total = Column(Float)
    date = Column(DateTime, default=datetime.utcnow)
