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

    // Get all job listings that don't have a specialty_id set
    const jobs = await db.select().from(jobListings).where(sql`specialty_id IS NULL`);

    // Create a mapping of job titles to specialty names
    const titleToSpecialtyMap = new Map([
      ['or nurse', 'Operating Room'],
      ['operating room nurse', 'Operating Room'],
      ['icu nurse', 'ICU'],
      ['intensive care nurse', 'ICU'],
      ['er nurse', 'Emergency'],
      ['emergency nurse', 'Emergency'],
      ['emergency room nurse', 'Emergency'],
      ['emergency department nurse', 'Emergency'],
      ['oncology nurse', 'Oncology'],
      ['pediatric nurse', 'Pediatrics'],
      ['neurology nurse', 'Neurology'],
      ['cardiac nurse', 'Cardiac'],
      ['cardiology nurse', 'Cardiac'],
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
      ['cath lab nurse', 'Cardiac Cath Lab'],
      ['critical care nurse', 'ICU'],
      ['trauma nurse', 'Emergency'],
      ['surgery nurse', 'Surgical'],
      ['clinical nurse specialist', 'Primary Care'],
      ['general medicine nurse', 'General Practice']
    ]);

    // Update each job with matching specialty ID
    let updatedCount = 0;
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

      if (specialtyName) {
        const specialtyId = specialtyMap.get(specialtyName.toLowerCase());

        if (specialtyId) {
          await db
            .update(jobListings)
            .set({ specialty_id: specialtyId })
            .where(sql`id = ${job.id}`);

          updatedCount++;
          console.log(`Updated job ${job.id} (${job.title}) with specialty ${specialtyName} (${specialtyId})`);
        }
      }
    }

    console.log(`Migration completed successfully. Updated ${updatedCount} jobs.`);

    // Print summary of unmapped jobs
    const unmappedJobs = await db.select({
      title: jobListings.title,
      count: sql<number>`count(*)`.mapWith(Number)
    })
    .from(jobListings)
    .where(sql`specialty_id IS NULL`)
    .groupBy(jobListings.title);

    if (unmappedJobs.length > 0) {
      console.log('\nUnmapped job titles:');
      unmappedJobs.forEach(job => {
        console.log(`${job.title}: ${job.count} positions`);
      });
    }

  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrateJobSpecialties();