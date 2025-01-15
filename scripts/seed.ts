import { db } from "../db";
import { cities, hospitals, jobListings } from "../db/schema";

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

function generateSampleJobs(hospitalId: number) {
  const sampleJobs = [];
  const durations = ["13 weeks", "26 weeks", "8 weeks", "16 weeks"];
  const shifts = ["Day", "Night", "Evening", "Rotating"];
  const departments = ["Main", "ICU", "ER", "Surgical Unit", "Outpatient", "Specialty Unit"];

  // Generate multiple jobs for each specialty
  MEDICAL_SPECIALTIES.forEach(specialty => {
    // Create more positions for critical specialties
    const numPositions = specialty === "Emergency" || specialty === "Critical Care"
      ? 4 + Math.floor(Math.random() * 3) // 4-6 positions for critical specialties
      : 2 + Math.floor(Math.random() * 3); // 2-4 positions for other specialties

    for (let i = 0; i < numPositions; i++) {
      const baseRate = specialty === "Critical Care" || specialty === "Emergency"
        ? 3500 + Math.floor(Math.random() * 2000) // $3500-$5500 for critical care
        : 2500 + Math.floor(Math.random() * 1500); // $2500-$4000 for others

      const duration = durations[Math.floor(Math.random() * durations.length)];
      const shift = shifts[Math.floor(Math.random() * shifts.length)];
      const department = departments[Math.floor(Math.random() * departments.length)];

      const title = specialty === "Critical Care" ? "ICU Nurse" :
                   specialty === "Emergency" ? "ER Nurse" :
                   `${specialty} Nurse`;

      sampleJobs.push({
        title: `${title} - ${shift} Shift`,
        hospital_id: hospitalId,
        description: `Join our ${department} team as a ${title}. We're seeking experienced professionals for our ${shift.toLowerCase()} shift position.`,
        salary: baseRate.toString(),
        duration: duration,
        specialty: specialty,
        requirements: `2+ years ${specialty} experience, Active RN License, BLS/ACLS Certification${specialty === "Critical Care" ? ", CCRN preferred" : ""}`,
        status: 'open',
        posted_at: new Date(),
        updated_at: new Date(),
      });
    }
  });

  return sampleJobs;
}

async function seed() {
  try {
    console.log("Starting database seeding...");

    // Get all hospitals
    const allHospitals = await db.select().from(hospitals);
    console.log(`Found ${allHospitals.length} hospitals to generate jobs for`);

    // Generate and insert jobs for each hospital
    let totalJobs = 0;
    for (const hospital of allHospitals) {
      const jobsForHospital = generateSampleJobs(hospital.id);
      await db.insert(jobListings).values(jobsForHospital);
      totalJobs += jobsForHospital.length;
      console.log(`Generated ${jobsForHospital.length} jobs for hospital: ${hospital.name}`);
    }

    console.log(`Successfully seeded ${totalJobs} jobs for ${allHospitals.length} hospitals`);
  } catch (error) {
    console.error("Error seeding database:", error);
    process.exit(1);
  }
}

// Run the seed function
seed();