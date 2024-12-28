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
    title: "ER Nurse",
    hospital: "NYU Langone Medical Center",
    description: "Emergency room nurse position available",
    location: { lat: 40.7421, lng: -73.9740 },
    salary: 2600,
    duration: "12 weeks",
    specialty: "Emergency",
    requirements: "2+ years ER experience required",
  },
  // Boston
  {
    title: "OR Nurse",
    hospital: "Massachusetts General Hospital",
    description: "Operating room nurse needed for surgical unit",
    location: { lat: 42.3626, lng: -71.0686 },
    salary: 2900,
    duration: "13 weeks",
    specialty: "Surgery",
    requirements: "4+ years OR experience required",
  },
  // Chicago
  {
    title: "PICU Nurse",
    hospital: "Northwestern Memorial Hospital",
    description: "Pediatric ICU nurse position",
    location: { lat: 41.8946, lng: -87.6209 },
    salary: 2750,
    duration: "8 weeks",
    specialty: "Pediatrics",
    requirements: "3+ years PICU experience required",
  },
  // Los Angeles
  {
    title: "Cardiac Nurse",
    hospital: "Cedars-Sinai Medical Center",
    description: "Cardiac unit nurse needed",
    location: { lat: 34.0753, lng: -118.3804 },
    salary: 3100,
    duration: "10 weeks",
    specialty: "Cardiology",
    requirements: "2+ years cardiac care experience",
  },
  // Miami
  {
    title: "ER Nurse",
    hospital: "Jackson Memorial Hospital",
    description: "Emergency department position",
    location: { lat: 25.7917, lng: -80.2127 },
    salary: 2500,
    duration: "13 weeks",
    specialty: "Emergency",
    requirements: "3+ years ER experience required",
  },
  // Houston
  {
    title: "Oncology Nurse",
    hospital: "MD Anderson Cancer Center",
    description: "Oncology department nurse needed",
    location: { lat: 29.7070, lng: -95.3971 },
    salary: 2850,
    duration: "12 weeks",
    specialty: "Oncology",
    requirements: "3+ years oncology experience",
  },
  // San Francisco
  {
    title: "Labor & Delivery Nurse",
    hospital: "UCSF Medical Center",
    description: "L&D unit position available",
    location: { lat: 37.7629, lng: -122.4580 },
    salary: 3200,
    duration: "13 weeks",
    specialty: "Labor & Delivery",
    requirements: "2+ years L&D experience",
  },
  // Seattle
  {
    title: "Neuro ICU Nurse",
    hospital: "Harborview Medical Center",
    description: "Neurology ICU position",
    location: { lat: 47.6037, lng: -122.3215 },
    salary: 2950,
    duration: "12 weeks",
    specialty: "Neurology",
    requirements: "3+ years Neuro ICU experience",
  },
  // Denver
  {
    title: "Trauma Nurse",
    hospital: "Denver Health Medical Center",
    description: "Level I Trauma Center position",
    location: { lat: 39.7274, lng: -104.9903 },
    salary: 2700,
    duration: "13 weeks",
    specialty: "Trauma",
    requirements: "4+ years trauma experience",
  }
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