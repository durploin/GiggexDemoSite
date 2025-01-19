import { db } from "@db";
import { credentialCategories, cities } from "@db/schema";

export async function seedCities() {
  const cityData = [
    { name: "San Francisco", location: { lat: 37.7749, lng: -122.4194 } },
    { name: "Los Angeles", location: { lat: 34.0522, lng: -118.2437 } },
    { name: "New York", location: { lat: 40.7128, lng: -74.0060 } },
    { name: "Boston", location: { lat: 42.3601, lng: -71.0589 } },
    { name: "Cleveland", location: { lat: 41.4993, lng: -81.6944 } },
    { name: "Chicago", location: { lat: 41.8781, lng: -87.6298 } },
    { name: "Rochester", location: { lat: 44.0121, lng: -92.4802 } },
    { name: "Nashville", location: { lat: 36.1627, lng: -86.7816 } },
    { name: "Houston", location: { lat: 29.7604, lng: -95.3698 } },
    { name: "Miami", location: { lat: 25.7617, lng: -80.1918 } },
    { name: "Denver", location: { lat: 39.7392, lng: -104.9903 } },
    { name: "Seattle", location: { lat: 47.6062, lng: -122.3321 } },
    { name: "Portland", location: { lat: 45.5155, lng: -122.6789 } },
    { name: "Austin", location: { lat: 30.2672, lng: -97.7431 } },
    { name: "Phoenix", location: { lat: 33.4484, lng: -112.0740 } }
  ];

  // Insert cities one by one to handle conflicts
  for (const city of cityData) {
    await db
      .insert(cities)
      .values({
        name: city.name,
        location: city.location,
        created_at: new Date(),
        updated_at: new Date(),
      })
      .onConflictDoUpdate({
        target: cities.name,
        set: {
          location: city.location,
          updated_at: new Date(),
        },
      });
  }

  console.log("Cities seeded successfully");
}

export async function seedCredentialCategories() {
  const categories = [
    {
      name: "Professional Identity",
      description: "Basic professional documentation and identification",
      required: true,
      displayOrder: 1,
      metadata: {
        documents: [
          "CV/Resume",
          "Government-Issued Photo ID",
          "NPI Number",
          "Work Visa/Green Card"
        ]
      }
    },
    {
      name: "Core Licensure",
      description: "Primary medical licenses and certifications",
      required: true,
      displayOrder: 2,
      metadata: {
        documents: [
          "State Medical License(s)",
          "DEA Certificate",
          "Board Certification(s)"
        ]
      }
    },
    {
      name: "Insurance & Liability",
      description: "Insurance coverage and claims history",
      required: true,
      displayOrder: 3,
      metadata: {
        documents: [
          "Malpractice Insurance Coverage",
          "Professional Liability Claims History"
        ]
      }
    },
    {
      name: "Health Records",
      description: "Personal health and immunization records",
      required: true,
      displayOrder: 4,
      metadata: {
        documents: [
          "Immunization Records",
          "TB Test Results",
          "Drug Screening Results",
          "Physical Examination Report",
          "Fit-for-Duty Statement",
          "Immunity Titers",
          "Flu Vaccination Proof",
          "COVID-19 Vaccination Documentation",
          "Fit Test for N95 Masks"
        ]
      }
    },
    {
      name: "Background Verification",
      description: "Background checks and references",
      required: true,
      displayOrder: 5,
      metadata: {
        documents: [
          "Background Check",
          "Criminal Record Check",
          "Child Abuse Clearance",
          "References",
          "Peer Reviews"
        ]
      }
    },
    {
      name: "Education & Training",
      description: "Educational qualifications and certifications",
      required: true,
      displayOrder: 6,
      metadata: {
        documents: [
          "Education Transcripts/Diplomas",
          "ACLS/BLS Certifications",
          "PALS/NRP Certifications",
          "CPR Certification",
          "Life Support Training Records",
          "Fluoroscopy Certification",
          "Specialty-Specific Certifications"
        ]
      }
    },
    {
      name: "Employment History",
      description: "Previous employment and privileges",
      required: true,
      displayOrder: 7,
      metadata: {
        documents: [
          "Employment Verification Letters",
          "Hospital Privileges History",
          "Procedure Logs",
          "Skills Checklist",
          "Employment Contract"
        ]
      }
    },
    {
      name: "Professional Affiliations",
      description: "Professional memberships and associations",
      required: false,
      displayOrder: 8,
      metadata: {
        documents: [
          "Professional Memberships"
        ]
      }
    },
    {
      name: "Compliance Training",
      description: "Required compliance certifications",
      required: true,
      displayOrder: 9,
      metadata: {
        documents: [
          "HIPAA Training Certification",
          "OSHA Training Certification",
          "Sexual Harassment Training Certification"
        ]
      }
    }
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
          metadata: category.metadata,
          updatedAt: new Date(),
        },
      });
  }

  console.log("Credential categories seeded successfully");
}