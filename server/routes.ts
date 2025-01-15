import type { Express } from "express";
import { createServer, type Server } from "http";
import { db } from "@db";
import express from 'express';
import { setupAuth } from "./auth";
import multer from "multer";
import { 
  jobListings, 
  hospitals, 
  jobApplications,
  userApplications,
  cities
} from "@db/schema";
import { eq, inArray, desc } from "drizzle-orm";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Express user type declaration
declare global {
  namespace Express {
    interface User {
      id: number;
      role: string;
      hospitalId?: number;
    }
  }
}

// Calculate distance between two points in miles
function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lng2 - lng1) * Math.PI / 180;
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

export function registerRoutes(app: Express): Server {
  setupAuth(app);

  // Get all cities with their coordinates
  app.get("/api/cities", async (req, res) => {
    try {
      const cityList = await db
        .select({
          id: cities.id,
          name: cities.name,
          location: cities.location
        })
        .from(cities)
        .orderBy(cities.name);

      res.json(cityList);
    } catch (error) {
      console.error('Error fetching cities:', error);
      res.status(500).json({
        error: "Failed to fetch cities",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get hospitals with region filtering
  app.get("/api/hospitals", async (req, res) => {
    try {
      const { region } = req.query;
      console.log(`Fetching hospitals for region:`, region);

      if (!region || typeof region !== 'string') {
        const allHospitals = await db.select().from(hospitals);
        return res.json(allHospitals);
      }

      // Get city coordinates from database
      const [cityData] = await db
        .select({
          location: cities.location
        })
        .from(cities)
        .where(eq(cities.name, region))
        .limit(1);

      if (!cityData) {
        console.log(`No coordinates found for region: ${region}`);
        return res.json([]);
      }

      // Get all hospitals and filter by distance
      const allHospitals = await db.select().from(hospitals);
      const nearbyHospitals = allHospitals.filter(hospital => {
        const distance = calculateDistance(
          cityData.location.lat,
          cityData.location.lng,
          hospital.location.lat,
          hospital.location.lng
        );
        return distance <= 50; // 50 miles radius
      });

      console.log(`Found ${nearbyHospitals.length} hospitals in ${region}`);
      return res.json(nearbyHospitals);
    } catch (error) {
      console.error('Error fetching hospitals:', error);
      res.status(500).json({
        error: "Failed to fetch hospitals",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get jobs with filtering
  app.get("/api/jobs", async (req, res) => {
    try {
      const { hospitalId, region } = req.query;
      const targetHospitalId = hospitalId ? parseInt(hospitalId as string) : null;

      console.log(`Fetching jobs with filters:`, { hospitalId: targetHospitalId, region });

      let query = db
        .select({
          id: jobListings.id,
          title: jobListings.title,
          description: jobListings.description,
          salary: jobListings.salary,
          duration: jobListings.duration,
          requirements: jobListings.requirements,
          status: jobListings.status,
          shiftType: jobListings.shift_type,
          specialty: jobListings.specialty,
          postedAt: jobListings.posted_at,
          updatedAt: jobListings.updated_at,
          hospitalId: jobListings.hospital_id,
          hospital: hospitals
        })
        .from(jobListings)
        .leftJoin(hospitals, eq(jobListings.hospital_id, hospitals.id))
        .where(eq(jobListings.status, 'open'));

      if (targetHospitalId) {
        query = query.where(eq(jobListings.hospital_id, targetHospitalId));
      } else if (region && typeof region === 'string') {
        // Get city coordinates
        const [cityData] = await db
          .select({ location: cities.location })
          .from(cities)
          .where(eq(cities.name, region))
          .limit(1);

        if (cityData) {
          // Get all hospitals first
          const allHospitals = await db.select().from(hospitals);

          // Filter hospitals by distance
          const nearbyHospitalIds = allHospitals
            .filter(hospital => {
              const distance = calculateDistance(
                cityData.location.lat,
                cityData.location.lng,
                hospital.location.lat,
                hospital.location.lng
              );
              return distance <= 50;
            })
            .map(h => h.id);

          if (nearbyHospitalIds.length > 0) {
            query = query.where(inArray(jobListings.hospital_id, nearbyHospitalIds));
          } else {
            return res.json([]);
          }
        } else {
          console.log(`No coordinates found for region: ${region}`);
          return res.json([]);
        }
      }

      const jobs = await query.orderBy(desc(jobListings.posted_at));
      console.log(`Found ${jobs.length} jobs matching filters`);

      const formattedJobs = jobs.map(job => ({
        ...job,
        shiftType: job.shiftType || 'day',
        hospital: job.hospital ? {
          id: job.hospital.id,
          name: job.hospital.name,
          location: job.hospital.location,
          specialties: job.hospital.specialties || [],
          departments: job.hospital.departments || []
        } : null
      }));

      return res.json(formattedJobs);
    } catch (error) {
      console.error('Error in GET /api/jobs:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create the HTTP server
  const httpServer = createServer(app);
  return httpServer;
}