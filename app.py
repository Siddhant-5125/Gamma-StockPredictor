# app.py
from flask import Flask, request
from flask_cors import CORS
from config.settings import Config
from api.routes import api_bp
import logging


from whatsapp_bot import process_command
from twilio.twiml.messaging_response import MessagingResponse




def create_app():
    app = Flask(__name__)
    
    # Enable CORS for frontend communication and ngrok
    CORS(app, resources={
        r"/api/*": {
            "origins": ["*"],  # Allow all origins for ngrok compatibility
            "methods": ["GET", "POST", "OPTIONS","PUT", "DELETE"],
            "allow_headers": ["Content-Type", "Authorization"]
        },
        r"/whatsapp": {
            "origins": ["*"],  # Allow Twilio webhook
            "methods": ["POST", "OPTIONS"],
            "allow_headers": ["Content-Type"]
        }
    })
    
    # Configuration - create instance, not class
    app.config['TRADING_CONFIG'] = Config()  # Note the parentheses!
    
    # Register blueprints
    app.register_blueprint(api_bp, url_prefix='/api/v1')
    
    # Health check at root
    @app.route('/')
    def root():
        return {
            'service': 'Trading Analysis Backend',
            'version': '1.0.0',
            'status': 'running',
            'endpoints': {
                'health': '/api/v1/health',
                'stock_analysis': '/api/v1/analyze (POST)',
                'sentiment_analysis': '/api/v1/sentiment (POST)',
                'price_prediction': '/api/v1/price (POST)',
                'portfolio_simulator': '/api/v1/simulate-portfolio (POST)',
                'backtest_engine': '/api/v1/backtest (POST)',
                'risk_reward_calculator': '/api/v1/risk-reward (POST)',
                'best_opportunities': '/api/v1/risk-reward/best-opportunities (POST)',
                'market_status': '/api/v1/market-status (GET)',
                'watchlist_predictions': '/api/v1/watchlist/predictions (POST)'
            },
            'documentation': 'See FEATURES.txt for detailed API documentation'
        }
    
    @app.route('/whatsapp', methods=['POST'])
    def whatsapp_webhook():
        logger = logging.getLogger(__name__)
        logger.info(f"📱 WhatsApp webhook called")
        logger.info(f"Request data: {request.values}")
        
        incoming_msg = request.values.get('Body', '').strip()
        logger.info(f"Incoming message: {incoming_msg}")
        
        response_text = process_command(incoming_msg)
        logger.info(f"Response: {response_text}")
        
        resp = MessagingResponse()
        resp.message(response_text)
        return str(resp)
    
    return app

if __name__ == '__main__':
    app = create_app()
    config = app.config['TRADING_CONFIG']
    
    logging.basicConfig(level=logging.INFO)
    logger = logging.getLogger(__name__)
    
    logger.info(f"🚀 Starting Trading Backend on {config.API_HOST}:{config.API_PORT}")
    logger.info(f"📊 Supported stocks: {len(config.STOCK_MAPPING)}")
    
    # Log all registered routes
    logger.info("📍 Registered routes:")
    for rule in app.url_map.iter_rules():
        logger.info(f"  {rule.endpoint}: {rule.rule} [{', '.join(rule.methods - {'HEAD', 'OPTIONS'})}]")
    
    app.run(
        host=config.API_HOST,
        port=config.API_PORT,
        debug=config.DEBUG
    )