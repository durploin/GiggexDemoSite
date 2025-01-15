import { db } from "../db";
import { cities, hospitals, jobs, type InsertJob, type InsertCity, type InsertHospital } from "../db/schema";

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

// Available cities with their coordinates
const CITIES = [
  { name: "New York", coordinates: { lat: 40.7128, lng: -74.0060 } },
  { name: "Boston", coordinates: { lat: 42.3601, lng: -71.0589 } },
  { name: "Philadelphia", coordinates: { lat: 39.9526, lng: -75.1652 } },
  { name: "Baltimore", coordinates: { lat: 39.2904, lng: -76.6122 } },
  { name: "Cleveland", coordinates: { lat: 41.4993, lng: -81.6944 } },
  { name: "Chicago", coordinates: { lat: 41.8781, lng: -87.6298 } },
  { name: "Rochester", coordinates: { lat: 44.0121, lng: -92.4802 } },
  { name: "Nashville", coordinates: { lat: 36.1627, lng: -86.7816 } },
  { name: "Houston", coordinates: { lat: 29.7604, lng: -95.3698 } },
  { name: "Miami", coordinates: { lat: 25.7617, lng: -80.1918 } },
  { name: "Denver", coordinates: { lat: 39.7392, lng: -104.9903 } },
  { name: "Seattle", coordinates: { lat: 47.6062, lng: -122.3321 } },
  { name: "San Francisco", coordinates: { lat: 37.7749, lng: -122.4194 } },
  { name: "Los Angeles", coordinates: { lat: 34.0522, lng: -118.2437 } },
  { name: "Long Island", coordinates: { lat: 40.7539, lng: -73.7147 } },
  { name: "Staten Island", coordinates: { lat: 40.5850, lng: -74.0847 } },
  { name: "Bronx", coordinates: { lat: 40.8807, lng: -73.8780 } },
];

const HOSPITALS = [
  {
    name: "Mount Sinai Hospital",
    coordinates: { lat: 40.7900, lng: -73.9527 }
  },
  {
    name: "NYU Langone Medical Center",
    coordinates: { lat: 40.7421, lng: -73.9740 }
  },
  {
    name: "NewYork-Presbyterian Hospital",
    coordinates: { lat: 40.7644, lng: -73.9550 }
  },
  {
    name: "Memorial Sloan Kettering Cancer Center",
    coordinates: { lat: 40.7644, lng: -73.9577 }
  },
  {
    name: "Massachusetts General Hospital",
    coordinates: { lat: 42.3626, lng: -71.0686 }
  },
  {
    name: "Brigham and Women's Hospital",
    coordinates: { lat: 42.3355, lng: -71.1070 }
  },
  {
    name: "Beth Israel Deaconess Medical Center",
    coordinates: { lat: 42.3389, lng: -71.1031 }
  },
  {
    name: "Mayo Clinic Hospital - Saint Marys",
    coordinates: { lat: 44.0201, lng: -92.4674 }
  },
  {
    name: "Mayo Clinic Hospital - Methodist",
    coordinates: { lat: 44.0224, lng: -92.4666 }
  },
  {
    name: "Vanderbilt University Medical Center",
    coordinates: { lat: 36.1447, lng: -86.8027 }
  },
  {
    name: "TriStar Centennial Medical Center",
    coordinates: { lat: 36.1515, lng: -86.8096 }
  }
];

async function seed() {
  try {
    console.log("Starting database seeding...");

    // Insert hospitals directly from HOSPITALS array
    console.log("Inserting hospitals...");
    const hospitalInserts = await Promise.all(
      HOSPITALS.map(async hospital => {
        const [insertedHospital] = await db.insert(hospitals).values({
          name: hospital.name,
          coordinates: hospital.coordinates,
          specialties: MEDICAL_SPECIALTIES,
          departments: ['Emergency', 'Surgery', 'ICU', 'Administration', 'HR']
        }).returning();

        return insertedHospital;
      })
    );
    console.log(`Inserted ${hospitalInserts.filter(Boolean).length} hospitals`);

    // Generate a reasonable number of jobs for each hospital
    console.log("Generating and inserting jobs...");
    let totalJobs = 0;

    // Use pre-defined specialties and shifts for consistent job creation
    const shifts = ["Day", "Night", "Evening", "Rotating"];
    const durations = ["13 weeks", "26 weeks", "8 weeks", "16 weeks"];

    for (const hospital of hospitalInserts) {
      if (!hospital) continue;

      // Create 3-5 positions per specialty for each hospital
      for (const specialty of MEDICAL_SPECIALTIES) {
        const numPositions = 3 + Math.floor(Math.random() * 3);

        for (let i = 0; i < numPositions; i++) {
          const shift = shifts[Math.floor(Math.random() * shifts.length)];
          const duration = durations[Math.floor(Math.random() * durations.length)];
          const baseRate = 2500 + Math.floor(Math.random() * 1500);

          await db.insert(jobs).values({
            title: `${specialty} Nurse - ${shift} Shift`,
            hospitalId: hospital.id,
            description: `Join our team as a ${specialty} Nurse. We're seeking experienced professionals for our ${shift.toLowerCase()} shift position.`,
            salary: baseRate.toString(),
            duration: duration,
            specialty: specialty,
            requirements: `2+ years ${specialty} experience, Active RN License, BLS/ACLS Certification`,
            postedAt: new Date(),
          });
          totalJobs++;
        }
      }
    }
    console.log(`Inserted ${totalJobs} jobs`);

    console.log("Database seeding completed successfully!");
  } catch (error) {
    console.error("Error seeding database:", error);
    process.exit(1);
  }
}

seed();