import { db } from "../db";
import { cities, hospitals, jobListings } from "../db/schema";
import { calculateDistance } from "../server/routes";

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

function generateSampleJobs(hospitalId: number, specialtyMultiplier: number = 1) {
  const sampleJobs = [];
  const durations = ["13 weeks", "26 weeks", "8 weeks", "16 weeks"];
  const shifts = ["Day", "Night", "Evening", "Rotating"];
  const departments = ["Main", "ICU", "ER", "Surgical Unit", "Outpatient", "Specialty Unit"];

  // Generate multiple jobs for each specialty
  MEDICAL_SPECIALTIES.forEach(specialty => {
    // Create more positions for critical specialties
    const numPositions = specialty === "Emergency" || specialty === "Critical Care"
      ? Math.max(1, Math.floor((4 + Math.floor(Math.random() * 3)) * specialtyMultiplier)) // 4-6 positions for critical specialties
      : Math.max(1, Math.floor((2 + Math.floor(Math.random() * 3)) * specialtyMultiplier)); // 2-4 positions for other specialties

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

    // Get all cities
    const allCities = await db.select().from(cities);
    console.log(`Found ${allCities.length} cities to generate hospitals and jobs for`);

    // Generate and insert jobs for each city with proper distribution
    let totalJobs = 0;
    let totalHospitals = 0;

    for (const city of allCities) {
      // Determine number of hospitals based on city size/importance
      const isMetro = ["New York", "Los Angeles", "Chicago", "Houston", "San Francisco"].includes(city.name);
      const numHospitals = isMetro ? 8 + Math.floor(Math.random() * 4) : 3 + Math.floor(Math.random() * 3);

      // Generate hospitals for this city
      for (let i = 0; i < numHospitals; i++) {
        // Create a hospital with location slightly offset from city center
        const offsetLat = (Math.random() - 0.5) * 0.1; // +/- 0.05 degrees lat
        const offsetLng = (Math.random() - 0.5) * 0.1; // +/- 0.05 degrees lng

        const hospitalLocation = {
          lat: city.location.lat + offsetLat,
          lng: city.location.lng + offsetLng
        };

        const [hospital] = await db.insert(hospitals).values({
          name: `${city.name} Medical Center ${i + 1}`,
          location: hospitalLocation,
          specialties: MEDICAL_SPECIALTIES,
          departments: ["Emergency", "Surgery", "ICU", "General"],
          created_at: new Date(),
          updated_at: new Date()
        }).returning();

        totalHospitals++;

        // Generate more jobs for metro areas
        const jobMultiplier = isMetro ? 1.5 : 1;
        const jobsForHospital = generateSampleJobs(hospital.id, jobMultiplier);
        await db.insert(jobListings).values(jobsForHospital);
        totalJobs += jobsForHospital.length;

        console.log(`Generated ${jobsForHospital.length} jobs for hospital: ${hospital.name}`);
      }
    }

    console.log(`Successfully seeded ${totalJobs} jobs for ${totalHospitals} hospitals across ${allCities.length} cities`);
  } catch (error) {
    console.error("Error seeding database:", error);
    process.exit(1);
  }
}

// Run the seed function
seed();