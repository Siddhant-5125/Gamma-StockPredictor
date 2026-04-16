import sys
from pathlib import Path

# Add workspace root to Python path
workspace_root = Path(__file__).parent
sys.path.insert(0, str(workspace_root))

from services.watchlist_notifier import (
    get_predictions_for_watchlist,
    format_whatsapp_message,
    send_whatsapp_notification,
    WATCHLIST,
    RECIPIENT_PHONE_NUMBER
)


def main():
    """Main function: Predict stocks and send WhatsApp notification"""
    print("=" * 60)
    print("STOCK PREDICTION & WHATSAPP NOTIFIER")
    print("=" * 60)
    print(f"\nWatchlist: {', '.join(WATCHLIST)}")
    print(f"Recipient: {RECIPIENT_PHONE_NUMBER}")
    print("\n" + "-" * 60)
    
    # Step 1: Get predictions for all stocks in watchlist
    print("\n[STEP 1] Fetching predictions for watchlist stocks...\n")
    predictions = get_predictions_for_watchlist(WATCHLIST)
    
    # Display predictions
    print("\n" + "=" * 60)
    print("PREDICTIONS SUMMARY:")
    print("=" * 60)
    for pred in predictions:
        status = "✓" if pred['prediction'] != 'ERROR' else "✗"
        print(f"{status} {pred['name']}: {pred['prediction']} ({pred['confidence']:.1%})")
    print("=" * 60)
    
    # Step 2: Format WhatsApp message
    print("\n[STEP 2] Formatting WhatsApp message...")
    whatsapp_message = format_whatsapp_message(predictions)
    
    print("\n" + "=" * 60)
    print("WHATSAPP MESSAGE PREVIEW:")
    print("=" * 60)
    print(whatsapp_message)
    print("=" * 60)
    
    # Step 3: Send WhatsApp notification
    print("\n[STEP 3] Sending WhatsApp notification...")
    success = send_whatsapp_notification(whatsapp_message)
    
    # Final status
    print("\n" + "=" * 60)
    if success:
        print("✓ NOTIFICATION SENT SUCCESSFULLY!")
    else:
        print("✗ NOTIFICATION FAILED")
    print("=" * 60 + "\n")


if __name__ == "__main__":
    main()
