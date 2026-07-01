import schedule
import time
import datetime

def job(t, text):
    print(f"[{datetime.datetime.now()}] REMINDER: {text} at {t}", flush=True)

schedule.every().day.at("09:00").do(job, "09:00", "medicine sert")
schedule.every().day.at("23:00").do(job, "23:00", "melatonin")

if __name__ == "__main__":
    print("Alarm started...", flush=True)
    while True:
        schedule.run_pending()
        time.sleep(1) # check every second for responsiveness
