from sqlalchemy import Column, Integer, String, Float
from app.db.session import Base

class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    hindi_name = Column(String)
    aliases = Column(String)
    price = Column(Float)
    unit = Column(String)
    stock = Column(Float, default=0.0)
    alert_threshold = Column(Float, default=10.0)
    expiry = Column(String, nullable=True)
    sales_velocity = Column(Float, default=0.0)
