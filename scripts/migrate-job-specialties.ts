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

    // Create a mapping of job titles to specialty names
    const titleToSpecialtyMap = new Map([
      ['or nurse', 'Operating Room'],
      ['operating room nurse', 'Operating Room'],
      ['icu nurse', 'ICU'],
      ['intensive care nurse', 'ICU'],
      ['er nurse', 'Emergency Department'],
      ['emergency nurse', 'Emergency Department'],
      ['emergency room nurse', 'Emergency Department'],
      ['oncology nurse', 'Oncology'],
      ['pediatric nurse', 'Pediatrics'],
      ['neurology nurse', 'Neurology'],
      ['cardiac nurse', 'Cardiac'],
      ['psychiatric nurse', 'Psychiatric'],
      ['telemetry nurse', 'Telemetry'],
      ['med-surg nurse', 'Med-Surgical'],
      ['medical surgical nurse', 'Med-Surgical'],
      ['pacu nurse', 'PACU'],
      ['nicu nurse', 'NICU'],
      ['labor nurse', 'OB/Labor'],
      ['ob nurse', 'OB/Labor'],
      ['home health nurse', 'Home Health'],
      ['hospice nurse', 'Hospice'],
      ['cath lab nurse', 'Cardiac Cath Lab']
    ]);

    // Update each job with matching specialty ID
    for (const job of jobs) {
      const jobTitle = job.title.toLowerCase();
      let specialtyName = null;

      // Try to find a matching specialty from the job title
      for (const [titlePattern, mappedSpecialty] of titleToSpecialtyMap.entries()) {
        if (jobTitle.includes(titlePattern)) {
          specialtyName = mappedSpecialty;
          break;
        }
      }

      // If no match found from title mapping, try using the existing specialty field
      if (!specialtyName && job.specialty) {
        specialtyName = job.specialty;
      }

      if (specialtyName) {
        const specialtyId = specialtyMap.get(specialtyName.toLowerCase());

        if (specialtyId) {
          await db
            .update(jobListings)
            .set({ specialtyId })
            .where(sql`id = ${job.id}`);

          console.log(`Updated job ${job.id} (${job.title}) with specialty ${specialtyName} (${specialtyId})`);
        }
      }
    }

    console.log('Migration completed successfully');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrateJobSpecialties();