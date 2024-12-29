import { db } from "../db";
import { jobs, type InsertJob } from "../db/schema";

const MEDICAL_SPECIALTIES = [
  "Critical Care",
  "Emergency",
  "Surgery",
  "Pediatrics",
  "Cardiology",
  "Oncology",
  "Labor & Delivery",
  "Neurology",
  "Trauma",
  "General Medicine",
  "Anesthesia",
  "Orthopedics"
];

const HOSPITALS = [
  {
    name: "Mount Sinai Hospital",
    location: { lat: 40.7900, lng: -73.9527 },
    city: "New York",
  },
  {
    name: "NYU Langone Medical Center",
    location: { lat: 40.7421, lng: -73.9739 },
    city: "New York",
  },
  {
    name: "Boston Children's Hospital",
    location: { lat: 42.3375, lng: -71.1043 },
    city: "Boston",
  },
  {
    name: "University of Miami Hospital",
    location: { lat: 25.7890, lng: -80.2149 },
    city: "Miami",
  },
  {
    name: "Northwestern Memorial Hospital",
    location: { lat: 41.8946, lng: -87.6205 },
    city: "Chicago",
  },
  {
    name: "Houston Methodist Hospital",
    location: { lat: 29.7070, lng: -95.4008 },
    city: "Houston",
  },
  {
    name: "UCHealth University of Colorado Hospital",
    location: { lat: 39.7446, lng: -104.8378 },
    city: "Denver",
  },
  {
    name: "Seattle Children's Hospital",
    location: { lat: 47.6632, lng: -122.2833 },
    city: "Seattle",
  },
  {
    name: "UCSF Medical Center",
    location: { lat: 37.7629, lng: -122.4577 },
    city: "San Francisco",
  },
  {
    name: "Cedars-Sinai Medical Center",
    location: { lat: 34.0758, lng: -118.3804 },
    city: "Los Angeles",
  },
  {
    name: "Cleveland Clinic",
    location: { lat: 41.5024, lng: -81.6210 },
    city: "Cleveland",
  }
];

function generateSampleJobs(): InsertJob[] {
  const sampleJobs: InsertJob[] = [];
  const durations = ["13 weeks", "26 weeks", "8 weeks", "16 weeks"];
  const shifts = ["Day", "Night", "Evening", "Rotating"];
  const departments = ["Main", "ICU", "ER", "Surgical Unit", "Outpatient", "Specialty Unit"];

  // Generate multiple jobs for each hospital
  HOSPITALS.forEach(hospital => {
    // Create jobs for each specialty
    MEDICAL_SPECIALTIES.forEach(specialty => {
      // Create 3-5 positions for each specialty at each hospital
      const numPositions = 3 + Math.floor(Math.random() * 3);

      for (let i = 0; i < numPositions; i++) {
        const baseRate = 2500 + Math.floor(Math.random() * 1500); // $2500-$4000
        const duration = durations[Math.floor(Math.random() * durations.length)];
        const shift = shifts[Math.floor(Math.random() * shifts.length)];
        const department = departments[Math.floor(Math.random() * departments.length)];

        const title = specialty === "Critical Care" ? "ICU Nurse" :
                     specialty === "Emergency" ? "ER Nurse" :
                     `${specialty} Nurse`;

        const position: InsertJob = {
          title: `${title} - ${shift} Shift`,
          hospital: hospital.name,
          description: `Join our ${department} team as a ${title}. We're seeking experienced professionals for our ${shift.toLowerCase()} shift position.`,
          location: hospital.location,
          salary: baseRate.toString(),
          duration: duration,
          specialty: specialty,
          requirements: `2+ years ${specialty} experience, Active RN License, BLS/ACLS Certification`,
          postedAt: new Date(),
        };

        sampleJobs.push(position);
      }
    });
  });

  return sampleJobs;
}

async function seed() {
  try {
    console.log("Clearing existing jobs...");
    await db.delete(jobs);
    console.log("Cleared existing jobs");

    console.log("Generating sample jobs...");
    const sampleJobs = generateSampleJobs();

    // Insert jobs in batches to avoid potential limitations
    const BATCH_SIZE = 50;
    for (let i = 0; i < sampleJobs.length; i += BATCH_SIZE) {
      const batch = sampleJobs.slice(i, i + BATCH_SIZE);
      await db.insert(jobs).values(batch);
      console.log(`Inserted batch of ${batch.length} jobs`);
    }

    console.log(`Database seeded with ${sampleJobs.length} jobs successfully!`);
  } catch (error) {
    console.error("Error seeding database:", error);
    process.exit(1);
  }
}

seed();