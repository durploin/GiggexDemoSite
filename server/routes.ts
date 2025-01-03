import type { Express } from "express";
import { createServer, type Server } from "http";
import { db } from "@db";
import express from 'express';
import path from 'path';
import fs from 'fs/promises';
import { setupAuth } from "./auth";
import {
  jobs,
  users,
  hospitals,
  jobApplications,
  cities,
  cityHospitals,
  hospitalJobs,
  type InsertHospital,
  type InsertJob,
} from "@db/schema";
import { eq, sql, ne, and, desc, or } from "drizzle-orm";
import { uploadDocument, generateSasUrl } from "./services/azure-storage";
import { v4 as uuidv4 } from 'uuid';
import multer from "multer";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Helper function to check if Azure storage is enabled
function isAzureStorageEnabled() {
  return !!process.env.AZURE_STORAGE_CONNECTION_STRING;
}

export function registerRoutes(app: Express): Server {
  // Setup authentication first
  setupAuth(app);

  // Ensure uploads directory exists
  const uploadsDir = path.join(process.cwd(), 'uploads', 'credentials');
  fs.mkdir(uploadsDir, { recursive: true }).catch(console.error);

  // Serve static files from uploads directory
  app.use('/uploads/credentials', express.static(path.join(process.cwd(), 'uploads', 'credentials')));

  // Document upload endpoint
  app.post("/api/credentials/:credentialId/documents", upload.single('file'), async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const credentialId = parseInt(req.params.credentialId);
      if (isNaN(credentialId)) {
        return res.status(400).json({ error: "Invalid credential ID" });
      }

      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      let fileUrl;
      let storagePath;
      let azureStorageInfo = null;

      // Try Azure upload first if configured
      if (isAzureStorageEnabled()) {
        try {
          console.log('Attempting Azure upload...');
          azureStorageInfo = await uploadDocument(req.file);
          fileUrl = azureStorageInfo.blobUrl;
          storagePath = azureStorageInfo.blobPath;
          console.log('Azure upload successful:', azureStorageInfo);
        } catch (error) {
          console.error('Azure upload failed, falling back to local storage:', error);
        }
      }

      // Fall back to local storage if Azure upload failed or not configured
      if (!fileUrl) {
        const uniqueId = uuidv4();
        const fileName = `${uniqueId}-${req.file.originalname}`;
        storagePath = path.join('uploads', 'credentials', fileName);
        const fullPath = path.join(process.cwd(), storagePath);
        fileUrl = `/uploads/credentials/${fileName}`;

        // Ensure directory exists and save file locally
        await fs.mkdir(path.dirname(fullPath), { recursive: true });
        await fs.writeFile(fullPath, req.file.buffer);
      }

      // Create document record
      const [document] = await db.insert(credentialDocuments)
        .values({
          credentialId,
          documentType: (req.body.documentType as typeof documentTypeEnum.enumValues[number]) || 'other',
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
          fileSize: req.file.size,
          fileUrl: fileUrl,
          blobContainer: azureStorageInfo?.blobContainer || '',
          blobPath: storagePath,
          uploadedBy: req.user!.id,
          verificationStatus: 'pending',
          metadata: {
            originalFileName: req.file.originalname,
            uploadDate: new Date().toISOString(),
          },
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .returning();

      res.status(201).json(document);
    } catch (error) {
      console.error('Error uploading document:', error);
      res.status(500).json({
        error: "Failed to upload document",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add profile update endpoint
  app.put("/api/user/profile", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userId = req.user?.id;
      if (!userId) {
        return res.status(400).json({ error: "User ID not found" });
      }

      const {
        email,
        fullName,
        specialties,
        yearsOfExperience,
        certifications,
        defaultLocationName,
        defaultRadius,
        preferredShiftType,
      } = req.body;

      // Find the selected city location from database
      const selectedCity = await db.query.cities.findFirst({
        where: eq(cities.name, defaultLocationName)
      });

      // Update user profile
      const [updatedUser] = await db
        .update(users)
        .set({
          email,
          fullName,
          specialties,
          yearsOfExperience,
          certifications,
          defaultLocationName,
          defaultLocation: selectedCity?.location,
          defaultRadius,
          preferredShiftType,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning();

      res.json(updatedUser);
    } catch (error) {
      console.error("Error updating profile:", error);
      res.status(500).json({
        error: "Failed to update profile",
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // Add new endpoint to get available cities
  app.get("/api/cities", async (req, res) => {
    try {
      const availableCities = await db.query.cities.findMany({
        orderBy: [cities.name]
      });

      res.json(availableCities);
    } catch (error) {
      console.error('Error fetching cities:', error);
      res.status(500).json({
        error: "Failed to fetch cities",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get all jobs with filtering
  app.get("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      console.log('Fetching jobs for user:', {
        userId: req.user?.id,
        role: req.user?.role
      });

      // Hospital staff sees jobs from their hospital
      if (req.user?.role === 'hospital_recruiter') {
        const jobsResult = await db.query.hospitalJobs.findMany({
          where: req.user.hospitalId ? eq(hospitalJobs.hospitalId, req.user.hospitalId) : undefined,
          with: {
            job: {
              where: ne(jobs.status, 'closed'),
              with: {
                applications: {
                  where: ne(jobApplications.status, 'withdrawn'),
                }
              }
            },
            hospital: true
          }
        });

        const formattedJobs = jobsResult.map(({ job, hospital }) => ({
          ...job,
          hospital: {
            id: hospital.id,
            name: hospital.name,
            location: hospital.location
          }
        }));

        console.log(`Found ${formattedJobs.length} jobs for hospital recruiter`);
        return res.json(formattedJobs);
      }
      // Nurses see filtered jobs based on location
      else if (req.user?.role === 'nurse') {
        const { lat, lng, radius } = req.query;
        const searchLat = parseFloat(lat as string);
        const searchLng = parseFloat(lng as string);
        const searchRadius = parseFloat(radius as string) || 50;

        if (isNaN(searchLat) || isNaN(searchLng)) {
          return res.status(400).json({
            error: "Invalid parameters",
            details: { lat, lng, radius },
          });
        }

        console.log('Searching for jobs with parameters:', { searchLat, searchLng, searchRadius });

        const jobsResult = await db.execute<{
          id: number;
          title: string;
          specialty: string;
          salary: string;
          duration: string;
          status: string;
          hospital_id: number;
          hospital_name: string;
          hospital_location: { lat: number; lng: number };
          distance: number;
        }>(sql`
          WITH nearby_hospitals AS (
            SELECT h.id, h.name, h.location,
                   (3959 * 2 * asin(sqrt(
                     power(sin((CAST(h.location->>'lat' AS float) - ${searchLat}) * pi() / 180 / 2), 2) +
                     cos(${searchLat} * pi() / 180) * cos(CAST(h.location->>'lat' AS float) * pi() / 180) *
                     power(sin((CAST(h.location->>'lng' AS float) - ${searchLng}) * pi() / 180 / 2), 2)
                   ))) AS distance
            FROM hospitals h
          )
          SELECT DISTINCT
            j.*,
            h.id as hospital_id,
            h.name as hospital_name,
            h.location as hospital_location,
            nh.distance
          FROM nearby_hospitals nh
          JOIN hospitals h ON h.id = nh.id
          JOIN hospital_jobs hj ON hj.hospital_id = h.id
          JOIN jobs j ON j.id = hj.job_id
          WHERE nh.distance <= ${searchRadius}
          AND j.status = 'open'
          ORDER BY nh.distance;
        `);

        console.log('Raw database response:', jobsResult);

        const formattedJobs = Array.isArray(jobsResult) ? jobsResult.map(job => ({
          id: job.id,
          title: job.title,
          specialty: job.specialty,
          salary: job.salary,
          duration: job.duration,
          status: job.status,
          hospital: {
            id: job.hospital_id,
            name: job.hospital_name,
            location: job.hospital_location
          }
        })) : [];

        console.log(`Found ${formattedJobs.length} jobs within ${searchRadius} miles`);
        console.log('First job example:', formattedJobs[0]);

        return res.json(formattedJobs);
      }

      return res.status(403).json({ error: "Not authorized to view jobs" });
    } catch (error) {
      console.error('Error in GET /api/jobs:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create a new job with city associations
  app.post("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!req.user?.role || req.user.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to manage jobs" });
      }

      const { title, description, salary, duration, specialty, requirements } = req.body;

      // Create the job
      const [newJob] = await db.insert(jobs)
        .values({
          title,
          description,
          salary,
          duration,
          specialty,
          requirements,
          hospitalId: req.user.hospitalId!,
          postedBy: req.user.id,
          status: 'open',
          postedAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      // Get hospital location
      const hospital = await db.query.hospitals.findFirst({
        where: eq(hospitals.id, req.user.hospitalId!)
      });

      if (hospital && hospital.location) {
        // Find nearby cities and create city_jobs entries
        const cities = await db.query.cities.findMany();
        const cityJobEntries = cities.map(city => ({
          cityId: city.id,
          jobId: newJob.id,
          distance: sql`${calculateDistance(
            hospital.location.lat,
            hospital.location.lng,
            city.location.lat,
            city.location.lng
          )}::numeric`,
          createdAt: new Date(),
          updatedAt: new Date()
        }));

        await db.insert(cityJobs).values(cityJobEntries);
      }

      res.status(201).json(newJob);
    } catch (error) {
      console.error('Error creating job:', error);
      res.status(500).json({
        error: "Failed to create job",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });


  // Add test jobs endpoint with proper typing
  app.post("/api/test/add-jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user?.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to add jobs" });
      }

      // Sample hospitals data with major medical centers across regions
      const sampleHospitals: InsertHospital[] = [
        {
          name: 'UCSF Medical Center',
          location: { lat: 37.7631, lng: -122.4586 },
          specialties: ['Emergency', 'Surgery', 'Critical Care', 'Trauma'],
          departments: ['Emergency', 'Surgery', 'ICU', 'Administration'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Stanford Hospital',
          location: { lat: 37.4337, lng: -122.1751 },
          specialties: ['Oncology', 'Neurology', 'Cardiology', 'Pediatrics'],
          departments: ['Oncology', 'Neurology', 'Cardiology', 'Pediatrics'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'NYC Presbyterian',
          location: { lat: 40.7421, lng: -73.9415 },
          specialties: ['Emergency', 'Trauma', 'Critical Care'],
          departments: ['Emergency', 'ICU', 'Surgery'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Cleveland Clinic',
          location: { lat: 41.5024, lng: -81.6210 },
          specialties: ['Cardiology', 'Orthopedics', 'Neurology'],
          departments: ['Cardiology', 'Orthopedics', 'Neurology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Mayo Clinic Rochester',
          location: { lat: 44.0225, lng: -92.4669 },
          specialties: ['Oncology', 'Transplant', 'Research'],
          departments: ['Oncology', 'Surgery', 'Research'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Johns Hopkins Hospital',
          location: { lat: 39.2964, lng: -76.5926 },
          specialties: ['Research', 'Oncology', 'Neurology'],
          departments: ['Research', 'Oncology', 'Neurology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Massachusetts General',
          location: { lat: 42.3626, lng: -71.0686 },
          specialties: ['Surgery', 'Emergency', 'Research'],
          departments: ['Surgery', 'Emergency', 'Research'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        // Additional major hospitals for comprehensive coverage
        {
          name: 'Mount Sinai Hospital',
          location: { lat: 40.7900, lng: -73.9526 },
          specialties: ['Cardiology', 'Neurology', 'Oncology'],
          departments: ['Cardiology', 'Neurology', 'Oncology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Northwestern Memorial',
          location: { lat: 41.8954, lng: -87.6208 },
          specialties: ['Emergency', 'Surgery', 'Oncology'],
          departments: ['Emergency', 'Surgery', 'Oncology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Cedars-Sinai Medical',
          location: { lat: 34.0758, lng: -118.3800 },
          specialties: ['Cardiology', 'Neurosurgery', 'Transplant'],
          departments: ['Cardiology', 'Neurosurgery', 'Transplant'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Barnes-Jewish Hospital',
          location: { lat: 38.6362, lng: -90.2615 },
          specialties: ['Oncology', 'Transplant', 'Neurology'],
          departments: ['Oncology', 'Transplant', 'Neurology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Houston Methodist',
          location: { lat: 29.7101, lng: -95.3965 },
          specialties: ['Cardiovascular', 'Neurology', 'Oncology'],
          departments: ['Cardiovascular', 'Neurology', 'Oncology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'University of Michigan Hospital',
          location: { lat: 42.2840, lng: -83.7302 },
          specialties: ['Pediatrics', 'Surgery', 'Oncology'],
          departments: ['Pediatrics', 'Surgery', 'Oncology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Duke University Hospital',
          location: { lat: 36.0087, lng: -78.9387 },
          specialties: ['Cardiology', 'Cancer', 'Transplant'],
          departments: ['Cardiology', 'Oncology', 'Transplant'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'UPMC Presbyterian',
          location: { lat: 40.4422, lng: -79.9606 },
          specialties: ['Transplant', 'Cardiology', 'Critical Care'],
          departments: ['Transplant', 'Cardiology', 'ICU'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Yale New Haven Hospital',
          location: { lat: 41.3049, lng: -72.9355 },
          specialties: ['Pediatrics', 'Cancer', 'Neuroscience'],
          departments: ['Pediatrics', 'Oncology', 'Neurology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Brigham And Women\'s Hospital',
          location: { lat: 42.3355, lng: -71.1071 },
          specialties: ['Women\'s Health', 'Oncology', 'Cardiology'],
          departments: ['Obstetrics', 'Oncology', 'Cardiology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Stanford Children\'s Health',
          location: { lat: 37.4337, lng: -122.1751 },
          specialties: ['Pediatrics', 'Neonatal', 'Pediatric Surgery'],
          departments: ['PICU', 'NICU', 'Surgery'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Rush University Medical Center',
          location: { lat: 41.8746, lng: -87.6697 },
          specialties: ['Orthopedics', 'Neurology', 'Cancer'],
          departments: ['Orthopedics', 'Neurology', 'Oncology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Beth Israel Deaconess',
          location: { lat: 42.3390, lng: -71.1031 },
          specialties: ['Cancer', 'Cardiology', 'Surgery'],
          departments: ['Oncology', 'Cardiology', 'Surgery'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Tampa General Hospital',
          location: { lat: 27.9236, lng: -82.4589 },
          specialties: ['Transplant', 'Cardiology', 'Neurology'],
          departments: ['Transplant', 'Cardiology', 'Neurology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        // Add remaining hospitals to reach 41 total...
      ];

      // Sample job templates with expanded variety
      const jobTemplates = [
        {
          title: "ICU Nurse",
          specialty: "Critical Care",
          requirements: "Minimum 2 years ICU experience, BLS and ACLS certification required",
          salary: "95000",
          duration: "13 weeks"
        },
        {
          title: "ER Nurse",
          specialty: "Emergency",
          requirements: "3+ years ER experience, trauma certification preferred",
          salary: "90000",
          duration: "8 weeks"
        },
        {
          title: "PICU Nurse",
          specialty: "Pediatrics",
          requirements: "5+ years PICU experience, PALS certification",
          salary: "98000",
          duration: "26 weeks"
        },
        {
          title: "OR Nurse",
          specialty: "Surgery",
          requirements: "2+ years OR experience, CNOR preferred",
          salary: "92000",
          duration: "13 weeks"
        },
        {
          title: "NICU Nurse",
          specialty: "Neonatal",
          requirements: "3+ years NICU experience, NRP certification",
          salary: "96000",
          duration: "13 weeks"
        },
        {
          title: "Med-Surg Nurse",
          specialty: "Medical-Surgical",
          requirements: "2+ years Med-Surg experience",
          salary: "85000",
          duration: "13 weeks"
        },
        {
          title: "Oncology Nurse",
          specialty: "Oncology",
          requirements: "3+ years Oncology experience, OCN preferred",
          salary: "93000",
          duration: "13 weeks"
        },
        {
          title: "Telemetry Nurse",
          specialty: "Telemetry",
          requirements: "2+ years Telemetry experience, ACLS required",
          salary: "88000",
          duration: "13 weeks"
        },
        {
          title: "L&D Nurse",
          specialty: "Labor and Delivery",
          requirements: "3+ years L&D experience, NRP certification",
          salary: "94000",
          duration: "13 weeks"
        },
        {
          title: "Pediatric Nurse",
          specialty: "Pediatrics",
          requirements: "2+ years pediatric experience, PALS certification",
          salary: "89000",
          duration: "13 weeks"
        },
        {
          title: "Psychiatric Nurse",
          specialty: "Psychiatry",
          requirements: "2+ years psychiatric nursing experience",
          salary: "87000",
          duration: "13 weeks"
        },
        {
          title: "Rehabilitation Nurse",
          specialty: "Rehabilitation",
          requirements: "2+ years rehabilitation nursing experience",
          salary: "86000",
          duration: "13 weeks"
        },
        {
          title: "Case Management Nurse",
          specialty: "Case Management",
          requirements: "3+ years case management experience, CCM preferred",
          salary: "91000",
          duration: "13 weeks"
        },
        {
          title: "Dialysis Nurse",
          specialty: "Nephrology",
          requirements: "2+ years dialysis experience, CDN preferred",
          salary: "89000",
          duration: "13 weeks"
        },
        {
          title: "Transplant Nurse",
          specialty: "Transplant",
          requirements: "3+ years transplant nursing experience",
          salary: "95000",
          duration: "13 weeks"
        }
      ];

      console.log('Starting test data creation...');

      // Create hospitals
      const createdHospitals = [];
      for (const hospitalData of sampleHospitals) {
        const [hospital] = await db.insert(hospitals).values(hospitalData).returning();
        createdHospitals.push(hospital);
        console.log(`Created hospital: ${hospital.name}`);
      }

      // Create jobs for each hospital
      const createdJobs = [];
      for (const hospital of createdHospitals) {
        console.log(`Creating jobs for hospital: ${hospital.name}`);

        // Create multiple jobs per hospital using templates
        for (const template of jobTemplates) {
          // Create variations of the same job template
          const variations = [
            { duration: "13 weeks", salaryMod: 1.0 },
            { duration: "8 weeks", salaryMod: 1.1 },
            { duration: "26 weeks", salaryMod: 0.95 },
          ];

          for (const variation of variations) {
            const salary = Math.round(parseInt(template.salary) * variation.salaryMod);

            const jobData: InsertJob = {
              ...template,
              hospitalId: hospital.id,
              description: `Join our team as a ${template.title} at ${hospital.name}. We are seeking experienced nurses to provide excellent patient care.`,
              salary: salary.toString(),
              duration: variation.duration,
              status: "open",
              shiftType: "day",
              postedBy: req.user.id,
              postedAt: new Date(),
              updatedAt: new Date()
            };

            const [job] = await db.insert(jobs).values(jobData).returning();
            createdJobs.push(job);

            // Create city-job relationships
            const allCities = await db.query.cities.findMany();
            const cityJobEntries = allCities.map(city => ({
              cityId: city.id,
              jobId: job.id,
              distance: sql`${calculateDistance(
                city.location.lat,
                city.location.lng,
                hospital.location.lat,
                hospital.location.lng
              )}::numeric`,
              createdAt: new Date(),
              updatedAt: new Date()
            }));

            await db.insert(cityJobs).values(cityJobEntries);
          }
        }
      }

      console.log(`Created ${createdJobs.length} jobs across ${createdHospitals.length} hospitals`);

      res.status(201).json({
        message: "Test data created successfully",
        hospitals: createdHospitals.length,
        jobs: createdJobs.length
      });
    } catch (error) {
      console.error('Error creating test data:', error);
      res.status(500).json({
        error: "Failed to create test data",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create the HTTP server
  const httpServer = createServer(app);
  return httpServer;
}