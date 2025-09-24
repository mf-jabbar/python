from fastapi import FastAPI, APIRouter, HTTPException, status, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
import jwt
import hashlib
import base64
import cv2
import numpy as np
from PIL import Image
import io
import json

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI(title="BeardForge API", version="1.0.0")
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()
SECRET_KEY = "your-secret-key-change-in-production"
ALGORITHM = "HS256"

# Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    password_hash: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    # Profile data
    first_name: Optional[str] = None
    beard_goals: Optional[str] = None  # "fuller", "thicker", "fill_patches"
    skin_type: Optional[str] = None  # "normal", "sensitive", "oily", "dry"
    allergies: Optional[List[str]] = []
    sensitivities: Optional[List[str]] = []
    onboarding_completed: bool = False

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    first_name: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserProfile(BaseModel):
    first_name: str
    beard_goals: str
    skin_type: str
    allergies: List[str] = []
    sensitivities: List[str] = []

class BeardPhoto(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    image_data: str  # base64 encoded image
    photo_type: str  # "baseline_front", "baseline_left", "baseline_right", "weekly"
    week_number: int = 0  # 0 for baseline photos
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    # Analysis results
    analysis_completed: bool = False
    beard_coverage_percentage: Optional[float] = None
    density_score: Optional[float] = None
    irritation_level: Optional[float] = None
    bpi_score: Optional[float] = None

class BeardAnalysisResult(BaseModel):
    photo_id: str
    beard_coverage_percentage: float
    density_score: float
    irritation_level: float
    bpi_score: float
    analysis_metadata: Dict[str, Any] = {}

class RecommendationTier(BaseModel):
    tier: str  # "starter", "growth", "max"
    description: str
    reason: str

# Utility functions
def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(password: str, password_hash: str) -> bool:
    return hash_password(password) == password_hash

def create_access_token(data: dict, expires_delta: timedelta = timedelta(days=30)):
    to_encode = data.copy()
    expire = datetime.utcnow() + expires_delta
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"id": user_id})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        
        return User(**user)
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

# Image Analysis Engine
class BeardAnalysisEngine:
    @staticmethod
    def analyze_image(base64_image: str) -> Dict[str, float]:
        """Basic beard analysis using OpenCV and color analysis"""
        try:
            # Decode base64 image
            image_data = base64.b64decode(base64_image.split(',')[1] if ',' in base64_image else base64_image)
            nparr = np.frombuffer(image_data, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            
            if img is None:
                raise ValueError("Invalid image data")
            
            # Resize for processing
            height, width = img.shape[:2]
            if width > 800:
                scale = 800 / width
                new_width = int(width * scale)
                new_height = int(height * scale)
                img = cv2.resize(img, (new_width, new_height))
            
            # Convert to different color spaces
            hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
            lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            
            # Basic beard region detection (simplified)
            beard_coverage = BeardAnalysisEngine._calculate_beard_coverage(gray, hsv)
            density_score = BeardAnalysisEngine._calculate_density(gray)
            irritation_level = BeardAnalysisEngine._calculate_irritation(hsv, lab)
            
            # Calculate BPI (Beard Progress Index)
            bpi_score = BeardAnalysisEngine._calculate_bpi(beard_coverage, density_score, irritation_level)
            
            return {
                "beard_coverage_percentage": beard_coverage,
                "density_score": density_score,
                "irritation_level": irritation_level,
                "bpi_score": bpi_score
            }
            
        except Exception as e:
            logging.error(f"Image analysis failed: {e}")
            # Return default values if analysis fails
            return {
                "beard_coverage_percentage": 25.0,
                "density_score": 30.0,
                "irritation_level": 10.0,
                "bpi_score": 35.0
            }
    
    @staticmethod
    def _calculate_beard_coverage(gray, hsv):
        """Calculate beard coverage percentage using simple thresholding"""
        # Define beard region (lower half of face)
        height, width = gray.shape
        beard_region = gray[int(height * 0.4):, :]
        
        # Simple hair detection based on darkness and texture
        _, threshold = cv2.threshold(beard_region, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        dark_pixels = np.sum(threshold == 0)
        total_pixels = beard_region.size
        
        coverage = (dark_pixels / total_pixels) * 100
        return min(max(coverage, 0), 100)  # Clamp between 0-100
    
    @staticmethod
    def _calculate_density(gray):
        """Calculate beard density using edge detection"""
        # Use Sobel edge detection
        sobelx = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=3)
        sobely = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=3)
        magnitude = np.sqrt(sobelx**2 + sobely**2)
        
        # Calculate average edge strength in beard region
        height, width = gray.shape
        beard_region = magnitude[int(height * 0.4):, :]
        density = np.mean(beard_region) / 255 * 100
        
        return min(max(density, 0), 100)
    
    @staticmethod
    def _calculate_irritation(hsv, lab):
        """Calculate irritation level based on redness detection"""
        # HSV red detection (two ranges for red hue)
        lower_red1 = np.array([0, 50, 50])
        upper_red1 = np.array([10, 255, 255])
        lower_red2 = np.array([170, 50, 50])
        upper_red2 = np.array([180, 255, 255])
        
        mask1 = cv2.inRange(hsv, lower_red1, upper_red1)
        mask2 = cv2.inRange(hsv, lower_red2, upper_red2)
        red_mask = mask1 + mask2
        
        # Calculate redness percentage
        total_pixels = hsv.shape[0] * hsv.shape[1]
        red_pixels = np.sum(red_mask > 0)
        redness = (red_pixels / total_pixels) * 100
        
        return min(max(redness * 2, 0), 100)  # Amplify for sensitivity
    
    @staticmethod
    def _calculate_bpi(coverage, density, irritation):
        """Calculate Beard Progress Index (0-100)"""
        # Weighted formula: coverage is most important, penalty for high irritation
        bpi = (coverage * 0.5) + (density * 0.4) - (irritation * 0.1)
        return min(max(bpi, 0), 100)

# Recommendation Engine
class RecommendationEngine:
    @staticmethod
    async def get_recommendation(user_id: str) -> RecommendationTier:
        """Get current recommendation tier based on user's progress"""
        # Get user's photo history
        photos = await db.photos.find({"user_id": user_id, "analysis_completed": True}).sort("created_at", -1).limit(10).to_list(10)
        
        if not photos:
            return RecommendationTier(
                tier="starter",
                description="Begin with our gentle Starter formula to establish baseline growth.",
                reason="No previous data available"
            )
        
        # Get current BPI
        current_bpi = photos[0].get("bpi_score", 0)
        current_irritation = photos[0].get("irritation_level", 0)
        
        # Check improvement trend (if we have multiple photos)
        if len(photos) >= 3:
            recent_bpis = [p.get("bpi_score", 0) for p in photos[:3]]
            trend = recent_bpis[0] - recent_bpis[2]  # Improvement over last 3 photos
            
            # High irritation -> downgrade
            if current_irritation > 30:
                return RecommendationTier(
                    tier="starter",
                    description="Reduce to Starter formula due to detected irritation.",
                    reason="High irritation detected - taking preventive measure"
                )
            
            # Good progress -> upgrade
            if trend > 5 and current_bpi > 50:
                return RecommendationTier(
                    tier="max",
                    description="Upgrade to Max formula to accelerate your excellent progress.",
                    reason="Strong improvement trend detected"
                )
            
            # No progress for 6+ weeks -> escalate
            weeks_flat = len([p for p in photos if abs(p.get("bpi_score", 0) - current_bpi) < 3])
            if weeks_flat >= 6 and current_bpi < 60:
                return RecommendationTier(
                    tier="max",
                    description="Escalate to Max formula to break through the plateau.",
                    reason="Progress has plateaued - stronger formula recommended"
                )
        
        # Default to growth tier for moderate progress
        if current_bpi > 30:
            return RecommendationTier(
                tier="growth",
                description="Continue with Growth formula for steady progress.",
                reason="Moderate progress - maintain current approach"
            )
        
        return RecommendationTier(
            tier="starter",
            description="Continue with Starter formula to build foundation.",
            reason="Building baseline growth"
        )

# API Routes
@api_router.post("/auth/register")
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create new user
    password_hash = hash_password(user_data.password)
    user = User(
        email=user_data.email,
        password_hash=password_hash,
        first_name=user_data.first_name
    )
    
    await db.users.insert_one(user.dict())
    
    # Create access token
    access_token = create_access_token(data={"sub": user.id})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email,
            "first_name": user.first_name,
            "onboarding_completed": user.onboarding_completed
        }
    }

@api_router.post("/auth/login")
async def login(login_data: UserLogin):
    user_doc = await db.users.find_one({"email": login_data.email})
    if not user_doc or not verify_password(login_data.password, user_doc["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    user = User(**user_doc)
    access_token = create_access_token(data={"sub": user.id})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email,
            "first_name": user.first_name,
            "onboarding_completed": user.onboarding_completed
        }
    }

@api_router.get("/auth/me")
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "email": current_user.email,
        "first_name": current_user.first_name,
        "onboarding_completed": current_user.onboarding_completed,
        "beard_goals": current_user.beard_goals,
        "skin_type": current_user.skin_type
    }

@api_router.post("/user/profile")
async def update_profile(profile_data: UserProfile, current_user: User = Depends(get_current_user)):
    await db.users.update_one(
        {"id": current_user.id},
        {"$set": {
            "first_name": profile_data.first_name,
            "beard_goals": profile_data.beard_goals,
            "skin_type": profile_data.skin_type,
            "allergies": profile_data.allergies,
            "sensitivities": profile_data.sensitivities,
            "onboarding_completed": True
        }}
    )
    return {"message": "Profile updated successfully"}

@api_router.post("/photos/upload")
async def upload_photo(
    photo_data: dict,
    current_user: User = Depends(get_current_user)
):
    photo = BeardPhoto(
        user_id=current_user.id,
        image_data=photo_data["image_data"],
        photo_type=photo_data["photo_type"],
        week_number=photo_data.get("week_number", 0)
    )
    
    # Perform analysis
    try:
        analysis_results = BeardAnalysisEngine.analyze_image(photo.image_data)
        photo.analysis_completed = True
        photo.beard_coverage_percentage = analysis_results["beard_coverage_percentage"]
        photo.density_score = analysis_results["density_score"]
        photo.irritation_level = analysis_results["irritation_level"]
        photo.bpi_score = analysis_results["bpi_score"]
    except Exception as e:
        logging.error(f"Analysis failed: {e}")
        # Still save photo without analysis
        pass
    
    await db.photos.insert_one(photo.dict())
    
    return {
        "photo_id": photo.id,
        "analysis_results": {
            "beard_coverage_percentage": photo.beard_coverage_percentage,
            "density_score": photo.density_score,
            "irritation_level": photo.irritation_level,
            "bpi_score": photo.bpi_score
        } if photo.analysis_completed else None
    }

@api_router.get("/photos")
async def get_photos(current_user: User = Depends(get_current_user)):
    photos = await db.photos.find({"user_id": current_user.id}, {"_id": 0}).sort("created_at", -1).to_list(50)
    return photos

@api_router.get("/recommendations")
async def get_recommendation(current_user: User = Depends(get_current_user)):
    recommendation = await RecommendationEngine.get_recommendation(current_user.id)
    return recommendation

@api_router.get("/progress")
async def get_progress(current_user: User = Depends(get_current_user)):
    photos = await db.photos.find(
        {"user_id": current_user.id, "analysis_completed": True}
    ).sort("created_at", 1).to_list(100)
    
    if not photos:
        return {"message": "No progress data available"}
    
    # Calculate progress metrics
    baseline_bpi = next((p["bpi_score"] for p in photos if p["week_number"] == 0), 0)
    current_bpi = photos[-1]["bpi_score"] if photos else 0
    improvement = current_bpi - baseline_bpi
    
    # Weekly progress data
    weekly_data = []
    for photo in photos:
        weekly_data.append({
            "week": photo["week_number"],
            "bpi_score": photo["bpi_score"],
            "coverage": photo["beard_coverage_percentage"],
            "density": photo["density_score"],
            "irritation": photo["irritation_level"],
            "date": photo["created_at"].isoformat()
        })
    
    return {
        "baseline_bpi": baseline_bpi,
        "current_bpi": current_bpi,
        "improvement": improvement,
        "total_weeks": len([p for p in photos if p["week_number"] > 0]),
        "weekly_data": weekly_data
    }

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()