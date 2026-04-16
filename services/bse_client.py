import requests
import json
from datetime import datetime, timedelta
from typing import List, Dict, Optional
import time
import random

class BSEClient:
    def __init__(self):
        self.base_url = "https://api.bseindia.com"
        self.headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Referer': 'https://www.bseindia.com/',
            'Accept': 'application/json, text/plain, */*',
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept-Encoding': 'gzip, deflate, br',
            'Connection': 'keep-alive',
        }
        self.session = requests.Session()
        self.session.headers.update(self.headers)
        
        # Configure retry strategy
        self.max_retries = 3
        self.base_delay = 2  # seconds
    
    def get_corporate_announcements(self, scrip_code: str, days: int = 25) -> List[Dict]:
        """
        Fetch corporate announcements for a given stock code with retry logic
        """
        # Calculate dates in YYYYMMDD format
        to_date = datetime.now()
        from_date = to_date - timedelta(days=days)
        
        str_to_date = to_date.strftime('%Y%m%d')
        str_from_date = from_date.strftime('%Y%m%d')
        
        url = f"{self.base_url}/BseIndiaAPI/api/AnnSubCategoryGetData/w"
        params = {
            'pageno': 1,
            'strCat': '-1',
            'strPrevDate': str_from_date,
            'strScrip': scrip_code,
            'strSearch': 'P',
            'strToDate': str_to_date,
            'strType': 'C',
            'subcategory': '-1'
        }
        
        # Retry logic with exponential backoff
        for attempt in range(self.max_retries):
            try:
                print(f"Attempt {attempt + 1}/{self.max_retries}: Fetching announcements for {scrip_code}")
                print(f"Date range: {str_from_date} to {str_to_date}")
                
                # Add random delay between retries to avoid being blocked
                if attempt > 0:
                    delay = self.base_delay * (2 ** attempt) + random.uniform(0, 1)
                    print(f"Waiting {delay:.2f} seconds before retry...")
                    time.sleep(delay)
                
                response = self.session.get(url, params=params, timeout=20)  # Increased timeout
                response.raise_for_status()
                
                data = response.json()
                
                announcements = []
                for item in data.get('Table', []):
                    # Parse the ISO timestamp from the response
                    news_timestamp = item.get('NEWS_DT', '')
                    if news_timestamp:
                        try:
                            # Convert ISO format to our desired format
                            dt = datetime.fromisoformat(news_timestamp.replace('Z', '+00:00'))
                            formatted_date = dt.strftime('%d-%b-%Y')
                            formatted_time = dt.strftime('%H:%M:%S')
                        except:
                            formatted_date = item.get('NEWS_DT', '')
                            formatted_time = item.get('DT_TM', '')
                    else:
                        formatted_date = item.get('NEWS_DT', '')
                        formatted_time = item.get('DT_TM', '')
                    
                    announcement = {
                        'news_id': item.get('NEWSID'),
                        'date': formatted_date,
                        'time': formatted_time,
                        'timestamp': f"{formatted_date} {formatted_time}",
                        'headline': item.get('HEADLINE', ''),
                        'description': item.get('NEWSSUB', ''),
                        'full_content': f"{item.get('NEWSSUB', '')}. {item.get('HEADLINE', '')}",
                        'scrip_code': scrip_code,
                        'company_name': item.get('SLONGNAME', ''),
                        'category': item.get('CATEGORYNAME', ''),
                        'subcategory': item.get('SUBCATNAME', ''),
                        'is_critical': bool(item.get('CRITICALNEWS', 0)),
                        'attachment_url': f"https://www.bseindia.com/xml-data/corpfiling/AttachLive/{item.get('ATTACHMENTNAME', '')}" if item.get('ATTACHMENTNAME') else None,
                        'announcement_type': item.get('ANNOUNCEMENT_TYPE', ''),
                        'pdf_flag': bool(item.get('PDFFLAG', 0))
                    }
                    announcements.append(announcement)
                
                print(f"✅ Successfully fetched {len(announcements)} announcements")
                return announcements
                
            except requests.exceptions.Timeout:
                print(f"⏰ Timeout on attempt {attempt + 1}")
                if attempt == self.max_retries - 1:
                    print("❌ All retries failed due to timeout")
                    return []
                    
            except requests.exceptions.ConnectionError as e:
                print(f"🔌 Connection error on attempt {attempt + 1}: {e}")
                if attempt == self.max_retries - 1:
                    print("❌ All retries failed due to connection issues")
                    return []
                    
            except requests.exceptions.HTTPError as e:
                print(f"🌐 HTTP error on attempt {attempt + 1}: {e}")
                if e.response.status_code in [403, 429]:
                    print("🛑 Server is blocking requests. Waiting longer...")
                    time.sleep(10)
                else:
                    break  # Don't retry on other HTTP errors
                    
            except json.JSONDecodeError as e:
                print(f"📄 JSON decode error on attempt {attempt + 1}: {e}")
                break  # Don't retry on JSON errors
                
            except Exception as e:
                print(f"⚠️ Unexpected error on attempt {attempt + 1}: {e}")
                if attempt == self.max_retries - 1:
                    return []
        
        return []

    def test_connection(self) -> bool:
        """Test if we can reach the BSE API"""
        try:
            print("Testing connection to BSE API...")
            response = self.session.get(
                f"{self.base_url}/BseIndiaAPI/api/AnnSubCategoryGetData/w",
                params={'strScrip': '500325', 'strPrevDate': '20241001', 'strToDate': '20241027'},
                timeout=10
            )
            return response.status_code == 200
        except:
            return False

    def get_multiple_stocks_announcements(self, scrip_codes: List[str], days: int = 7) -> Dict[str, List[Dict]]:
        """
        Fetch announcements for multiple stocks with delays between requests
        """
        results = {}
        for i, scrip_code in enumerate(scrip_codes):
            print(f"\nProcessing stock {i+1}/{len(scrip_codes)}: {scrip_code}")
            results[scrip_code] = self.get_corporate_announcements(scrip_code, days)
            
            # Add delay between requests to avoid rate limiting
            if i < len(scrip_codes) - 1:
                delay = random.uniform(2, 5)
                print(f"Waiting {delay:.2f} seconds before next request...")
                time.sleep(delay)
                
        return results

"""
TESTING
"""

"""
def test_bse_client():
    print("🧪 Testing BSE Client Implementation")
    print("=" * 60)
    
    client = BSEClient()
    
    # Test cases with different stock codes
    test_stocks = [
        ("500325", "RELIANCE INDUSTRIES"),
        ("500112", "SBI"),
        ("532215", "AXIS BANK"),
        ("532540", "TCS"),
        ("500180", "HDFC BANK"),
    ]
    
    for scrip_code, stock_name in test_stocks:
        print(f"\n📈 Testing {stock_name} (Code: {scrip_code})")
        print("-" * 50)
        
        try:
            # Test with 7-day lookback
            announcements = client.get_corporate_announcements(scrip_code, days=7)
            
            if announcements:
                print(f"✅ SUCCESS: Found {len(announcements)} announcements")
                
                # Display first 3 announcements as samples
                for i, ann in enumerate(announcements[:3]):
                    print(f"  {i+1}. [{ann['date']}] {ann['headline']}")
                    print(f"      Description: {ann['description'][:100]}...")
                    print(f"      Critical: {ann['is_critical']}")
                    print(f"      Category: {ann['category']}")
                    
            else:
                print("❌ NO ANNOUNCEMENTS: No data returned")
                
        except Exception as e:
            print(f"💥 ERROR: {e}")
            import traceback
            print(f"Traceback: {traceback.format_exc()}")
        
        time.sleep(2)
    
    # Test multiple stocks at once
    print(f"\n🎯 Testing Multiple Stocks Simultaneously")
    print("-" * 50)
    
    try:
        multiple_results = client.get_multiple_stocks_announcements(
            ["500325", "532215", "532540"], 
            days=3
        )
        
        for scrip_code, announcements in multiple_results.items():
            print(f"  {scrip_code}: {len(announcements)} announcements")
            
    except Exception as e:
        print(f"💥 ERROR in multiple stocks test: {e}")

def test_specific_dates():
    print(f"\n📅 Testing Specific Date Ranges")
    print("=" * 60)
    
    client = BSEClient()
    
    # You can modify this to test different date ranges
    test_cases = [
        ("500325", 1, "1 day lookback"),
        ("500325", 30, "30 day lookback"),
        ("500325", 90, "90 day lookback"),
    ]
    
    for scrip_code, days, description in test_cases:
        print(f"\nTesting {description}:")
        try:
            announcements = client.get_corporate_announcements(scrip_code, days=days)
            print(f"  Found {len(announcements)} announcements")
        except Exception as e:
            print(f"  Error: {e}")
        time.sleep(2)
        

def debug_response_structure():
    
    print(f"\n🔍 Debugging API Response Structure")
    print("=" * 60)
    
    client = BSEClient()
    
    to_date = datetime.now().strftime('%Y%m%d')
    from_date = (datetime.now() - timedelta(days=7)).strftime('%Y%m%d')
    
    url = f"https://api.bseindia.com/BseIndiaAPI/api/AnnSubCategoryGetData/w"
    params = {
        'pageno': 1,
        'strCat': '-1',
        'strPrevDate': from_date,
        'strScrip': '500325',
        'strSearch': 'P',
        'strToDate': to_date,
        'strType': 'C',
        'subcategory': '-1'
    }
    
    try:
        response = requests.get(url, params=params, headers=client.headers, timeout=15)
        print(f"Status Code: {response.status_code}")
        print(f"Response Headers: {dict(response.headers)}")
        
        data = response.json()
        print(f"\nJSON Structure:")
        print(f"Keys in response: {list(data.keys())}")
        
        if 'Table' in data and len(data['Table']) > 0:
            first_item = data['Table'][0]
            print(f"\nFirst item keys: {list(first_item.keys())}")
            print(f"First item sample:")
            for key, value in first_item.items():
                print(f"  {key}: {value}")
                
        if 'Table1' in data:
            print(f"\nTable1 data: {data['Table1']}")
            
    except Exception as e:
        print(f"Debug request failed: {e}")

if __name__ == "__main__":
    print("🚀 Starting BSE Client Tests")
    print("=" * 60)
    
    test_bse_client()
    
    test_specific_dates()
    
    print(f"\n🎉 All tests completed!")
    print("=" * 60)

"""