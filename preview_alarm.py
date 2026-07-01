import datetime
from alarm import job

def preview():
    print("--- ALARM PREVIEW MODE ---")
    print(f"Current System Time: {datetime.datetime.now()}")
    print("Simulating 9:00 AM alarm:")
    job("09:00", "medicine sert")
    print("\nSimulating 11:00 PM alarm:")
    job("23:00", "melatonin")
    print("--- PREVIEW COMPLETE ---")

if __name__ == "__main__":
    preview()
