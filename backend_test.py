#!/usr/bin/env python3
"""
BeardForge AI Backend API Testing Suite
Tests all backend endpoints comprehensively
"""

import requests
import json
import base64
import time
from datetime import datetime
import os

# Configuration
BACKEND_URL = "https://beardmetrics.preview.emergentagent.com/api"
TEST_EMAIL = "john.smith@example.com"
TEST_PASSWORD = "SecurePass123!"
TEST_FIRST_NAME = "John"

# Test data
PROFILE_DATA = {
    "first_name": "John",
    "beard_goals": "fuller",
    "skin_type": "normal",
    "allergies": ["fragrance"],
    "sensitivities": ["alcohol"]
}

# Simple base64 test image (1x1 pixel PNG)
TEST_IMAGE_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="

class BeardForgeAPITester:
    def __init__(self):
        self.session = requests.Session()
        self.access_token = None
        self.user_id = None
        self.test_results = []
        
    def log_test(self, test_name, success, details="", response_data=None):
        """Log test results"""
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}")
        if details:
            print(f"   Details: {details}")
        if response_data and not success:
            print(f"   Response: {response_data}")
        print()
        
        self.test_results.append({
            "test": test_name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        })
    
    def set_auth_header(self):
        """Set authorization header for authenticated requests"""
        if self.access_token:
            self.session.headers.update({
                "Authorization": f"Bearer {self.access_token}"
            })
    
    def test_user_registration(self):
        """Test user registration endpoint"""
        print("🔐 Testing User Registration...")
        
        payload = {
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD,
            "first_name": TEST_FIRST_NAME
        }
        
        try:
            response = self.session.post(f"{BACKEND_URL}/auth/register", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                if "access_token" in data and "user" in data:
                    self.access_token = data["access_token"]
                    self.user_id = data["user"]["id"]
                    self.set_auth_header()
                    self.log_test("User Registration", True, f"User created with ID: {self.user_id}")
                    return True
                else:
                    self.log_test("User Registration", False, "Missing access_token or user in response", data)
            elif response.status_code == 400 and "already registered" in response.text:
                self.log_test("User Registration", True, "User already exists (expected for repeat tests)")
                # Try to login since user exists
                return self.test_user_login()
            else:
                self.log_test("User Registration", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("User Registration", False, f"Exception: {str(e)}")
        
        return False
    
    def test_user_login(self):
        """Test user login endpoint"""
        print("🔑 Testing User Login...")
        
        payload = {
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        }
        
        try:
            response = self.session.post(f"{BACKEND_URL}/auth/login", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                if "access_token" in data and "user" in data:
                    self.access_token = data["access_token"]
                    self.user_id = data["user"]["id"]
                    self.set_auth_header()
                    self.log_test("User Login", True, f"Login successful for user: {data['user']['email']}")
                    return True
                else:
                    self.log_test("User Login", False, "Missing access_token or user in response", data)
            else:
                self.log_test("User Login", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("User Login", False, f"Exception: {str(e)}")
        
        return False
    
    def test_invalid_login(self):
        """Test login with invalid credentials"""
        print("🚫 Testing Invalid Login...")
        
        payload = {
            "email": TEST_EMAIL,
            "password": "WrongPassword123!"
        }
        
        try:
            response = self.session.post(f"{BACKEND_URL}/auth/login", json=payload)
            
            if response.status_code == 401:
                self.log_test("Invalid Login Handling", True, "Correctly rejected invalid credentials")
                return True
            else:
                self.log_test("Invalid Login Handling", False, f"Expected 401, got {response.status_code}")
                
        except Exception as e:
            self.log_test("Invalid Login Handling", False, f"Exception: {str(e)}")
        
        return False
    
    def test_protected_endpoint_without_token(self):
        """Test protected endpoint without authentication"""
        print("🛡️ Testing Protected Endpoint Without Token...")
        
        # Temporarily remove auth header
        temp_headers = self.session.headers.copy()
        if "Authorization" in self.session.headers:
            del self.session.headers["Authorization"]
        
        try:
            response = self.session.get(f"{BACKEND_URL}/auth/me")
            
            if response.status_code == 401 or response.status_code == 403:
                self.log_test("Protected Endpoint Security", True, "Correctly rejected request without token")
                success = True
            else:
                self.log_test("Protected Endpoint Security", False, f"Expected 401/403, got {response.status_code}")
                success = False
                
        except Exception as e:
            self.log_test("Protected Endpoint Security", False, f"Exception: {str(e)}")
            success = False
        
        # Restore headers
        self.session.headers = temp_headers
        return success
    
    def test_get_current_user(self):
        """Test getting current user info"""
        print("👤 Testing Get Current User...")
        
        try:
            response = self.session.get(f"{BACKEND_URL}/auth/me")
            
            if response.status_code == 200:
                data = response.json()
                if "id" in data and "email" in data:
                    self.log_test("Get Current User", True, f"Retrieved user info for: {data['email']}")
                    return True
                else:
                    self.log_test("Get Current User", False, "Missing required fields in response", data)
            else:
                self.log_test("Get Current User", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Get Current User", False, f"Exception: {str(e)}")
        
        return False
    
    def test_update_profile(self):
        """Test profile update endpoint"""
        print("📝 Testing Profile Update...")
        
        try:
            response = self.session.post(f"{BACKEND_URL}/user/profile", json=PROFILE_DATA)
            
            if response.status_code == 200:
                data = response.json()
                if "message" in data:
                    self.log_test("Profile Update", True, "Profile updated successfully")
                    return True
                else:
                    self.log_test("Profile Update", False, "Unexpected response format", data)
            else:
                self.log_test("Profile Update", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Profile Update", False, f"Exception: {str(e)}")
        
        return False
    
    def test_photo_upload_baseline(self):
        """Test baseline photo upload"""
        print("📸 Testing Baseline Photo Upload...")
        
        photo_data = {
            "image_data": f"data:image/png;base64,{TEST_IMAGE_BASE64}",
            "photo_type": "baseline_front",
            "week_number": 0
        }
        
        try:
            response = self.session.post(f"{BACKEND_URL}/photos/upload", json=photo_data)
            
            if response.status_code == 200:
                data = response.json()
                if "photo_id" in data:
                    analysis_results = data.get("analysis_results")
                    if analysis_results:
                        self.log_test("Baseline Photo Upload", True, 
                                    f"Photo uploaded with analysis - BPI: {analysis_results.get('bpi_score', 'N/A')}")
                    else:
                        self.log_test("Baseline Photo Upload", True, "Photo uploaded (analysis pending)")
                    return True
                else:
                    self.log_test("Baseline Photo Upload", False, "Missing photo_id in response", data)
            else:
                self.log_test("Baseline Photo Upload", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Baseline Photo Upload", False, f"Exception: {str(e)}")
        
        return False
    
    def test_photo_upload_weekly(self):
        """Test weekly photo upload"""
        print("📅 Testing Weekly Photo Upload...")
        
        photo_data = {
            "image_data": f"data:image/png;base64,{TEST_IMAGE_BASE64}",
            "photo_type": "weekly",
            "week_number": 1
        }
        
        try:
            response = self.session.post(f"{BACKEND_URL}/photos/upload", json=photo_data)
            
            if response.status_code == 200:
                data = response.json()
                if "photo_id" in data:
                    analysis_results = data.get("analysis_results")
                    if analysis_results:
                        self.log_test("Weekly Photo Upload", True, 
                                    f"Weekly photo uploaded with analysis - Coverage: {analysis_results.get('beard_coverage_percentage', 'N/A')}%")
                    else:
                        self.log_test("Weekly Photo Upload", True, "Weekly photo uploaded (analysis pending)")
                    return True
                else:
                    self.log_test("Weekly Photo Upload", False, "Missing photo_id in response", data)
            else:
                self.log_test("Weekly Photo Upload", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Weekly Photo Upload", False, f"Exception: {str(e)}")
        
        return False
    
    def test_photo_upload_invalid_data(self):
        """Test photo upload with invalid image data"""
        print("🚫 Testing Invalid Photo Upload...")
        
        photo_data = {
            "image_data": "invalid_base64_data",
            "photo_type": "weekly",
            "week_number": 2
        }
        
        try:
            response = self.session.post(f"{BACKEND_URL}/photos/upload", json=photo_data)
            
            # Should either handle gracefully or return error
            if response.status_code == 200:
                data = response.json()
                if "photo_id" in data:
                    # If it handles gracefully, that's acceptable
                    self.log_test("Invalid Photo Upload Handling", True, "Handled invalid image gracefully")
                    return True
            elif response.status_code >= 400:
                self.log_test("Invalid Photo Upload Handling", True, "Correctly rejected invalid image data")
                return True
            else:
                self.log_test("Invalid Photo Upload Handling", False, f"Unexpected status: {response.status_code}")
                
        except Exception as e:
            self.log_test("Invalid Photo Upload Handling", False, f"Exception: {str(e)}")
        
        return False
    
    def test_get_photos(self):
        """Test photo retrieval endpoint"""
        print("🖼️ Testing Photo Retrieval...")
        
        try:
            response = self.session.get(f"{BACKEND_URL}/photos")
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_test("Photo Retrieval", True, f"Retrieved {len(data)} photos")
                    return True
                else:
                    self.log_test("Photo Retrieval", False, "Expected list response", data)
            else:
                self.log_test("Photo Retrieval", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Photo Retrieval", False, f"Exception: {str(e)}")
        
        return False
    
    def test_get_recommendations(self):
        """Test recommendation endpoint"""
        print("💡 Testing Recommendations...")
        
        try:
            response = self.session.get(f"{BACKEND_URL}/recommendations")
            
            if response.status_code == 200:
                data = response.json()
                if "tier" in data and "description" in data and "reason" in data:
                    self.log_test("Recommendations", True, f"Got recommendation: {data['tier']} - {data['reason']}")
                    return True
                else:
                    self.log_test("Recommendations", False, "Missing required fields in recommendation", data)
            else:
                self.log_test("Recommendations", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Recommendations", False, f"Exception: {str(e)}")
        
        return False
    
    def test_get_progress(self):
        """Test progress tracking endpoint"""
        print("📊 Testing Progress Tracking...")
        
        try:
            response = self.session.get(f"{BACKEND_URL}/progress")
            
            if response.status_code == 200:
                data = response.json()
                if "message" in data and "No progress data" in data["message"]:
                    # This is acceptable for new users
                    self.log_test("Progress Tracking", True, "No progress data available (expected for new user)")
                    return True
                elif "baseline_bpi" in data and "current_bpi" in data:
                    self.log_test("Progress Tracking", True, 
                                f"Progress data retrieved - Improvement: {data.get('improvement', 'N/A')}")
                    return True
                else:
                    self.log_test("Progress Tracking", False, "Unexpected response format", data)
            else:
                self.log_test("Progress Tracking", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Progress Tracking", False, f"Exception: {str(e)}")
        
        return False
    
    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting BeardForge AI Backend API Tests")
        print("=" * 60)
        print(f"Backend URL: {BACKEND_URL}")
        print(f"Test Email: {TEST_EMAIL}")
        print("=" * 60)
        print()
        
        # Authentication Tests
        print("🔐 AUTHENTICATION TESTS")
        print("-" * 30)
        auth_success = False
        
        # Try registration first, then login if registration fails
        if self.test_user_registration():
            auth_success = True
        else:
            # If registration fails (user exists), try login
            auth_success = self.test_user_login()
        
        if not auth_success:
            print("❌ Authentication failed - cannot proceed with protected endpoint tests")
            return
        
        self.test_invalid_login()
        self.test_protected_endpoint_without_token()
        self.test_get_current_user()
        
        print()
        print("👤 USER PROFILE TESTS")
        print("-" * 30)
        self.test_update_profile()
        
        print()
        print("📸 PHOTO UPLOAD & AI ANALYSIS TESTS")
        print("-" * 30)
        self.test_photo_upload_baseline()
        self.test_photo_upload_weekly()
        self.test_photo_upload_invalid_data()
        self.test_get_photos()
        
        print()
        print("🧠 RECOMMENDATION & PROGRESS TESTS")
        print("-" * 30)
        self.test_get_recommendations()
        self.test_get_progress()
        
        # Summary
        print()
        print("📋 TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for result in self.test_results if result["success"])
        total = len(self.test_results)
        
        print(f"Total Tests: {total}")
        print(f"Passed: {passed}")
        print(f"Failed: {total - passed}")
        print(f"Success Rate: {(passed/total)*100:.1f}%")
        
        if total - passed > 0:
            print("\n❌ FAILED TESTS:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  - {result['test']}: {result['details']}")
        
        print("\n🎯 CRITICAL FUNCTIONALITY STATUS:")
        
        # Check critical functionality
        critical_tests = [
            "User Registration", "User Login", "Get Current User",
            "Profile Update", "Baseline Photo Upload", "Weekly Photo Upload",
            "Photo Retrieval", "Recommendations", "Progress Tracking"
        ]
        
        critical_passed = 0
        for test_name in critical_tests:
            test_result = next((r for r in self.test_results if r["test"] == test_name), None)
            if test_result and test_result["success"]:
                critical_passed += 1
                print(f"  ✅ {test_name}")
            else:
                print(f"  ❌ {test_name}")
        
        print(f"\nCritical Functionality: {critical_passed}/{len(critical_tests)} working")
        
        return self.test_results

if __name__ == "__main__":
    tester = BeardForgeAPITester()
    results = tester.run_all_tests()