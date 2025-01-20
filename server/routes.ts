import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import express from "express";
import { db } from "@db";
import multer from "multer";
import { sql } from "drizzle-orm";
import {
  jobListings,
  users,
  hospitals,
  jobApplications,
  professions,
  specialties,
  userSpecialties,
  cities,
  userApplications,
  shiftTypes,
  userShiftTypes,
  credentials,
  credentialDocuments,
  credentialCategories
} from "@db/schema";
import { eq, and, ne, desc, inArray, or, isNull } from "drizzle-orm";
import { uploadDocument, generateSasUrl, deleteDocument } from "./services/azure-storage";
import { analyzeDocument } from "./services/documentAnalysis";
import { processDocument } from "./services/documentProcessing";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

export function registerRoutes(app: Express): Server {
  // Setup authentication first
  setupAuth(app);

  // Middleware to ensure user is authenticated
  const requireAuth = (req: any, res: any, next: any) => {
    if (req.isAuthenticated()) {
      return next();
    }
    res.status(401).json({ error: "Not authenticated" });
  };

  // Get all cities
  app.get("/api/cities", async (req, res) => {
    try {
      const citiesList = await db
        .select({
          id: cities.id,
          name: cities.name,
          location: cities.location,
        })
        .from(cities)
        .orderBy(cities.name);

      return res.json(citiesList);
    } catch (error) {
      console.error('Error fetching cities:', error);
      res.status(500).json({
        error: "Failed to fetch cities",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add professions endpoint after the cities endpoint
  app.get("/api/professions", async (req, res) => {
    try {
      const professionsList = await db
        .select({
          id: professions.id,
          name: professions.name,
        })
        .from(professions)
        .orderBy(professions.name);

      return res.json(professionsList);
    } catch (error) {
      console.error('Error fetching professions:', error);
      res.status(500).json({
        error: "Failed to fetch professions",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Protected route example
  app.get("/api/user", requireAuth, async (req, res) => {
    try {
      const [user] = await db
        .select({
          id: users.id,
          username: users.username,
          email: users.email,
          role: users.role,
          hospitalId: users.hospitalId
        })
        .from(users)
        .where(eq(users.id, req.user.id))
        .limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      res.json(user);
    } catch (error) {
      console.error('Error fetching user:', error);
      res.status(500).json({
        error: "Failed to fetch user",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Shift Types Routes - Should mirror specialties exactly
  app.get("/api/shift-types", requireAuth, async (req, res) => {
    try {
      // If user is authenticated, include their selected shift types
      const userId = req.isAuthenticated() ? req.user.id : null;

      const query = db
        .select({
          id: shiftTypes.id,
          name: shiftTypes.name,
          code: shiftTypes.code,
          description: shiftTypes.description,
          // Only include isPrimary if user is authenticated
          ...(userId ? { isPrimary: userShiftTypes.isPrimary } : {})
        })
        .from(shiftTypes)
        .where(eq(shiftTypes.isActive, true));

      // If authenticated, join with user's shift types
      if (userId) {
        query.leftJoin(
          userShiftTypes,
          and(
            eq(userShiftTypes.shiftTypeId, shiftTypes.id),
            eq(userShiftTypes.userId, userId)
          )
        );
      }

      const shiftTypesList = await query.orderBy(shiftTypes.displayOrder);
      res.json(shiftTypesList);

    } catch (error) {
      console.error('Error fetching shift types:', error);
      res.status(500).json({
        error: "Failed to fetch shift types",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add new endpoint to manage user shift types
  app.post("/api/user/shift-types", requireAuth, async (req, res) => {
    try {
      const { shiftTypeIds } = req.body;

      // Begin transaction
      await db.transaction(async (tx) => {
        // Remove existing shift types for user
        await tx.delete(userShiftTypes)
          .where(eq(userShiftTypes.userId, req.user.id));

        // Add new shift types
        if (shiftTypeIds && shiftTypeIds.length > 0) {
          await tx.insert(userShiftTypes)
            .values(
              shiftTypeIds.map((shiftTypeId: number, index: number) => ({
                userId: req.user.id,
                shiftTypeId,
                isPrimary: index === 0 // First one is primary
              }))
            );
        }
      });

      // Fetch updated shift types
      const updatedShiftTypes = await db
        .select({
          id: shiftTypes.id,
          name: shiftTypes.name,
          code: shiftTypes.code,
          isPrimary: userShiftTypes.isPrimary,
        })
        .from(userShiftTypes)
        .innerJoin(shiftTypes, eq(userShiftTypes.shiftTypeId, shiftTypes.id))
        .where(eq(userShiftTypes.userId, req.user.id))
        .orderBy(userShiftTypes.isPrimary);

      res.json(updatedShiftTypes);

    } catch (error) {
      console.error('Error updating user shift types:', error);
      res.status(500).json({
        error: "Failed to update user shift types",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get user profile
  app.get("/api/user/profile", requireAuth, async (req, res) => {
    try {
      const [user] = await db
        .select({
          id: users.id,
          username: users.username,
          email: users.email,
          fullName: users.fullName,
          professionId: users.professionId,
          yearsOfExperience: users.yearsOfExperience,
          certifications: users.certifications,
          defaultLocationName: users.defaultLocationName,
          defaultRadius: users.defaultRadius,
          preferredShiftTypeId: users.preferredShiftTypeId,
          role: users.role,
        })
        .from(users)
        .where(eq(users.id, req.user.id))
        .limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Get user's specialties with full specialty information
      const userSpecialtiesList = await db
        .select({
          id: specialties.id,
          name: specialties.name,
        })
        .from(userSpecialties)
        .innerJoin(specialties, eq(userSpecialties.specialtyId, specialties.id))
        .where(eq(userSpecialties.userId, req.user.id));

      //Get User Shift Types
      const userShiftTypesList = await db
        .select({
          id: shiftTypes.id,
          name: shiftTypes.name,
          code: shiftTypes.code,
          isPrimary: userShiftTypes.isPrimary,
        })
        .from(userShiftTypes)
        .innerJoin(shiftTypes, eq(userShiftTypes.shiftTypeId, shiftTypes.id))
        .where(eq(userShiftTypes.userId, req.user.id));


      res.json({
        ...user,
        specialties: userSpecialtiesList,
        shiftTypes: userShiftTypesList
      });
    } catch (error) {
      console.error('Error fetching user profile:', error);
      res.status(500).json({
        error: "Failed to fetch user profile",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Update user profile
  app.put("/api/user/profile", requireAuth, async (req, res) => {
    try {
      const {
        email,
        fullName,
        professionId,
        specialtyIds,
        shiftTypeIds,
        yearsOfExperience,
        certifications,
        defaultLocationName,
        defaultRadius,
        preferred_city_id,
      } = req.body;

      // Begin transaction
      await db.transaction(async (tx) => {
        // Update user profile
        await tx
          .update(users)
          .set({
            email,
            fullName,
            professionId,
            yearsOfExperience,
            certifications,
            defaultLocationName,
            defaultRadius,
            preferred_city_id: preferred_city_id || null,
            updatedAt: new Date()
          })
          .where(eq(users.id, req.user.id));

        // Update specialties
        if (specialtyIds) {
          await tx
            .delete(userSpecialties)
            .where(eq(userSpecialties.userId, req.user.id));

          if (specialtyIds.length > 0) {
            await tx.insert(userSpecialties)
              .values(
                specialtyIds.map((specialtyId: number) => ({
                  userId: req.user.id,
                  specialtyId
                }))
              );
          }
        }

        // Update shift types
        if (shiftTypeIds) {
          await tx
            .delete(userShiftTypes)
            .where(eq(userShiftTypes.userId, req.user.id));

          if (shiftTypeIds.length > 0) {
            await tx.insert(userShiftTypes)
              .values(
                shiftTypeIds.map((shiftTypeId: number, index: number) => ({
                  userId: req.user.id,
                  shiftTypeId,
                  isPrimary: index === 0
                }))
              );
          }
        }
      });

      // Fetch updated user data with all relations
      const [updatedUser] = await db
        .select({
          id: users.id,
          username: users.username,
          email: users.email,
          fullName: users.fullName,
          professionId: users.professionId,
          yearsOfExperience: users.yearsOfExperience,
          certifications: users.certifications,
          defaultLocationName: users.defaultLocationName,
          defaultRadius: users.defaultRadius,
          preferred_city_id: users.preferred_city_id,
          role: users.role,
        })
        .from(users)
        .where(eq(users.id, req.user.id))
        .limit(1);

      if (!updatedUser) {
        return res.status(404).json({ error: "User not found" });
      }

      // Get updated specialties
      const userSpecialtiesList = await db
        .select({
          id: specialties.id,
          name: specialties.name,
        })
        .from(userSpecialties)
        .innerJoin(specialties, eq(userSpecialties.specialtyId, specialties.id))
        .where(eq(userSpecialties.userId, req.user.id));

      // Get updated shift types
      const userShiftTypesList = await db
        .select({
          id: shiftTypes.id,
          name: shiftTypes.name,
          code: shiftTypes.code,
          isPrimary: userShiftTypes.isPrimary,
        })
        .from(userShiftTypes)
        .innerJoin(shiftTypes, eq(userShiftTypes.shiftTypeId, shiftTypes.id))
        .where(eq(userShiftTypes.userId, req.user.id));

      // Return the complete user object with relations
      res.json({
        ...updatedUser,
        specialties: userSpecialtiesList,
        shiftTypes: userShiftTypesList
      });

    } catch (error) {
      console.error('Error updating user profile:', error);
      res.status(500).json({
        error: "Failed to update user profile",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get profession specialties
  app.get("/api/professions/:professionId/specialties", async (req, res) => {
    try {
      const professionId = parseInt(req.params.professionId);
      if (isNaN(professionId)) {
        return res.status(400).json({ error: "Invalid profession ID" });
      }

      const specialtiesList = await db
        .select({
          id: specialties.id,
          name: specialties.name
        })
        .from(specialties)
        .where(eq(specialties.professionId, professionId));

      res.json(specialtiesList);
    } catch (error) {
      console.error('Error fetching specialties:', error);
      res.status(500).json({
        error: "Failed to fetch specialties",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  app.get("/api/hospitals", async (req, res) => {
    try {
      const { lat, lng, radius = 50 } = req.query;
      console.log(`Fetching hospitals with filters:`, { lat, lng, radius });

      let query = db.select().from(hospitals);

      if (lat && lng) {
        const radiusInMeters = parseFloat(radius as string) * 1609.34; // Convert miles to meters
        query = query.where(
          sql`ST_DWithin(
            ST_SetSRID(ST_MakePoint((${hospitals.location}->>'lng')::float, (${hospitals.location}->>'lat')::float), 4326)::geography,
            ST_SetSRID(ST_MakePoint(${parseFloat(lng as string)}, ${parseFloat(lat as string)}), 4326)::geography,
            ${radiusInMeters}
          )`
        );
      }

      const hospitalsList = await query;
      console.log(`Found ${hospitalsList.length} hospitals${lat ? ` within ${radius} miles` : ''}`);

      return res.json(hospitalsList);
    } catch (error) {
      console.error('Error fetching hospitals:', error);
      res.status(500).json({
        error: "Failed to fetch hospitals",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add more detailed logging for specialty filter
  app.get("/api/jobs", async (req, res) => {
    try {
      const { lat, lng, radius = 50, specialty, shiftTypeId, hospitalId } = req.query;
      console.log("DEBUG: Received job search parameters:", {
        lat,
        lng,
        radius,
        specialty,
        shiftTypeId,
        hospitalId
      });

      let baseQuery = db
        .select({
          id: jobListings.id,
          title: jobListings.title,
          description: jobListings.description,
          salary: jobListings.salary,
          duration: jobListings.duration,
          requirements: jobListings.requirements,
          status: jobListings.status,
          shiftTypeId: jobListings.shift_type_id,
          shiftType: {
            id: shiftTypes.id,
            name: shiftTypes.name,
            code: shiftTypes.code,
          },
          specialty: jobListings.specialty,
          hospital_id: jobListings.hospital_id,
          posted_at: jobListings.posted_at,
          hospital: {
            id: hospitals.id,
            name: hospitals.name,
            location: hospitals.location,
          }
        })
        .from(jobListings)
        .innerJoin(hospitals, eq(jobListings.hospital_id, hospitals.id))
        .innerJoin(shiftTypes, eq(jobListings.shift_type_id, shiftTypes.id));

      // Build where conditions array
      const conditions = [];

      // If hospitalId is provided, filter by that specific hospital
      if (hospitalId) {
        conditions.push(eq(jobListings.hospital_id, parseInt(hospitalId as string)));
        console.log(`DEBUG: Filtering by hospital ID: ${hospitalId}`);
      }
      // Otherwise, if lat/lng provided, filter by location
      else if (lat && lng) {
        const radiusInMeters = parseFloat(radius as string) * 1609.34; // Convert miles to meters
        conditions.push(
          sql`ST_DWithin(
            ST_SetSRID(ST_MakePoint((${hospitals.location}->>'lng')::float, (${hospitals.location}->>'lat')::float), 4326)::geography,
            ST_SetSRID(ST_MakePoint(${parseFloat(lng as string)}, ${parseFloat(lat as string)}), 4326)::geography,
            ${radiusInMeters}
          )`
        );
        console.log(`DEBUG: Filtering by location: lat=${lat}, lng=${lng}, radius=${radius} miles`);
      } else {
        return res.status(400).json({ error: "Either hospitalId or location coordinates (lat/lng) must be provided" });
      }

      // Add specialty filter if provided
      if (specialty && specialty !== 'all') {
        console.log(`DEBUG: Adding specialty filter: ${specialty}`);
        conditions.push(eq(jobListings.specialty, specialty as string));
      }

      // Add shift type filter if provided
      if (shiftTypeId && shiftTypeId !== 'all') {
        console.log(`DEBUG: Adding shift type filter: ${shiftTypeId}`);
        conditions.push(eq(jobListings.shift_type_id, parseInt(shiftTypeId as string)));
      }

      // Apply all conditions using AND
      const query = conditions.length > 0
        ? baseQuery.where(and(...conditions))
        : baseQuery;

      // Execute query with ordering
      const jobs = await query.orderBy(desc(jobListings.posted_at));

      console.log(`DEBUG: Found ${jobs.length} jobs${hospitalId ? ` for hospital ${hospitalId}` : ' in nearby hospitals'}`);
      if (jobs.length > 0) {
        console.log("DEBUG: Sample job:", {
          id: jobs[0].id,
          hospital_id: jobs[0].hospital_id,
          title: jobs[0].title,
          specialty: jobs[0].specialty
        });
      }

      return res.json(jobs);

    } catch (error) {
      console.error('Error in GET /api/jobs:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create new job
  app.post("/api/jobs", requireAuth, async (req, res) => {
    try {
      if (!req.user?.role || req.user.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to manage jobs" });
      }

      const { title, description, salary, duration, requirements, specialty_id, shiftTypeId } = req.body;

      // Create the job listing with proper type checking
      const [newJob] = await db.insert(jobListings)
        .values({
          title,
          description,
          salary,
          duration,
          requirements,
          specialty_id,
          hospitalId: req.user.hospitalId!,
          status: 'open',
          shift_type_id: shiftTypeId,
          postedBy: req.user.id,
          postedAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      res.json(newJob);
    } catch (error) {
      console.error('Error creating job:', error);
      res.status(500).json({
        error: "Failed to create job",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get current applications
  app.get("/api/applications/current", requireAuth, async (req, res) => {
    try {
      const isAdmin = req.user?.role === 'admin' || req.user?.role === 'hospital_recruiter';

      const applications = await db
        .select({
          application: {
            id: jobApplications.id,
            appliedAt: jobApplications.appliedAt,
            updatedAt: jobApplications.updatedAt,
          },
          userApplication: {
            id: userApplications.id,
            status: userApplications.status,
            coverLetter: userApplications.coverLetter,
          },
          job: jobListings, // Select all job fields
          hospital: hospitals, // Select all hospital fields
          specialty: specialties // Select all specialty fields
        })
        .from(jobApplications)
        .innerJoin(userApplications, eq(jobApplications.userApplicationId, userApplications.id))
        .innerJoin(jobListings, eq(jobApplications.jobId, jobListings.id))
        .leftJoin(hospitals, eq(jobListings.hospital_id, hospitals.id))
        .leftJoin(specialties, eq(jobListings.specialty, specialties.name))
        .where(
          isAdmin
            ? eq(jobListings.hospital_id, req.user?.hospitalId!)
            : eq(userApplications.userId, req.user?.id!)
        )
        .orderBy(desc(jobApplications.updatedAt));

      res.json(applications);

    } catch (error) {
      console.error('Error fetching applications:', error);
      res.status(500).json({
        error: "Failed to fetch applications",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Submit job application
  app.post("/api/jobs/:jobId/apply", requireAuth, async (req, res) => {
    try {
      const jobId = parseInt(req.params.jobId);
      if (isNaN(jobId)) {
        return res.status(400).json({ error: "Invalid job ID" });
      }

      console.log(`Attempting to apply for job ID: ${jobId}`);

      // Check if job exists and is open
      const job = await db.select()
        .from(jobListings)
        .where(and(
          eq(jobListings.id, jobId),
          eq(jobListings.status, 'open')
        ))
        .limit(1);

      if (!job || job.length === 0) {
        console.log(`Job not found or not available: ${jobId}`);
        return res.status(404).json({
          error: "Job not found or no longer available",
          details: `Job ID ${jobId} does not exist or is not open for applications`
        });
      }

      // Check if user has already applied
      const existingApplication = await db.select()
        .from(jobApplications)
        .innerJoin(userApplications, eq(jobApplications.userApplicationId, userApplications.id))
        .where(and(
          eq(jobApplications.jobId, jobId),
          eq(userApplications.userId, req.user.id)
        ))
        .limit(1);

      if (existingApplication && existingApplication.length > 0) {
        return res.status(400).json({ error: "You have already applied for this job" });
      }

      // Create user application first
      const { coverLetter } = req.body;
      const [userApplication] = await db
        .insert(userApplications)
        .values({
          userId: req.user.id,
          status: 'pending',
          coverLetter: coverLetter || null,
        })
        .returning();

      // Create job application linked to user application
      const [application] = await db
        .insert(jobApplications)
        .values({
          jobId,
          userApplicationId: userApplication.id,
        })
        .returning();

      console.log(`Successfully created application for job ${jobId}`);

      res.json({
        success: true,
        message: "Application submitted successfully",
        application
      });

    } catch (error) {
      console.error('Error submitting application:', error);
      res.status(500).json({
        success: false,
        error: "Failed to submit application",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Withdraw application
  app.post("/api/applications/:applicationId/withdraw", requireAuth, async (req, res) => {
    try {
      const applicationId = parseInt(req.params.applicationId);
      if (isNaN(applicationId)) {
        return res.status(400).json({ error: "Invalid application ID" });
      }

      // Find the application and ensure it belongs to the user
      const [application] = await db
        .select({
          id: jobApplications.id,
          userApplicationId: jobApplications.userApplicationId,
        })
        .from(jobApplications)
        .innerJoin(userApplications, eq(jobApplications.userApplicationId, userApplications.id))
        .where(and(
          eq(jobApplications.id, applicationId),
          eq(userApplications.userId, req.user?.id!)
        ))
        .limit(1);

      if (!application) {
        return res.status(404).json({ error: "Application not found" });
      }

      // Update the application status to withdrawn
      await db
        .update(userApplications)
        .set({
          status: 'withdrawn',
          updatedAt: new Date()
        })
        .where(eq(userApplications.id, application.userApplicationId));

      res.json({
        success: true,
        message: "Application withdrawn successfully"
      });

    } catch (error) {
      console.error('Error withdrawing application:', error);
      res.status(500).json({
        error: "Failed to withdraw application",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Credentials Management Routes
  app.get("/api/credentials", requireAuth, async (req, res) => {
    try {
      const userCredentials = await db
        .select({
          credential: {
            id: credentials.id,
            title: credentials.title,
            description: credentials.description,
            status: credentials.status,
            issuingAuthority: credentials.issuingAuthority,
            issueDate: credentials.issueDate,
            expirationDate: credentials.expirationDate,
            identifier: credentials.identifier,
            verificationStatus: credentials.verificationStatus,
            createdAt: credentials.createdAt,
            updatedAt: credentials.updatedAt,
          },
          category: {
            id: credentialCategories.id,
            name: credentialCategories.name,
            description: credentialCategories.description,
            required: credentialCategories.required,
          },
        })
        .from(credentials)
        .innerJoin(credentialCategories, eq(credentials.categoryId, credentialCategories.id))
        .where(eq(credentials.userId, req.user.id))
        .orderBy(desc(credentials.updatedAt));

      res.json(userCredentials);
    } catch (error) {
      console.error('Error fetching credentials:', error);
      res.status(500).json({
        error: "Failed to fetch credentials",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get credential categories
  app.get("/api/credential-categories", requireAuth, async (req, res) => {
    try {
      const categories = await db
        .select()
        .from(credentialCategories)
        .orderBy(credentialCategories.displayOrder);

      res.json(categories);
    } catch (error) {
      console.error('Error fetching credential categories:', error);
      res.status(500).json({
        error: "Failed to fetch credential categories",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create new credential
  app.post("/api/credentials", requireAuth, async (req, res) => {
    try {
      const {
        title,
        description,
        categoryId,
        issuingAuthority,
        issueDate,
        expirationDate,
        identifier,
      } = req.body;

      const [newCredential] = await db
        .insert(credentials)
        .values({
          userId: req.user.id,
          title,
          description,
          categoryId,
          issuingAuthority,
          issueDate: issueDate ? new Date(issueDate) : null,
          expirationDate: expirationDate ? new Date(expirationDate) : null,
          identifier,
          status: 'pending',
          verificationStatus: 'pending',
        })
        .returning();

      res.json(newCredential);
    } catch (error) {
      console.error('Error creating credential:', error);
      res.status(500).json({
        error: "Failed to create credential",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Upload document for a credential
  app.post("/api/credentials/:credentialId/documents", requireAuth, upload.single('file'), async (req, res) => {
    try {
      const credentialId = parseInt(req.params.credentialId);
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      // Verify credential belongs to user - only check userId and credentialId
      const [credential] = await db
        .select()
        .from(credentials)
        .where(and(
          eq(credentials.id, credentialId),
          eq(credentials.userId, req.user?.id!)
        ))
        .limit(1);

      if (!credential) {
        return res.status(404).json({ error: "Credential not found" });
      }

      // Create document record first
      const [document] = await db
        .insert(credentialDocuments)
        .values({
          credential_id: credentialId,
          document_type: req.body.documentType || 'license',
          file_name: req.file.originalname,
          file_url: '', // Will be updated after blob storage upload
          mime_type: req.file.mimetype,
          file_size: req.file.size,
          uploaded_by: req.user?.id!,
          verification_status: 'pending',
          metadata: {},
          created_at: new Date(),
          updated_at: new Date()
        })
        .returning();

      // Upload to Azure Blob Storage
      const uploadResult = await uploadDocument(req.file, {
        userId: req.user?.id!,
        credentialId,
        documentId: document.id,
      });

      // Update document record with blob details
      await db
        .update(credentialDocuments)
        .set({
          blob_url: uploadResult.blobUrl,
          blob_container: uploadResult.blobContainer,
          blob_path: uploadResult.blobPath,
          file_url: uploadResult.blobUrl,
        })
        .where(eq(credentialDocuments.id, document.id));

      // Fetch all documents for this credential after upload
      const allDocuments = await db
        .select({
          id: credentialDocuments.id,
          credential_id: credentialDocuments.credential_id,
          document_type: credentialDocuments.document_type,
          file_name: credentialDocuments.file_name,
          file_url: credentialDocuments.file_url,
          mime_type: credentialDocuments.mime_type,
          file_size: credentialDocuments.file_size,
          verification_status: credentialDocuments.verification_status,
          created_at: credentialDocuments.created_at,
          blob_url: credentialDocuments.blob_url,
        })
        .from(credentialDocuments)
        .where(eq(credentialDocuments.credential_id, credentialId))
        .orderBy(desc(credentialDocuments.created_at));

      res.json({
        document: {
          ...document,
          blobUrl: uploadResult.blobUrl,
        },
        allDocuments // Include all documents in response
      });

    } catch (error) {
      console.error('Error uploading document:', error);
      res.status(500).json({
        error: "Failed to upload document",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get documents for a credential
  app.get("/api/credentials/:credentialId/documents", requireAuth, async (req, res) => {
    try {
      const credentialId = parseInt(req.params.credentialId);

      // Verify credential belongs to user
      const [credential] = await db
        .select()
        .from(credentials)
        .where(and(
          eq(credentials.id, credentialId),
          eq(credentials.userId, req.user?.id!)
        ))
        .limit(1);

      if (!credential) {
        return res.status(404).json({ error: "Credential not found" });
      }

      console.log(`Fetching documents for credential ${credentialId}`);

      // Get all documents for this credential with full details
      const documents = await db
        .select({
          id: credentialDocuments.id,
          credential_id: credentialDocuments.credential_id,
          document_type: credentialDocuments.document_type,
          file_name: credentialDocuments.file_name,
          file_url: credentialDocuments.file_url,
          mime_type: credentialDocuments.mime_type,
          file_size: credentialDocuments.file_size,
          verification_status: credentialDocuments.verification_status,
          verified_at: credentialDocuments.verified_at,
          created_at: credentialDocuments.created_at,
          updated_at: credentialDocuments.updated_at,
          blob_url: credentialDocuments.blob_url,
          guid: credentialDocuments.guid,
        })
        .from(credentialDocuments)
        .where(eq(credentialDocuments.credential_id, credentialId))
        .orderBy(desc(credentialDocuments.created_at));

      console.log(`Found ${documents.length} documents:`, documents);

      // For each document, generate a SAS URL for secure access
      const documentsWithUrls = await Promise.all(
        documents.map(async (doc) => {
          const result = {
            ...doc,
            url: doc.file_url || doc.blob_url, // Use file_url if available, fallback to blob_url
            downloadUrl: doc.file_url || doc.blob_url,
          };

          // Only generate SAS URL if we have a blob_url
          if (doc.blob_url) {
            const sasUrl = await generateSasUrl(doc.blob_url, {
              permissions: 'read',
              expiresInMinutes: 60,
            });
            result.url = sasUrl;
            result.downloadUrl = sasUrl;
          }

          return result;
        })
      );

      res.json(documentsWithUrls);

    } catch (error) {
      console.error('Error fetching credential documents:', error);
      res.status(500).json({
        error: "Failed to fetch credential documents",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Delete a document
  app.delete("/api/credentials/:credentialId/documents/:documentId", requireAuth, async (req, res) => {
    try {
      const credentialId = parseInt(req.params.credentialId);
      const documentId = parseInt(req.params.documentId);

      // Verify credential and document belong to user
      const [document] = await db
        .select()
        .from(credentialDocuments)
        .innerJoin(credentials, eq(credentialDocuments.credential_id, credentials.id))
        .where(and(
          eq(credentialDocuments.id, documentId),
          eq(credentialDocuments.credential_id, credentialId),
          eq(credentials.userId, req.user.id)
        ))
        .limit(1);

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Delete from Azure Blob Storage
      if (document.blob_path) {
        const deleteResult = await deleteDocument(document.blob_path);
        if (!deleteResult.deleted) {
          console.warn('Failed to delete blob:', deleteResult.error);
        }
      }

      // Delete document record
      await db
        .delete(credentialDocuments)
        .where(eq(credentialDocuments.id, documentId));

      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting document:', error);
      res.status(500).json({
        error: "Failed to delete document",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create the HTTP server
  const httpServer = createServer(app);
  return httpServer;
}