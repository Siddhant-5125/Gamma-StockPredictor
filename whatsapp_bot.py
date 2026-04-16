"""
WhatsApp Bot for Stock Predictions
Responds to user messages and provides predictions for stocks in their watchlist
"""
from flask import Flask, request
from twilio.twiml.messaging_response import MessagingResponse
from twilio.rest import Client
from datetime import datetime
import os
import sys
from pathlib import Path

# Add workspace root to Python path
workspace_root = Path(__file__).parent
sys.path.insert(0, str(workspace_root))

from config.settings import Config
from services.price_pred import OptimizedPricePredictor
from watchlist import get_watchlist_db

# Initialize Flask app
app = Flask(__name__)

# Twilio Configuration
TWILIO_ACCOUNT_SID = os.getenv('TWILIO_ACCOUNT_SID', '')
TWILIO_AUTH_TOKEN = os.getenv('TWILIO_AUTH_TOKEN', '')
TWILIO_WHATSAPP_NUMBER = 'whatsapp:+14155238886'

# Initialize config
config = Config()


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
        'SBIN.NS': 'SBI',
        'NTPC.NS': 'NTPC',
        'WIPRO.NS': 'Wipro',
        'HCLTECH.NS': 'HCL Tech',
        'TECHM.NS': 'Tech Mahindra',
        'AXISBANK.NS': 'Axis Bank',
        'KOTAKBANK.NS': 'Kotak Bank'
    }
    return name_map.get(symbol, symbol.replace('.NS', '').replace('.BO', ''))


def get_predictions_for_watchlist_db() -> list:
    """Get predictions for all stocks in watchlist database"""
    db = get_watchlist_db()
    watchlist_stocks = db.get_all_stocks()
    
    if not watchlist_stocks:
        return None
    
    predictor = OptimizedPricePredictor(config, verbose=False)
    predictions = []
    
    print(f"\n🔍 Getting predictions for {len(watchlist_stocks)} stocks in watchlist...")
    
    for yahoo_symbol in watchlist_stocks:
        stock_name = get_stock_name(yahoo_symbol)
        
        try:
            # Train model
            print(f"  📊 {stock_name}...", end=" ")
            accuracy = predictor.train_model(yahoo_symbol)
            
            if accuracy is None:
                print("❌ Training failed")
                predictions.append({
                    'symbol': yahoo_symbol,
                    'name': stock_name,
                    'prediction': 'ERROR',
                    'confidence': 0,
                    'current_price': 'N/A'
                })
                continue
            
            # Get prediction
            result = predictor.predict_next_day(yahoo_symbol)
            
            if result and 'prediction' in result:
                print(f"✅ {result['prediction']} ({result['confidence']:.0%})")
                predictions.append({
                    'symbol': yahoo_symbol,
                    'name': stock_name,
                    'prediction': result['prediction'],
                    'confidence': result['confidence'],
                    'current_price': result.get('latest_close', 'N/A')
                })
            else:
                print("❌ Prediction failed")
                predictions.append({
                    'symbol': yahoo_symbol,
                    'name': stock_name,
                    'prediction': 'ERROR',
                    'confidence': 0,
                    'current_price': 'N/A'
                })
        except Exception as e:
            print(f"❌ Error: {str(e)[:50]}")
            predictions.append({
                'symbol': yahoo_symbol,
                'name': stock_name,
                'prediction': 'ERROR',
                'confidence': 0,
                'current_price': 'N/A'
            })
    
    return predictions


def format_predictions_message(predictions: list) -> str:
    """Format predictions into WhatsApp message"""
    if not predictions:
        return "Your watchlist is empty. Add stocks using the /add command."
    
    timestamp = datetime.now().strftime("%d %b %Y, %I:%M %p")
    
    message = f"📊 *Stock Predictions*\n_{timestamp}_\n\n"
    
    for pred in predictions:
        name = pred['name']
        prediction = pred['prediction']
        confidence = pred['confidence']
        price = pred['current_price']
        
        # Add emoji based on prediction
        if prediction == 'UP':
            emoji = '🟢'
            arrow = '↗️'
        elif prediction == 'DOWN':
            emoji = '🔴'
            arrow = '↘️'
        elif prediction == 'STABLE':
            emoji = '🟡'
            arrow = '→'
        else:
            emoji = '⚠️'
            arrow = '?'
        
        message += f"{emoji} *{name}*\n"
        message += f"   {arrow} {prediction}"
        
        if confidence > 0:
            message += f" ({confidence:.0%})"
        
        if price != 'N/A':
            message += f"\n   💰 ₹{price:.2f}"
        
        message += "\n\n"
    
    return message.strip()


def get_help_message() -> str:
    """Get help message with available commands"""
    return """*Stock Prediction Bot* 📈

*Available Commands:*

/predict - Get predictions for your watchlist
/list - Show all stocks in watchlist
/add <SYMBOL> - Add stock (e.g., /add TCS.NS)
/remove <SYMBOL> - Remove stock
/clear - Clear entire watchlist
/help - Show this help message

*Examples:*
• /predict
• /add RELIANCE.NS
• /add INFY.NS
• /remove TCS.NS
• /list"""


def process_command(message_text: str) -> str:
    """Process incoming WhatsApp command"""
    message_text = message_text.strip().lower()
    
    # Help command
    if message_text in ['/help', 'help', 'start', '/start']:
        return get_help_message()
    
    # Predictions command
    if message_text in ['/predict', 'predict', '/predictions', 'predictions']:
        predictions = get_predictions_for_watchlist_db()
        if predictions is None:
            return "❌ Your watchlist is empty!\n\nAdd stocks using:\n/add TCS.NS\n/add RELIANCE.NS"
        return format_predictions_message(predictions)
    
    # List watchlist
    if message_text in ['/list', 'list', '/watchlist', 'watchlist']:
        db = get_watchlist_db()
        stocks = db.get_all_stocks()
        if not stocks:
            return "📝 Your watchlist is empty.\n\nAdd stocks using: /add <SYMBOL>"
        
        stock_list = "\n".join([f"• {get_stock_name(s)} ({s})" for s in stocks])
        return f"📋 *Your Watchlist* ({len(stocks)} stocks)\n\n{stock_list}"
    
    # Add to watchlist
    if message_text.startswith('/add'):
        parts = message_text.split()
        if len(parts) < 2:
            return "❌ Usage: /add <SYMBOL>\n\nExample: /add TCS.NS"
        
        symbol = parts[1].upper()
        
        # Auto-append .NS for Indian NSE stocks if not present
        if not symbol.endswith('.NS') and not symbol.endswith('.BO'):
            symbol = f"{symbol}.NS"
        
        db = get_watchlist_db()
        result = db.add_stock(symbol)
        
        if result['success']:
            return f"✅ Added {get_stock_name(symbol)} ({symbol}) to watchlist"
        else:
            return f"❌ {result['message']}"
    
    # Remove from watchlist
    if message_text.startswith('/remove'):
        parts = message_text.split()
        if len(parts) < 2:
            return "❌ Usage: /remove <SYMBOL>\n\nExample: /remove TCS.NS"
        
        symbol = parts[1].upper()
        db = get_watchlist_db()
        result = db.remove_stock(symbol)
        
        if result['success']:
            return f"✅ Removed {get_stock_name(symbol)} from watchlist"
        else:
            return f"❌ {result['message']}"
    
    # Clear watchlist
    if message_text in ['/clear', 'clear']:
        db = get_watchlist_db()
        result = db.clear_watchlist()
        return f"✅ {result['message']}"
    
    # Default response
    return f"❓ Unknown command: '{message_text}'\n\nType /help to see available commands."


@app.route('/whatsapp', methods=['POST'])
def whatsapp_webhook():
    """Webhook to receive WhatsApp messages"""
    try:
        # Get incoming message
        incoming_msg = request.values.get('Body', '').strip()
        sender = request.values.get('From', '')
        
        print(f"\n📱 Message from {sender}: {incoming_msg}")
        
        # Process command
        response_text = process_command(incoming_msg)
        
        # Create Twilio response
        resp = MessagingResponse()
        resp.message(response_text)
        
        print(f"✅ Response sent: {response_text[:100]}...")
        
        return str(resp)
        
    except Exception as e:
        print(f"❌ Error processing message: {e}")
        import traceback
        traceback.print_exc()
        
        resp = MessagingResponse()
        resp.message("❌ Sorry, an error occurred. Please try again later.")
        return str(resp)


@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return {'status': 'healthy', 'service': 'whatsapp-bot', 'timestamp': datetime.now().isoformat()}


if __name__ == '__main__':
    print("\n" + "="*60)
    print("📱 WHATSAPP STOCK PREDICTION BOT")
    print("="*60)
    print("\n🚀 Starting Flask server...")
    print("📍 Webhook URL: http://localhost:5001/whatsapp")
    print("\n⚙️  Configure Twilio Webhook:")
    print("   1. Go to Twilio Console > WhatsApp Sandbox")
    print("   2. Set 'When a message comes in' to:")
    print("      https://your-ngrok-url.ngrok.io/whatsapp")
    print("\n💡 Use ngrok to expose local server:")
    print("   ngrok http 5001")
    print("\n" + "="*60 + "\n")
    
    app.run(host='0.0.0.0', port=5001, debug=True)
