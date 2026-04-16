from google import genai
import requests
from datetime import datetime, timedelta
from typing import Dict, List, Optional
import os
import json
import time

class NewsMarketTrendAnalyzer:
    """
    Analyzes news from multiple sources and uses Gemini AI to generate
    market trend insights and investment suggestions based on current events.
    """
    
    def __init__(self, config):
        self.config = config
        
        # Configure Gemini AI using new SDK
        # The client gets the API key from the environment variable `GEMINI_API_KEY`
        try:
            self.client = genai.Client()
            self.model_name = "gemini-3-flash-preview"  # Using latest model
            print("✓ Gemini AI client initialized successfully")
        except Exception as e:
            raise ValueError(f"Failed to initialize Gemini AI: {e}. Make sure GEMINI_API_KEY is set in environment.")
        
        # News API configuration (using NewsAPI.org - free tier available)
        self.news_api_key = os.getenv('NEWS_API_KEY', '')
        self.news_api_base_url = 'https://newsapi.org/v2'
        
        # Alternative: GNews API (free tier)
        self.gnews_api_key = os.getenv('GNEWS_API_KEY', '')
        self.gnews_base_url = 'https://gnews.io/api/v4'
        
        # Cache for rate limiting
        self.cache = {}
        self.cache_duration = 300  # 5 minutes cache
        
    def fetch_financial_news(self, 
                            query: str = "stock market India", 
                            sources: List[str] = None,
                            days_back: int = 7,
                            max_articles: int = 50) -> List[Dict]:
        """
        Fetch financial news from multiple sources
        
        Args:
            query: Search query for news
            sources: List of news sources to search
            days_back: Number of days to look back
            max_articles: Maximum number of articles to fetch
            
        Returns:
            List of news articles with metadata
        """
        cache_key = f"{query}_{days_back}"
        
        # Check cache first
        if cache_key in self.cache:
            cached_data, timestamp = self.cache[cache_key]
            if time.time() - timestamp < self.cache_duration:
                print("✓ Using cached news data")
                return cached_data
        
        all_articles = []
        
        # Try NewsAPI first
        if self.news_api_key:
            articles = self._fetch_from_newsapi(query, days_back, max_articles)
            all_articles.extend(articles)
        
        # Try GNews API as backup
        if len(all_articles) < max_articles and self.gnews_api_key:
            articles = self._fetch_from_gnews(query, days_back, max_articles - len(all_articles))
            all_articles.extend(articles)
        
        # If no API keys, fetch from RSS feeds (free alternative)
        if not all_articles:
            articles = self._fetch_from_rss_feeds(query, days_back, max_articles)
            all_articles.extend(articles)
        
        # Cache the results
        self.cache[cache_key] = (all_articles, time.time())
        
        return all_articles[:max_articles]
    
    def _fetch_from_newsapi(self, query: str, days_back: int, max_articles: int) -> List[Dict]:
        """Fetch news from NewsAPI.org"""
        try:
            from_date = (datetime.now() - timedelta(days=days_back)).strftime('%Y-%m-%d')
            
            url = f"{self.news_api_base_url}/everything"
            params = {
                'q': query,
                'from': from_date,
                'sortBy': 'publishedAt',
                'language': 'en',
                'pageSize': min(max_articles, 100),
                'apiKey': self.news_api_key
            }
            
            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            articles = []
            for article in data.get('articles', []):
                articles.append({
                    'title': article.get('title', ''),
                    'description': article.get('description', ''),
                    'content': article.get('content', ''),
                    'url': article.get('url', ''),
                    'source': article.get('source', {}).get('name', 'Unknown'),
                    'published_at': article.get('publishedAt', ''),
                    'author': article.get('author', 'Unknown')
                })
            
            print(f"✓ Fetched {len(articles)} articles from NewsAPI")
            return articles
            
        except Exception as e:
            print(f"⚠ NewsAPI error: {e}")
            return []
    
    def _fetch_from_gnews(self, query: str, days_back: int, max_articles: int) -> List[Dict]:
        """Fetch news from GNews API"""
        try:
            url = f"{self.gnews_base_url}/search"
            params = {
                'q': query,
                'lang': 'en',
                'country': 'in',
                'max': min(max_articles, 100),
                'apikey': self.gnews_api_key
            }
            
            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            articles = []
            for article in data.get('articles', []):
                articles.append({
                    'title': article.get('title', ''),
                    'description': article.get('description', ''),
                    'content': article.get('content', ''),
                    'url': article.get('url', ''),
                    'source': article.get('source', {}).get('name', 'Unknown'),
                    'published_at': article.get('publishedAt', ''),
                    'author': 'Unknown'
                })
            
            print(f"✓ Fetched {len(articles)} articles from GNews")
            return articles
            
        except Exception as e:
            print(f"⚠ GNews error: {e}")
            return []
    
    def _fetch_from_rss_feeds(self, query: str, days_back: int, max_articles: int) -> List[Dict]:
        """
        Fetch news from free RSS feeds as fallback
        Uses feeds from Economic Times, Moneycontrol, etc.
        """
        try:
            import feedparser
            
            rss_feeds = [
                'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms',  # ET Markets
                'https://www.moneycontrol.com/rss/marketreports.xml',  # Moneycontrol
                'https://www.business-standard.com/rss/markets-106.rss',  # Business Standard
            ]
            
            articles = []
            for feed_url in rss_feeds:
                try:
                    feed = feedparser.parse(feed_url)
                    for entry in feed.entries[:max_articles]:
                        pub_date = entry.get('published', entry.get('updated', ''))
                        articles.append({
                            'title': entry.get('title', ''),
                            'description': entry.get('summary', ''),
                            'content': entry.get('description', ''),
                            'url': entry.get('link', ''),
                            'source': feed.feed.get('title', 'RSS Feed'),
                            'published_at': pub_date,
                            'author': 'Unknown'
                        })
                except Exception as e:
                    print(f"⚠ RSS feed error for {feed_url}: {e}")
                    continue
            
            print(f"✓ Fetched {len(articles)} articles from RSS feeds")
            return articles
            
        except ImportError:
            print("⚠ feedparser not installed. Install with: pip install feedparser")
            return []
        except Exception as e:
            print(f"⚠ RSS fetch error: {e}")
            return []
    
    def analyze_market_trends_with_gemini(self, 
                                          news_articles: List[Dict],
                                          stock_symbol: Optional[str] = None,
                                          sector: Optional[str] = None) -> Dict:
        """
        Use Gemini AI to analyze news and generate market trend insights
        
        Args:
            news_articles: List of news articles to analyze
            stock_symbol: Optional specific stock to focus on
            sector: Optional sector to focus on (e.g., 'Technology', 'Banking')
            
        Returns:
            Comprehensive market analysis with actionable insights
        """
        if not news_articles:
            return self._get_no_news_response()
        
        # Prepare news summary for Gemini
        news_summary = self._prepare_news_summary(news_articles)
        
        # Create comprehensive prompt for Gemini
        prompt = self._create_gemini_prompt(news_summary, stock_symbol, sector)
        
        try:
            # Generate analysis using Gemini with new SDK
            response = self.client.models.generate_content(
                model=self.model_name,
                contents=prompt
            )
            analysis_text = response.text
            
            # Parse Gemini's response into structured format
            structured_analysis = self._parse_gemini_response(analysis_text, news_articles)
            
            return structured_analysis
            
        except Exception as e:
            print(f"⚠ Gemini API error: {e}")
            return self._get_error_response(str(e))
    
    def _prepare_news_summary(self, articles: List[Dict]) -> str:
        """Prepare concise news summary for Gemini"""
        summaries = []
        for i, article in enumerate(articles[:30], 1):  # Limit to 30 articles
            title = article.get('title', '')
            desc = article.get('description', '')
            source = article.get('source', '')
            date = article.get('published_at', '')
            
            summaries.append(f"{i}. [{source}] {title}\n   {desc}\n   Date: {date}")
        
        return "\n\n".join(summaries)
    
    def _create_gemini_prompt(self, 
                             news_summary: str, 
                             stock_symbol: Optional[str],
                             sector: Optional[str]) -> str:
        """Create a detailed prompt for Gemini AI"""
        
        focus = ""
        if stock_symbol:
            focus = f"Focus specifically on {stock_symbol} stock."
        elif sector:
            focus = f"Focus specifically on the {sector} sector."
        
        prompt = f"""
You are an expert financial analyst. Analyze the following recent news articles and provide a comprehensive market trend analysis for beginner investors.

{focus}

NEWS ARTICLES:
{news_summary}

Please provide a detailed analysis in the following JSON format:

{{
    "overall_market_sentiment": "Bullish/Bearish/Neutral",
    "sentiment_score": <number between -1 to 1>,
    "confidence_level": "High/Medium/Low",
    
    "key_trends": [
        "Trend 1: <description>",
        "Trend 2: <description>",
        "Trend 3: <description>"
    ],
    
    "sectors_impacted": [
        {{
            "sector": "<sector name>",
            "impact": "Positive/Negative/Neutral",
            "reason": "<brief explanation>"
        }}
    ],
    
    "investment_recommendation": {{
        "action": "BUY/SELL/HOLD",
        "reasoning": "<detailed explanation for beginners>",
        "risk_level": "High/Medium/Low",
        "time_horizon": "Short-term/Medium-term/Long-term"
    }},
    
    "top_opportunities": [
        {{
            "opportunity": "<description>",
            "potential_stocks": ["STOCK1", "STOCK2"],
            "why": "<explanation>"
        }}
    ],
    
    "risks_to_watch": [
        "<risk 1>",
        "<risk 2>",
        "<risk 3>"
    ],
    
    "beginner_friendly_summary": "<2-3 sentence summary explaining how these news affect the market in simple terms>",
    
    "news_impact_examples": [
        {{
            "news_headline": "<headline>",
            "impact_on_market": "<explanation of how this specific news affects market>",
            "affected_stocks": ["STOCK1", "STOCK2"]
        }}
    ]
}}

Make the analysis beginner-friendly, avoid jargon, and explain the reasoning behind recommendations.
"""
        return prompt
    
    def _parse_gemini_response(self, response_text: str, articles: List[Dict]) -> Dict:
        """Parse Gemini's response into structured format and ensure news examples include URL and impact."""
        try:
            # Try to extract JSON from response
            start_idx = response_text.find('{')
            end_idx = response_text.rfind('}') + 1

            if start_idx != -1 and end_idx > start_idx:
                json_str = response_text[start_idx:end_idx]
                analysis = json.loads(json_str)
            else:
                # If no JSON found, create structured response from text
                analysis = {
                    'overall_market_sentiment': 'Neutral',
                    'sentiment_score': 0.0,
                    'confidence_level': 'Medium',
                    'key_trends': [],
                    'sectors_impacted': [],
                    'investment_recommendation': {
                        'action': 'HOLD',
                        'reasoning': response_text[:500],
                        'risk_level': 'Medium',
                        'time_horizon': 'Medium-term'
                    },
                    'top_opportunities': [],
                    'risks_to_watch': [],
                    'beginner_friendly_summary': response_text[:300],
                    'news_impact_examples': []
                }

            # Ensure metadata
            analysis['metadata'] = {
                'total_news_analyzed': len(articles),
                'analysis_timestamp': datetime.now().isoformat(),
                'news_sources': list(set(a.get('source', '') for a in articles)),
                'date_range': {
                    'from': min((a.get('published_at', '') for a in articles), default=''),
                    'to': max((a.get('published_at', '') for a in articles), default='')
                }
            }

            # Ensure sample_news includes url (already present in articles)
            analysis['sample_news'] = [
                {
                    'title': a.get('title', '') or a.get('headline', ''),
                    'source': a.get('source', ''),
                    'url': a.get('url', '') or a.get('attachment_url', ''),
                    'published_at': a.get('published_at', '') or a.get('date', '')
                }
                for a in articles[:10]
            ]

            # If Gemini didn't produce news_impact_examples (or they lack urls), generate from articles
            def _generate_news_examples_from_articles(n_articles: List[Dict], limit: int = 5):
                examples = []
                for a in n_articles[:limit]:
                    title = a.get('title') or a.get('headline') or ''
                    url = a.get('url') or a.get('attachment_url') or ''
                    content = (a.get('content') or a.get('description') or title).lower()
                    # simple heuristic for impact text
                    if any(k in content for k in ['profit', 'dividend', 'bonus', 'buyback', 'acquisition', 'won', 'award']):
                        impact_text = 'Positive: likely to support the stock / sector.'
                    elif any(k in content for k in ['loss', 'penalty', 'investigation', 'shutdown', 'default', 'sell-off', 'tariff', 'tariffs', 'drop', 'decline']):
                        impact_text = 'Negative: likely to create selling pressure or volatility.'
                    else:
                        impact_text = 'Neutral/uncertain: impact is unclear from the headline.'
                    examples.append({
                        'news_headline': title,
                        'url': url,
                        'impact_on_market': impact_text,
                        'affected_stocks': []
                    })
                return examples

            # Normalize existing examples
            existing_examples = analysis.get('news_impact_examples') or []
            # If any example missing url or impact, regenerate from articles
            need_generation = (
                not existing_examples
                or any(not ex.get('url') or not ex.get('impact_on_market') for ex in existing_examples)
            )
            if need_generation:
                analysis['news_impact_examples'] = _generate_news_examples_from_articles(articles, limit=5)
            else:
                # Ensure URL field exists in every returned example (map headlines to urls where possible)
                headline_to_url = { (a.get('title') or a.get('headline') or ''): (a.get('url') or a.get('attachment_url') or '') for a in articles }
                for ex in existing_examples:
                    if not ex.get('url'):
                        ex['url'] = headline_to_url.get(ex.get('news_headline', ''), '')
                    if not ex.get('impact_on_market'):
                        ex['impact_on_market'] = 'No explicit impact provided.'
                analysis['news_impact_examples'] = existing_examples

            return analysis

        except json.JSONDecodeError as e:
            print(f"⚠ Error parsing Gemini response as JSON: {e}")
            return {
                'overall_market_sentiment': 'Neutral',
                'sentiment_score': 0.0,
                'confidence_level': 'Low',
                'beginner_friendly_summary': response_text[:500],
                'raw_analysis': response_text,
                'error': 'Failed to parse structured response'
            }
    
    def get_stock_specific_news_impact(self, 
                                       bse_code: str, 
                                       stock_name: str,
                                       days_back: int = 7) -> Dict:
        """
        Get news impact analysis for a specific stock
        
        Args:
            bse_code: BSE stock code
            stock_name: Stock/company name
            days_back: Number of days to analyze
            
        Returns:
            Stock-specific news impact analysis
        """
        # Fetch news specific to this company
        company_news = self.fetch_financial_news(
            query=f"{stock_name} stock India",
            days_back=days_back,
            max_articles=30
        )
        
        # Also fetch general market news
        market_news = self.fetch_financial_news(
            query="Indian stock market",
            days_back=days_back,
            max_articles=20
        )
        
        # Combine both
        all_news = company_news + market_news
        
        # Analyze with Gemini
        analysis = self.analyze_market_trends_with_gemini(
            news_articles=all_news,
            stock_symbol=stock_name
        )
        
        return analysis
    
    def get_sector_trend_analysis(self, sector: str, days_back: int = 7) -> Dict:
        """
        Get sector-specific trend analysis
        
        Args:
            sector: Sector name (e.g., 'Technology', 'Banking', 'Energy')
            days_back: Number of days to analyze
            
        Returns:
            Sector-specific trend analysis
        """
        sector_news = self.fetch_financial_news(
            query=f"{sector} sector India stocks",
            days_back=days_back,
            max_articles=40
        )
        
        analysis = self.analyze_market_trends_with_gemini(
            news_articles=sector_news,
            sector=sector
        )
        
        return analysis
    
    def _get_no_news_response(self) -> Dict:
        """Return response when no news is available"""
        return {
            'overall_market_sentiment': 'Neutral',
            'sentiment_score': 0.0,
            'confidence_level': 'Low',
            'beginner_friendly_summary': 'No recent news available for analysis. Please try again later.',
            'key_trends': [],
            'sectors_impacted': [],
            'investment_recommendation': {
                'action': 'HOLD',
                'reasoning': 'Insufficient news data for recommendation',
                'risk_level': 'Unknown',
                'time_horizon': 'N/A'
            },
            'metadata': {
                'total_news_analyzed': 0,
                'analysis_timestamp': datetime.now().isoformat()
            }
        }
    
    def _get_error_response(self, error_msg: str) -> Dict:
        """Return response when an error occurs"""
        return {
            'error': True,
            'error_message': error_msg,
            'overall_market_sentiment': 'Neutral',
            'sentiment_score': 0.0,
            'beginner_friendly_summary': 'Unable to complete analysis due to an error. Please try again.',
            'metadata': {
                'analysis_timestamp': datetime.now().isoformat()
            }
        }


# Helper function for easy integration
def get_news_trend_analyzer(config):
    """Factory function to create NewsMarketTrendAnalyzer instance"""
    return NewsMarketTrendAnalyzer(config)


# Example usage
if __name__ == "__main__":
    # This is a demo/test section
    print("=" * 80)
    print("NEWS-BASED MARKET TREND ANALYZER - DEMO")
    print("=" * 80)
    
    # Mock config
    class MockConfig:
        pass
    
    try:
        analyzer = NewsMarketTrendAnalyzer(MockConfig())
        
        # Test 1: Fetch general market news
        print("\n1. Fetching general Indian stock market news...")
        news = analyzer.fetch_financial_news(query="Indian stock market", days_back=3, max_articles=10)
        print(f"   ✓ Found {len(news)} articles")
        
        if news:
            print("\n   Sample articles:")
            for i, article in enumerate(news[:3], 1):
                print(f"   {i}. {article['title'][:80]}...")
                print(f"      Source: {article['source']}")
        
        # Test 2: Analyze market trends
        if news:
            print("\n2. Analyzing market trends with Gemini AI...")
            analysis = analyzer.analyze_market_trends_with_gemini(news)
            
            print(f"\n   ✓ Analysis complete!")
            print(f"   • Overall Sentiment: {analysis.get('overall_market_sentiment', 'N/A')}")
            print(f"   • Confidence: {analysis.get('confidence_level', 'N/A')}")
            print(f"\n   • Summary for Beginners:")
            print(f"     {analysis.get('beginner_friendly_summary', 'N/A')}")
            
            if 'investment_recommendation' in analysis:
                rec = analysis['investment_recommendation']
                print(f"\n   • Investment Recommendation:")
                print(f"     Action: {rec.get('action', 'N/A')}")
                print(f"     Risk Level: {rec.get('risk_level', 'N/A')}")
        
        print("\n" + "=" * 80)
        print("✓ Demo completed successfully!")
        print("=" * 80)
        
    except ValueError as e:
        print(f"\n⚠ Configuration Error: {e}")
        print("\nTo use this feature, you need to set API keys:")
        print("  1. GEMINI_API_KEY - Get from https://aistudio.google.com/app/apikey")
        print("  2. NEWS_API_KEY (optional) - Get from https://newsapi.org/")
        print("  3. GNEWS_API_KEY (optional) - Get from https://gnews.io/")
        print("\nSet them as environment variables or in .env file")