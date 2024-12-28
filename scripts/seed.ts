import { db } from "@db";
import { jobs } from "@db/schema";

const sampleJobs = [
  {
    title: "ICU Nurse",
    hospital: "Mount Sinai Hospital",
    description: "Experienced ICU nurse needed for critical care unit",
    location: { lat: 40.7900, lng: -73.9527 },
    salary: 2800,
    duration: "13 weeks",
    specialty: "Critical Care",
    requirements: "3+ years ICU experience required",
  },
  {
    title: "ER Nurse",
    hospital: "NYU Langone Medical Center",
    description: "Emergency room nurse position available",
    location: { lat: 40.7421, lng: -73.9740 },
    salary: 2600,
    duration: "12 weeks",
    specialty: "Emergency",
    requirements: "2+ years ER experience required",
  },
  // More sample jobs will be added
];

async function seed() {
  try {
    for (const job of sampleJobs) {
      await db.insert(jobs).values(job);
    }
    console.log("Database seeded successfully!");
  } catch (error) {
    console.error("Error seeding database:", error);
    process.exit(1);
  }
}

seed();
