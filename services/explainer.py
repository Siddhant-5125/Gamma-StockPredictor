"""
Explainer Service - Generates explanations for trading signals
"""
from typing import Dict, List

class Explainer:
    """Generates human-readable explanations for model predictions"""
    
    def generate_reasoning(self, price_result: Dict, sentiment_result: Dict, signal_action: str, signal_strength: str) -> Dict:
        """
        Generate complete reasoning for trading signal
        
        Args:
            price_result: Price prediction with top_features and explanation
            sentiment_result: Sentiment analysis with top_headline
            signal_action: BUY/SELL/HOLD
            signal_strength: Strong/Moderate/Weak
        
        Returns:
            Dict with technical_explanation, top_contributing_factors, sentiment_context, recommendation_summary
        """
        reasoning = {
            'technical_explanation': price_result.get('explanation', 'Technical analysis based on historical price patterns.'),
            'top_contributing_factors': price_result.get('top_features', []),
            'sentiment_context': None,
            'recommendation_summary': ''
        }
        
        # Add sentiment context if available
        top_headline = sentiment_result.get('top_headline')
        if top_headline:
            sentiment_signal = sentiment_result.get('signal', 'neutral')
            impact = 'Positive' if sentiment_signal == 'bullish' else 'Negative' if sentiment_signal == 'bearish' else 'Neutral'
            reasoning['sentiment_context'] = {
                'headline': top_headline.get('headline', ''),
                'date': top_headline.get('date', ''),
                'impact': impact
            }
        
        # Generate recommendation summary
        explanation_first_sentence = reasoning['technical_explanation'].split('.')[0] if reasoning['technical_explanation'] else ''
        
        if signal_action == 'BUY':
            reasoning['recommendation_summary'] = f"{signal_strength} buy signal detected. {explanation_first_sentence}."
        elif signal_action == 'SELL':
            reasoning['recommendation_summary'] = f"{signal_strength} sell signal detected. {explanation_first_sentence}."
        else:
            reasoning['recommendation_summary'] = f"Hold recommendation. {explanation_first_sentence}."
        
        return reasoning
