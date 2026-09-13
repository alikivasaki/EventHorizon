from typing import List
 
from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session
 
from ..dependencies import get_db
from ..models.category import Category
 
 
router = APIRouter(prefix="/categories", tags=["categories"])
 
 
class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
 
    categoryID: str
    name: str
 
 
# flat λίστα για το dropdown στο create/update event
@router.get("", response_model=List[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return db.query(Category).order_by(Category.name.asc()).all()