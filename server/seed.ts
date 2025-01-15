import { db } from "@db";
import { cities } from "@db/schema";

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
    { name: "Phoenix", location: { lat: 33.4484, lng: -112.0740 } },
    { name: "Philadelphia", location: { lat: 39.9526, lng: -75.1652 } },
    { name: "Baltimore", location: { lat: 39.2904, lng: -76.6122 } },
    { name: "Long Island", location: { lat: 40.7539, lng: -73.7147 } },
    { name: "Staten Island", location: { lat: 40.5850, lng: -74.0847 } },
    { name: "Bronx", location: { lat: 40.8807, lng: -73.8780 } }
  ];

  // Insert cities one by one to handle conflicts
  for (const city of cityData) {
    await db
      .insert(cities)
      .values({
        ...city,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: cities.name,
        set: {
          location: city.location,
          updatedAt: new Date(),
        },
      });
  }

  console.log("Cities seeded successfully");
}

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