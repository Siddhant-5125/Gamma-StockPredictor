import sqlite3
from typing import List, Dict

class WatchlistDB:
    """Simple stock watchlist database"""
    
    def __init__(self, db_path: str = "watchlist.db"):
        self.db_path = db_path
        self._create_table()
    
    def _create_table(self):
        """Create watchlist table"""
        conn = sqlite3.connect(self.db_path)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS watchlist (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                symbol TEXT NOT NULL UNIQUE,
                added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.commit()
        conn.close()
    
    def add_stock(self, symbol: str) -> Dict:
        """Add stock to watchlist"""
        try:
            conn = sqlite3.connect(self.db_path)
            conn.execute("INSERT INTO watchlist (symbol) VALUES (?)", (symbol,))
            conn.commit()
            conn.close()
            return {'success': True, 'message': f'Added {symbol}'}
        except sqlite3.IntegrityError:
            return {'success': False, 'message': f'{symbol} already in watchlist'}
        except Exception as e:
            return {'success': False, 'message': str(e)}
    
    def remove_stock(self, symbol: str) -> Dict:
        """Remove stock from watchlist"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.execute("DELETE FROM watchlist WHERE symbol = ?", (symbol,))
        conn.commit()
        deleted = cursor.rowcount
        conn.close()
        
        if deleted == 0:
            return {'success': False, 'message': f'{symbol} not found'}
        return {'success': True, 'message': f'Removed {symbol}'}
    
    def get_all_stocks(self) -> List[str]:
        """Get all stocks in watchlist"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.execute("SELECT symbol FROM watchlist ORDER BY added_at DESC")
        stocks = [row[0] for row in cursor.fetchall()]
        conn.close()
        return stocks
    
    def clear_watchlist(self) -> Dict:
        """Remove all stocks"""
        conn = sqlite3.connect(self.db_path)
        conn.execute("DELETE FROM watchlist")
        conn.commit()
        conn.close()
        return {'success': True, 'message': 'Watchlist cleared'}


def get_watchlist_db(db_path: str = "watchlist.db") -> WatchlistDB:
    """Get watchlist database instance"""
    return WatchlistDB(db_path)


if __name__ == "__main__":
    # Quick test
    db = WatchlistDB("test_watchlist.db")
    
    print("Adding stocks...")
    print(db.add_stock("TCS.NS"))
    print(db.add_stock("RELIANCE.NS"))
    print(db.add_stock("INFY.NS"))
    
    print("\nWatchlist:")
    for stock in db.get_all_stocks():
        print(f"  - {stock}")
    
    print("\nRemoving INFY.NS...")
    print(db.remove_stock("INFY.NS"))
    
    print("\nFinal watchlist:")
    for stock in db.get_all_stocks():
        print(f"  - {stock}")