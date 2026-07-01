import schedule
import unittest
from alarm import job

class TestAlarm(unittest.TestCase):
    def setUp(self):
        schedule.clear()

    def test_scheduling(self):
        schedule.every().day.at("09:00").do(job, "09:00", "medicine sert")
        schedule.every().day.at("23:00").do(job, "23:00", "melatonin")

        jobs = schedule.get_jobs()
        self.assertEqual(len(jobs), 2)

        self.assertEqual(jobs[0].at_time.hour, 9)
        self.assertEqual(jobs[0].at_time.minute, 0)
        self.assertEqual(jobs[1].at_time.hour, 23)
        self.assertEqual(jobs[1].at_time.minute, 0)

        self.assertIn("medicine sert", jobs[0].job_func.args)
        self.assertIn("melatonin", jobs[1].job_func.args)

if __name__ == "__main__":
    unittest.main()
