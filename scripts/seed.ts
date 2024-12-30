import { db } from "../db";
import { cities, hospitals, jobs, users, type InsertJob, type InsertCity, type InsertHospital } from "../db/schema";
import { sql } from 'drizzle-orm';
import bcrypt from 'bcrypt';

const SALT_ROUNDS = 10;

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

async function generateSampleJobs(hospitalId: number, recruiterId: number): Promise<InsertJob[]> {
  const sampleJobs: InsertJob[] = [];
  const durations = ["13 weeks", "26 weeks", "8 weeks", "16 weeks"];
  const shifts = ["Day", "Night", "Evening", "Rotating"];
  const departments = ["Main", "ICU", "ER", "Surgical Unit", "Outpatient", "Specialty Unit"];

  // Generate multiple jobs for each specialty
  MEDICAL_SPECIALTIES.forEach(specialty => {
    // Create more positions for Anesthesia
    const numPositions = specialty === "Anesthesia" 
      ? 6 + Math.floor(Math.random() * 3) // 6-8 positions for Anesthesia
      : 3 + Math.floor(Math.random() * 3); // 3-5 positions for other specialties

    for (let i = 0; i < numPositions; i++) {
      const baseRate = specialty === "Anesthesia"
        ? 3500 + Math.floor(Math.random() * 2000) // $3500-$5500 for Anesthesia
        : 2500 + Math.floor(Math.random() * 1500); // $2500-$4000 for others

      const duration = durations[Math.floor(Math.random() * durations.length)];
      const shift = shifts[Math.floor(Math.random() * shifts.length)];
      const department = departments[Math.floor(Math.random() * departments.length)];

      const title = specialty === "Critical Care" ? "ICU Nurse" :
                   specialty === "Emergency" ? "ER Nurse" :
                   `${specialty} Nurse`;

      const position: InsertJob = {
        title: title,
        hospitalId: hospitalId,
        description: `Join our ${department} team as a ${title}. We're seeking experienced professionals.`,
        salary: baseRate.toString(),
        duration: duration,
        specialty: specialty,
        requirements: `2+ years ${specialty} experience, Active RN License, BLS/ACLS Certification${specialty === "Anesthesia" ? ", CRNA Certification" : ""}`,
        shiftType: shift,
        postedAt: new Date(),
        updatedAt: new Date(),
        status: 'open',
        postedBy: recruiterId,
      };

      sampleJobs.push(position);
    }
  });

  return sampleJobs;
}

async function seed() {
  try {
    console.log("Starting database seeding...");

    // Clear existing data first
    await db.execute(sql`
      TRUNCATE TABLE cities CASCADE;
    `);
    console.log("Cleared existing data");

    // Create admin user first
    console.log("Creating admin user...");
    const hashedPassword = await bcrypt.hash('1234', SALT_ROUNDS);
    const [admin] = await db.insert(users).values({
      username: 'admin',
      password: hashedPassword,
      email: 'admin@giggex.com',
      fullName: 'System Admin',
      role: 'admin',
      updatedAt: new Date()
    }).returning();
    console.log("Created admin user:", admin.id);

    // Create a recruiter user
    console.log("Creating recruiter user...");
    const [recruiter] = await db.insert(users).values({
      username: 'recruiter',
      password: hashedPassword,
      email: 'recruiter@giggex.com',
      fullName: 'Hospital Recruiter',
      role: 'hospital_recruiter',
      updatedAt: new Date()
    }).returning();
    console.log("Created recruiter user:", recruiter.id);

    // Create test nurse user
    console.log("Creating test nurse user...");
    const [nurse] = await db.insert(users).values({
      username: 'jay',
      password: hashedPassword,
      email: 'jay@example.com',
      fullName: 'Jay Wilson',
      role: 'nurse',
      specialties: ['Anesthesia', 'Critical Care', 'Surgery'],
      yearsOfExperience: 5,
      certifications: ['RN', 'CNOR'],
      defaultLocation: { lat: 37.7749, lng: -122.4194 },
      defaultLocationName: 'San Francisco',
      defaultRadius: 80,
      preferredShiftType: 'Day',
      updatedAt: new Date()
    }).returning();
    console.log("Created test nurse user:", nurse.id);

    // Insert cities
    console.log("Inserting cities...");
    const cityInserts = await Promise.all(
      CITIES.map(async city => {
        const [insertedCity] = await db.insert(cities).values(city).returning();
        return { id: insertedCity.id, name: insertedCity.name };
      })
    );
    console.log(`Inserted ${cityInserts.length} cities`);

    // Insert hospitals
    console.log("Inserting hospitals...");
    const hospitalInserts = await Promise.all(
      CITIES.map(async city => {
        const cityMatch = cityInserts.find(c => c.name === city.name);
        if (!cityMatch) {
          console.warn(`City not found for hospital: ${city.name}`);
          return null;
        }

        const [insertedHospital] = await db.insert(hospitals).values({
          name: `${city.name} Medical Center`,
          cityId: cityMatch.id,
          coordinates: city.coordinates,
          specialties: MEDICAL_SPECIALTIES,
          departments: ['Emergency', 'Surgery', 'ICU', 'General'],
          credentiallingRequirements: {
            basic: ['RN License', 'BLS Certification'],
            preferred: ['ACLS Certification']
          },
          createdAt: new Date(),
          updatedAt: new Date()
        }).returning();

        return insertedHospital;
      })
    );
    console.log(`Inserted ${hospitalInserts.filter(Boolean).length} hospitals`);

    // Generate and insert jobs for each hospital
    console.log("Generating and inserting jobs...");
    let totalJobs = 0;
    for (const hospital of hospitalInserts.filter(Boolean)) {
      if (!hospital) continue;

      const jobsForHospital = await generateSampleJobs(hospital.id, recruiter.id);
      await db.insert(jobs).values(jobsForHospital);
      totalJobs += jobsForHospital.length;
    }
    console.log(`Inserted ${totalJobs} jobs`);

    console.log("Database seeding completed successfully!");
  } catch (error) {
    console.error("Error seeding database:", error);
    process.exit(1);
  }
}

seed();