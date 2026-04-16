# test_api.py - Quick API Test Script
import requests
import json

def test_analyze_endpoint():
    """Test the /api/v1/analyze endpoint"""
    url = "http://localhost:5000/api/v1/analyze"
    
    # Test data
    payload = {
        "bse_code": "500325",  # Reliance Industries
        "days": 25
    }
    
    print(f"🚀 Testing POST {url}")
    print(f"📦 Request Body: {json.dumps(payload, indent=2)}")
    print("\n⏳ Sending request... (this may take 5-15 seconds)\n")
    
    try:
        response = requests.post(
            url,
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=30
        )
        
        print(f"📊 Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print("\n✅ SUCCESS! Response received:\n")
            print(f"Company: {data.get('company_name')}")
            print(f"BSE Code: {data.get('bse_code')}")
            print(f"Yahoo Symbol: {data.get('yahoo_symbol')}")
            
            if 'sentiment_analysis' in data:
                sentiment = data['sentiment_analysis']
                print(f"\n📈 Sentiment Analysis:")
                print(f"  - Overall Score: {sentiment.get('overall_score')}")
                print(f"  - Label: {sentiment.get('sentiment_label')}")
                print(f"  - Confidence: {sentiment.get('confidence')}")
                
            if 'price_prediction' in data:
                price = data['price_prediction']
                print(f"\n💹 Price Prediction:")
                print(f"  - Current: ₹{price.get('current_price')}")
                print(f"  - Predicted: ₹{price.get('predicted_price')}")
                print(f"  - Change: {price.get('predicted_change_percent')}%")
                print(f"  - Direction: {price.get('direction')}")
                
            if 'fused_signal' in data:
                signal = data['fused_signal']
                print(f"\n🎯 Trading Signal:")
                print(f"  - Action: {signal.get('action')}")
                print(f"  - Strength: {signal.get('strength')}")
                print(f"  - Confidence: {signal.get('confidence')}")
                print(f"  - Recommendation: {signal.get('recommendation')}")
            
            print(f"\n📰 Announcements Found: {len(data.get('announcements', []))}")
            
        else:
            print(f"\n❌ ERROR: {response.status_code}")
            print(response.json())
            
    except requests.exceptions.ConnectionError:
        print("❌ Connection Error: Is the Flask server running on http://localhost:5000?")
        print("   Run: python app.py")
    except requests.exceptions.Timeout:
        print("❌ Timeout: Request took too long (>30 seconds)")
    except Exception as e:
        print(f"❌ Error: {str(e)}")

def test_health_endpoint():
    """Test the health check endpoint"""
    url = "http://localhost:5000/api/v1/health"
    
    print(f"\n🏥 Testing GET {url}")
    
    try:
        response = requests.get(url, timeout=5)
        if response.status_code == 200:
            print("✅ Backend is healthy!")
            print(json.dumps(response.json(), indent=2))
        else:
            print(f"❌ Health check failed: {response.status_code}")
    except:
        print("❌ Backend is not running")

if __name__ == "__main__":
    print("="*60)
    print("🧪 Stock Prediction API Test")
    print("="*60)
    
    # Test health first
    test_health_endpoint()
    
    print("\n" + "="*60 + "\n")
    
    # Test main endpoint
    test_analyze_endpoint()
    
    print("\n" + "="*60)
    print("✅ Testing Complete!")
    print("="*60)
