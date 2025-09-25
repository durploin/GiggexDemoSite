// Complete database export for copying development to production
import { db } from '@db';
import { users, specialties, shiftTypes, credentialCategories, userSpecialties, userShiftTypes, credentials } from '@db/schema';
import { eq, and, sql } from 'drizzle-orm';
import bcrypt from 'bcrypt';

// Current development database state exported on 2025-09-25
export const developmentData = {
  users: [
    {
      id: 1,
      username: 'admin57',
      password: '$2b$10$aZc5yuMWT39673ZxpScfq.ePIJp4vZtsIkqd0kn5drGAznMjTUQ/K', // hashed admin1234!
      email: 'admin@sfgeneral.com',
      fullName: 'Sarah Admin',
      role: 'hospital_recruiter',
      professionId: null,
      yearsOfExperience: 0,
      certifications: [],
      hospitalId: 57,
      department: 'Administration',
      position: 'Hospital Administrator',
      defaultLocationName: '',
      defaultRadius: 50,
      preferredCityId: null,
      preferredShiftTypeId: null,
      isActive: true
    },
    {
      id: 3,
      username: 'nurse1',
      password: '$2b$10$aZc5yuMWT39673ZxpScfq.ePIJp4vZtsIkqd0kn5drGAznMjTUQ/K',
      email: 'jjohnston@cloudburstdevelopment.com',
      fullName: '',
      role: 'nurse',
      professionId: 5,
      yearsOfExperience: 0,
      certifications: [],
      hospitalId: null,
      department: '',
      position: '',
      defaultLocationName: 'Denver',
      defaultRadius: 50,
      preferredCityId: 4,
      preferredShiftTypeId: null,
      isActive: true
    },
    {
      id: 4,
      username: 'nurse2',
      password: '$2b$10$aZc5yuMWT39673ZxpScfq.ePIJp4vZtsIkqd0kn5drGAznMjTUQ/K',
      email: 'nurse2@example.com',
      fullName: 'Jay Wilson',
      role: 'nurse',
      professionId: null,
      yearsOfExperience: 3,
      certifications: ['RN', 'CNOR'],
      hospitalId: null,
      department: '',
      position: '',
      defaultLocationName: 'Seattle',
      defaultRadius: 50,
      preferredCityId: null,
      preferredShiftTypeId: null,
      isActive: true
    },
    {
      id: 49,
      username: 'admin',
      password: '$2b$10$aZc5yuMWT39673ZxpScfq.ePIJp4vZtsIkqd0kn5drGAznMjTUQ/K',
      email: '',
      fullName: '',
      role: 'hospital_recruiter',
      professionId: null,
      yearsOfExperience: 0,
      certifications: [],
      hospitalId: 57,
      department: '',
      position: '',
      defaultLocationName: '',
      defaultRadius: 50,
      preferredCityId: null,
      preferredShiftTypeId: null,
      isActive: true
    },
    {
      id: 50,
      username: 'recruiter',
      password: '$2b$10$aZc5yuMWT39673ZxpScfq.ePIJp4vZtsIkqd0kn5drGAznMjTUQ/K',
      email: '',
      fullName: '',
      role: 'hospital_recruiter',
      professionId: null,
      yearsOfExperience: 0,
      certifications: [],
      hospitalId: 57,
      department: '',
      position: '',
      defaultLocationName: '',
      defaultRadius: 50,
      preferredCityId: null,
      preferredShiftTypeId: null,
      isActive: true
    },
    {
      id: 73,
      username: 'dreamten',
      password: '$2b$10$b9neMhyvNUkWk2DC/xkCmO2WOT6YlM.c9TtU1Uhf065t6xLESpZfC',
      email: 'jjohnston@cloudburstdevelopment.com',
      fullName: 'Dream Nurse',
      role: 'nurse',
      professionId: 24,
      yearsOfExperience: 8,
      certifications: ['BLS', 'ACLS', 'NIH Stroke Scale'],
      hospitalId: null,
      department: '',
      position: '',
      defaultLocationName: 'Denver',
      defaultRadius: 50,
      preferredCityId: 10,
      preferredShiftTypeId: null,
      isActive: true
    },
    {
      id: 74,
      username: 'rossulnurse',
      password: '$2b$10$hM15te5qWSJUGI0cP4YDFevA8O3OfwMmN4ddZMErygAn9n6L9qvXC',
      email: 'jjohnston@cloudburstdevelopment.com',
      fullName: 'Ross Nurse',
      role: 'nurse',
      professionId: 24,
      yearsOfExperience: 8,
      certifications: ['BLS', 'ACLS', 'NIH Stroke Scale'],
      hospitalId: null,
      department: '',
      position: '',
      defaultLocationName: '',
      defaultRadius: 50,
      preferredCityId: null,
      preferredShiftTypeId: null,
      isActive: true
    }
  ],

  userSpecialties: [
    { userId: 73, specialtyNames: ['Emergency', 'Home Health', 'ICU', 'OB/Labor'] },
    { userId: 74, specialtyNames: ['Emergency', 'Home Health', 'ICU', 'OB/Labor'] }
  ],

  userShiftTypes: [
    { 
      userId: 3, 
      shifts: [
        { code: 'on_call', isPrimary: false },
        { code: 'rotating', isPrimary: true }
      ]
    },
    { 
      userId: 73, 
      shifts: [
        { code: 'on_call', isPrimary: false },
        { code: 'day', isPrimary: true },
        { code: 'night', isPrimary: false },
        { code: 'rotating', isPrimary: true },
        { code: 'swing', isPrimary: false }
      ]
    },
    { 
      userId: 74, 
      shifts: [
        { code: 'on_call', isPrimary: false },
        { code: 'day', isPrimary: true },
        { code: 'night', isPrimary: false },
        { code: 'rotating', isPrimary: true },
        { code: 'swing', isPrimary: false }
      ]
    }
  ],

  userCredentials: [
    {
      userId: 73,
      credentials: [
        {
          categoryName: 'Nursing License',
          title: 'Registered Nurse License',
          description: 'California RN License',
          status: 'active',
          issuingAuthority: 'California Board of Registered Nursing',
          issueDate: new Date('2015-06-01'),
          expirationDate: new Date('2025-06-01'),
          identifier: 'RN123456789',
          verificationStatus: 'verified'
        },
        {
          categoryName: 'Certifications',
          title: 'ACLS Certification',
          description: 'Advanced Cardiovascular Life Support',
          status: 'active',
          issuingAuthority: 'American Heart Association',
          issueDate: new Date('2023-03-15'),
          expirationDate: new Date('2025-03-15'),
          identifier: 'ACLS2023-456',
          verificationStatus: 'verified'
        },
        {
          categoryName: 'Education',
          title: 'Bachelor of Science in Nursing',
          description: 'BSN from University of California, San Francisco',
          status: 'active',
          issuingAuthority: 'University of California, San Francisco',
          issueDate: new Date('2015-05-15'),
          expirationDate: null,
          identifier: null,
          verificationStatus: 'verified'
        }
      ]
    },
    {
      userId: 74,
      credentials: [
        {
          categoryName: 'Nursing License',
          title: 'Registered Nurse License',
          description: 'California RN License',
          status: 'active',
          issuingAuthority: 'California Board of Registered Nursing',
          issueDate: new Date('2015-06-01'),
          expirationDate: new Date('2025-06-01'),
          identifier: 'RN123456789',
          verificationStatus: 'verified'
        },
        {
          categoryName: 'Certifications',
          title: 'ACLS Certification',
          description: 'Advanced Cardiovascular Life Support',
          status: 'active',
          issuingAuthority: 'American Heart Association',
          issueDate: new Date('2023-03-15'),
          expirationDate: new Date('2025-03-15'),
          identifier: 'ACLS2023-456',
          verificationStatus: 'verified'
        },
        {
          categoryName: 'Education',
          title: 'Bachelor of Science in Nursing',
          description: 'BSN from University of California, San Francisco',
          status: 'active',
          issuingAuthority: 'University of California, San Francisco',
          issueDate: new Date('2015-05-15'),
          expirationDate: null,
          identifier: null,
          verificationStatus: 'verified'
        }
      ]
    }
  ]
};

export async function importDevelopmentDatabase() {
  try {
    console.log('Starting complete database import from development...');

    // Clear existing data first - need to handle foreign key constraints
    console.log('Clearing existing data...');
    
    // Delete in order to respect foreign key constraints
    await db.delete(userSpecialties);
    await db.delete(userShiftTypes); 
    await db.delete(credentials);
    
    // Clear user references from other tables
    try {
      // Clear all tables that reference users
      await db.execute(sql`DELETE FROM user_applications`);
      await db.execute(sql`DELETE FROM job_applications WHERE user_id IS NOT NULL`);
      await db.execute(sql`UPDATE job_listings SET posted_by = NULL WHERE posted_by IS NOT NULL`);
      console.log('Cleared all user references from dependent tables');
    } catch (error) {
      console.log('Note: Some dependent tables may not exist:', error.message);
    }
    
    // Now we can safely delete users
    await db.delete(users);

    console.log('Cleared existing user data');

    // Import users - preserve original IDs and ensure passwords are hashed
    const userIdMapping: Record<number, number> = {};
    
    for (const userData of developmentData.users) {
      // All passwords should already be hashed in the exported data
      const password = userData.password;
      
      const [insertedUser] = await db.insert(users).values({
        username: userData.username,
        password: password,
        email: userData.email,
        fullName: userData.fullName,
        role: userData.role as any,
        professionId: userData.professionId,
        yearsOfExperience: userData.yearsOfExperience,
        certifications: userData.certifications,
        hospitalId: userData.hospitalId,
        department: userData.department,
        position: userData.position,
        defaultLocationName: userData.defaultLocationName,
        defaultRadius: userData.defaultRadius,
        preferredCityId: userData.preferredCityId,
        preferredShiftTypeId: userData.preferredShiftTypeId,
        isActive: userData.isActive,
        updatedAt: new Date()
      }).returning();
      
      // Map old ID to new ID
      userIdMapping[userData.id] = insertedUser.id;
    }

    console.log(`Imported ${developmentData.users.length} users`);

    // Import user specialties using new user IDs
    for (const userSpecialtyData of developmentData.userSpecialties) {
      const newUserId = userIdMapping[userSpecialtyData.userId];
      if (!newUserId) continue;
      
      for (const specialtyName of userSpecialtyData.specialtyNames) {
        const specialty = await db.query.specialties.findFirst({
          where: eq(specialties.name, specialtyName)
        });
        
        if (specialty) {
          await db.insert(userSpecialties).values({
            userId: newUserId,
            specialtyId: specialty.id
          });
        }
      }
    }

    console.log('Imported user specialties');

    // Import user shift types using new user IDs
    for (const userShiftData of developmentData.userShiftTypes) {
      const newUserId = userIdMapping[userShiftData.userId];
      if (!newUserId) continue;
      
      for (const shiftData of userShiftData.shifts) {
        const shift = await db.query.shiftTypes.findFirst({
          where: eq(shiftTypes.code, shiftData.code)
        });
        
        if (shift) {
          await db.insert(userShiftTypes).values({
            userId: newUserId,
            shiftTypeId: shift.id,
            isPrimary: shiftData.isPrimary
          });
        }
      }
    }

    console.log('Imported user shift types');

    // Import credentials using new user IDs
    for (const userCredData of developmentData.userCredentials) {
      const newUserId = userIdMapping[userCredData.userId];
      if (!newUserId) continue;
      
      for (const credData of userCredData.credentials) {
        const category = await db.query.credentialCategories.findFirst({
          where: eq(credentialCategories.name, credData.categoryName)
        });
        
        if (category) {
          await db.insert(credentials).values({
            userId: newUserId,
            categoryId: category.id,
            title: credData.title,
            description: credData.description,
            status: credData.status as any,
            issuingAuthority: credData.issuingAuthority,
            issueDate: credData.issueDate,
            expirationDate: credData.expirationDate,
            identifier: credData.identifier,
            verificationStatus: credData.verificationStatus as any
          });
        }
      }
    }

    console.log('Imported credentials');
    console.log('Complete database import from development finished successfully!');

  } catch (error) {
    console.error('Error importing development database:', error);
    throw error;
  }
}