import { db } from "@db";
import { jobs } from "@db/schema";

const sampleJobs = [
  // New York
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
    title: "Anesthesia Nurse - Day Shift",
    hospital: "NYU Langone Medical Center",
    description: "CRNA position available for day shift in main OR",
    location: { lat: 40.7421, lng: -73.9740 },
    salary: 3200,
    duration: "13 weeks",
    specialty: "Anesthesia",
    requirements: "Current CRNA certification, 2+ years experience",
  },
  // Boston
  {
    title: "Anesthesia Nurse - Evening Shift",
    hospital: "Massachusetts General Hospital",
    description: "CRNA needed for evening shift coverage",
    location: { lat: 42.3626, lng: -71.0686 },
    salary: 3300,
    duration: "13 weeks",
    specialty: "Anesthesia",
    requirements: "Active CRNA license, 3+ years experience",
  },
  // Los Angeles
  {
    title: "Anesthesia Nurse - Rotating Shift",
    hospital: "Cedars-Sinai Medical Center",
    description: "CRNA position with rotating shift schedule",
    location: { lat: 34.0753, lng: -118.3804 },
    salary: 3400,
    duration: "13 weeks",
    specialty: "Anesthesia",
    requirements: "CRNA certification, 2+ years experience required",
  },
  // Miami
  {
    title: "Anesthesia Nurse - Night Shift",
    hospital: "Jackson Memorial Hospital",
    description: "Night shift CRNA position in surgical department",
    location: { lat: 25.7917, lng: -80.2127 },
    salary: 3100,
    duration: "13 weeks",
    specialty: "Anesthesia",
    requirements: "Current CRNA license, 2+ years experience",
  },
  // Cleveland
  {
    title: "Anesthesia Nurse - Day Shift",
    hospital: "Cleveland Clinic",
    description: "Day shift CRNA needed for main surgical center",
    location: { lat: 41.5032, lng: -81.6212 },
    salary: 3000,
    duration: "13 weeks",
    specialty: "Anesthesia",
    requirements: "Active CRNA certification, 3+ years experience",
  }
];

async function seed() {
  try {
    // Clear existing jobs first
    await db.delete(jobs);

    // Insert new jobs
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