import { db } from "../db";
import { jobListings, specialties } from "@db/schema";
import { sql } from "drizzle-orm";

async function migrateJobSpecialties() {
  try {
    // First add the specialty_id column if it doesn't exist
    await db.execute(sql`
      ALTER TABLE job_listings 
      ADD COLUMN IF NOT EXISTS specialty_id INTEGER REFERENCES specialties(id);
    `);

    // Get all specialties for mapping
    const specialtiesList = await db.select().from(specialties);
    const specialtyMap = new Map(specialtiesList.map(s => [s.name.toLowerCase(), s.id]));

    // Get all job listings
    const jobs = await db.select().from(jobListings);

    // Update each job with matching specialty ID
    for (const job of jobs) {
      const specialtyName = job.specialty.toLowerCase();
      const specialtyId = specialtyMap.get(specialtyName);
      
      if (specialtyId) {
        await db
          .update(jobListings)
          .set({ specialtyId })
          .where(sql`id = ${job.id}`);
      }
    }

    console.log('Migration completed successfully');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrateJobSpecialties();
