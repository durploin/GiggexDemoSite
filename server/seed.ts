import { db } from "@db";
import { credentialCategories } from "@db/schema";

export async function seedCredentialCategories() {
  const categories = [
    {
      name: "Nursing License",
      description: "State-issued RN license and related documentation",
      required: true,
      displayOrder: 1,
    },
    {
      name: "BLS/ACLS Certification",
      description: "Basic Life Support and Advanced Cardiac Life Support certifications",
      required: true,
      displayOrder: 2,
    },
    {
      name: "Specialty Certifications",
      description: "Specialty-specific certifications (e.g., CCRN, CEN, PCCN)",
      required: false,
      displayOrder: 3,
    },
    {
      name: "Educational Records",
      description: "Nursing degree, transcripts, and continuing education certificates",
      required: true,
      displayOrder: 4,
    },
    {
      name: "Immunization Records",
      description: "Required vaccinations and health records",
      required: true,
      displayOrder: 5,
    },
    {
      name: "Employment History",
      description: "Previous employment verification and references",
      required: false,
      displayOrder: 6,
    },
    {
      name: "Background Checks",
      description: "Criminal background check and drug screening results",
      required: true,
      displayOrder: 7,
    },
    {
      name: "Professional References",
      description: "Letters of recommendation and professional references",
      required: false,
      displayOrder: 8,
    },
  ];

  // Insert categories one by one to handle conflicts
  for (const category of categories) {
    await db
      .insert(credentialCategories)
      .values({
        ...category,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: credentialCategories.name,
        set: {
          description: category.description,
          required: category.required,
          displayOrder: category.displayOrder,
          updatedAt: new Date(),
        },
      });
  }

  console.log("Credential categories seeded successfully");
}
