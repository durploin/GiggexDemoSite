import { db } from "../db";
import { cities, hospitals, jobListings } from "../db/schema";
import { eq } from "drizzle-orm";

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

// Helper to generate random offset within city bounds (roughly 5 mile radius)
function generateLocationOffset(): { lat: number; lng: number } {
  // ~0.07 degrees is roughly 5 miles
  const radius = 0.07;
  const angle = Math.random() * 2 * Math.PI;
  const r = Math.sqrt(Math.random()) * radius; // Square root for uniform distribution
  return {
    lat: Math.cos(angle) * r,
    lng: Math.sin(angle) * r
  };
}

function generateSampleJobs(hospitalId: number, cityTier: number) {
  const sampleJobs = [];
  const durations = ["13 weeks", "26 weeks", "8 weeks", "16 weeks"];
  const shifts = ["Day", "Night", "Evening", "Rotating"];
  const departments = ["Main", "ICU", "ER", "Surgical Unit", "Outpatient", "Specialty Unit"];

  // Adjust job count based on city tier
  const baseMultiplier = cityTier === 1 ? 1.5 : 
                        cityTier === 2 ? 1.2 : 1;

  // Generate jobs for each specialty
  MEDICAL_SPECIALTIES.forEach(specialty => {
    // More positions for critical specialties and higher tier cities
    const numPositions = specialty === "Emergency" || specialty === "Critical Care"
      ? Math.max(2, Math.floor((4 + Math.random() * 3) * baseMultiplier))
      : Math.max(1, Math.floor((2 + Math.random() * 3) * baseMultiplier));

    for (let i = 0; i < numPositions; i++) {
      // Higher base rates for critical specialties and tier 1 cities
      const tierBonus = cityTier === 1 ? 500 : cityTier === 2 ? 300 : 0;
      const baseRate = specialty === "Critical Care" || specialty === "Emergency"
        ? 3500 + tierBonus + Math.floor(Math.random() * 2000)
        : 2500 + tierBonus + Math.floor(Math.random() * 1500);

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

    // City tiers based on size/importance
    const tier1Cities = new Set(["New York", "Los Angeles", "Chicago", "San Francisco", "Boston"]);
    const tier2Cities = new Set(["Houston", "Miami", "Seattle", "Philadelphia", "Denver", "Austin"]);

    let totalJobs = 0;
    let totalHospitals = 0;

    for (const city of allCities) {
      const cityTier = tier1Cities.has(city.name) ? 1 : 
                      tier2Cities.has(city.name) ? 2 : 3;

      // Number of hospitals based on city tier
      const numHospitals = cityTier === 1 ? 6 + Math.floor(Math.random() * 3) : // 6-8 hospitals
                          cityTier === 2 ? 4 + Math.floor(Math.random() * 2) : // 4-5 hospitals
                          2 + Math.floor(Math.random() * 2); // 2-3 hospitals

      console.log(`Generating ${numHospitals} hospitals for ${city.name} (Tier ${cityTier})`);

      // Generate hospitals for this city
      for (let i = 0; i < numHospitals; i++) {
        const offset = generateLocationOffset();
        const hospitalLocation = {
          lat: city.location.lat + offset.lat,
          lng: city.location.lng + offset.lng
        };

        // Hospital name with city context
        const suffix = i === 0 ? "General Hospital" :
                      i === 1 ? "Medical Center" :
                      i === 2 ? "Memorial Hospital" :
                      `Hospital ${i + 1}`;

        const [hospital] = await db
          .insert(hospitals)
          .values({
            name: `${city.name} ${suffix}`,
            location: hospitalLocation,
            specialties: MEDICAL_SPECIALTIES,
            departments: ["Emergency", "Surgery", "ICU", "General"],
            created_at: new Date(),
            updated_at: new Date()
          })
          .returning();

        totalHospitals++;

        // Generate jobs based on city tier
        const jobsForHospital = generateSampleJobs(hospital.id, cityTier);
        await db.insert(jobListings).values(jobsForHospital);
        totalJobs += jobsForHospital.length;

        console.log(`Generated ${jobsForHospital.length} jobs for ${hospital.name}`);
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