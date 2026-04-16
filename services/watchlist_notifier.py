"""
Watchlist Stock Prediction Notifier
Sends WhatsApp notifications with stock predictions using Twilio
"""
import sys
import os
from pathlib import Path
from datetime import datetime
from twilio.rest import Client

# Add workspace root to Python path
workspace_root = Path(__file__).parent.parent
sys.path.insert(0, str(workspace_root))

from config.settings import Config
from services.price_pred import OptimizedPricePredictor

# Twilio Configuration from environment variables
TWILIO_ACCOUNT_SID = os.getenv('TWILIO_ACCOUNT_SID', '')
TWILIO_AUTH_TOKEN = os.getenv('TWILIO_AUTH_TOKEN', '')
TWILIO_WHATSAPP_NUMBER = os.getenv('TWILIO_WHATSAPP_NUMBER', 'whatsapp:+14155238886')
RECIPIENT_PHONE_NUMBER = os.getenv('RECIPIENT_PHONE_NUMBER', '')

# BSE Code to Yahoo Symbol mapping
STOCK_MAPPING = {
    '532540': 'TCS.NS',
    '500209': 'INFY.NS',
    '500325': 'RELIANCE.NS',
    '500010': 'HDFC.NS',
    '500180': 'HDFCBANK.NS',
    '532174': 'ICICIBANK.NS',
    '500696': 'HINDUNILVR.NS',
    '500875': 'ITC.NS',
    '500312': 'ORIENTBANK.NS',
    '532555': 'NTPC.NS'
}

# Watchlist - Add your BSE codes or Yahoo symbols here
WATCHLIST = [
    '532540',  # TCS
    '500209',  # Infosys
    '500325',  # Reliance
]


def convert_bse_to_yahoo(ticker: str) -> str:
    """Convert BSE code to Yahoo Finance symbol"""
    if ticker.isdigit() and ticker in STOCK_MAPPING:
        return STOCK_MAPPING[ticker]
    return ticker


def get_stock_name(symbol: str) -> str:
    """Extract readable stock name from Yahoo symbol"""
    name_map = {
        'TCS.NS': 'TCS',
        'INFY.NS': 'Infosys',
        'RELIANCE.NS': 'Reliance',
        'HDFC.NS': 'HDFC',
        'HDFCBANK.NS': 'HDFC Bank',
        'ICICIBANK.NS': 'ICICI Bank',
        'HINDUNILVR.NS': 'Hindustan Unilever',
        'ITC.NS': 'ITC',
        'ORIENTBANK.NS': 'Oriental Bank',
        'NTPC.NS': 'NTPC'
    }
    return name_map.get(symbol, symbol.replace('.NS', '').replace('.BO', ''))


def get_predictions_for_watchlist(watchlist: list) -> list:
    """Get predictions for all stocks in watchlist"""
    config = Config()
    predictor = OptimizedPricePredictor(config)
    
    predictions = []
    
    for ticker in watchlist:
        # Convert BSE code if needed
        yahoo_symbol = convert_bse_to_yahoo(ticker)
        stock_name = get_stock_name(yahoo_symbol)
        
        print(f"Fetching prediction for {stock_name} ({yahoo_symbol})...")
        
        try:
            # Train model for this specific stock first
            print(f"  Training model for {stock_name}...")
            accuracy = predictor.train_model(yahoo_symbol)
            
            if accuracy is None:
                print(f"  Failed to train model for {stock_name}")
                predictions.append({
                    'ticker': ticker,
                    'symbol': yahoo_symbol,
                    'name': stock_name,
                    'prediction': 'ERROR',
                    'confidence': 0,
                    'current_price': 'N/A'
                })
                continue
            
            print(f"  Model trained (accuracy: {accuracy:.1%})")
            
            # Get prediction
            result = predictor.predict_next_day(yahoo_symbol)
            
            if result is not None and 'prediction' in result:
                print(f"  Prediction: {result['prediction']} (confidence: {result['confidence']:.1%})")
                predictions.append({
                    'ticker': ticker,
                    'symbol': yahoo_symbol,
                    'name': stock_name,
                    'prediction': result['prediction'],
                    'confidence': result['confidence'],
                    'current_price': result.get('latest_close', 'N/A')
                })
            else:
                print(f"  Prediction failed for {stock_name}")
                predictions.append({
                    'ticker': ticker,
                    'symbol': yahoo_symbol,
                    'name': stock_name,
                    'prediction': 'ERROR',
                    'confidence': 0,
                    'current_price': 'N/A'
                })
        except Exception as e:
            print(f"  Error getting prediction for {stock_name}: {e}")
            import traceback
            print(f"  Traceback: {traceback.format_exc()}")
            predictions.append({
                'ticker': ticker,
                'symbol': yahoo_symbol,
                'name': stock_name,
                'prediction': 'ERROR',
                'confidence': 0,
                'current_price': 'N/A'
            })
    
    return predictions


def format_whatsapp_message(predictions: list) -> str:
    """Format predictions into WhatsApp message"""
    timestamp = datetime.now().strftime("%Y-%m-%d %I:%M %p")
    
    message = f"Stock Predictions - {timestamp}\n\n"
    
    for pred in predictions:
        name = pred['name']
        prediction = pred['prediction']
        confidence = pred['confidence']
        price = pred['current_price']
        
        # Add emoji based on prediction
        if prediction == 'UP':
            emoji = '↑'
        elif prediction == 'DOWN':
            emoji = '↓'
        elif prediction == 'STABLE':
            emoji = '→'
        else:
            emoji = '?'
        
        message += f"{emoji} {name}\n"
        message += f"   {prediction} ({confidence:.1%})\n"
        
        if price != 'N/A':
            message += f"   Price: Rs.{price:.2f}\n"
        
        message += "\n"
    
    return message.strip()


def send_whatsapp_notification(message: str) -> bool:
    """Send WhatsApp message via Twilio"""
    try:
        # Initialize Twilio client
        client = Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
        
        # Send WhatsApp message
        twilio_message = client.messages.create(
            body=message,
            from_=TWILIO_WHATSAPP_NUMBER,
            to=RECIPIENT_PHONE_NUMBER
        )
        
        print(f"\nWhatsApp message sent successfully!")
        print(f"Message SID: {twilio_message.sid}")
        print(f"Status: {twilio_message.status}")
        
        return True
        
    except Exception as e:
        print(f"\nFailed to send WhatsApp message: {e}")
        return False


def main():
    """Main function to run watchlist notifications"""
    print("=" * 60)
    print("WATCHLIST STOCK PREDICTION NOTIFIER")
    print("=" * 60)
    print(f"\nWatchlist: {', '.join(WATCHLIST)}")
    print(f"Recipient: {RECIPIENT_PHONE_NUMBER}")
    print("\n" + "-" * 60)
    
    # Get predictions
    print("\nFetching predictions...\n")
    predictions = get_predictions_for_watchlist(WATCHLIST)
    
    # Format message
    whatsapp_message = format_whatsapp_message(predictions)
    
    print("\n" + "=" * 60)
    print("WHATSAPP MESSAGE PREVIEW:")
    print("=" * 60)
    print(whatsapp_message)
    print("=" * 60)
    
    # Send WhatsApp
    print("\nSending WhatsApp notification...")
    success = send_whatsapp_notification(whatsapp_message)
    
    if success:
        print("\n✓ Notification sent successfully!")
    else:
        print("\n✗ Failed to send notification")
    
    print("\n" + "=" * 60)


if __name__ == "__main__":
    main()
