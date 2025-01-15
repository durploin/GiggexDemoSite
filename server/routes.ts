import type { Express } from "express";
import { createServer, type Server } from "http";
import { db } from "@db";
import express from 'express';
import { setupAuth } from "./auth";
import multer from "multer";
import { 
  jobListings, 
  hospitals,
  cities,
  type InsertJob
} from "@db/schema";
import { eq, desc, inArray } from "drizzle-orm";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Calculate distance between two points in miles using Haversine formula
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

// Check if a location is within specified radius (in miles)
function isWithinRadius(
  centerLat: number, 
  centerLng: number,
  pointLat: number,
  pointLng: number,
  radiusMiles: number = 50
): boolean {
  const distance = calculateDistance(centerLat, centerLng, pointLat, pointLng);
  return distance <= radiusMiles;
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
        .from(cities);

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

      // Get all hospitals first
      const allHospitals = await db.select().from(hospitals);

      // If region is specified, filter by region
      if (region && typeof region === 'string') {
        // Get city coordinates
        const [cityData] = await db
          .select({
            location: cities.location
          })
          .from(cities)
          .where(eq(cities.name, region))
          .limit(1);

        if (cityData) {
          const cityLocation = cityData.location;

          // Filter hospitals by distance
          const nearbyHospitals = allHospitals.filter(hospital => 
            isWithinRadius(
              cityLocation.lat,
              cityLocation.lng,
              hospital.location.lat,
              hospital.location.lng
            )
          );

          console.log(`Found ${nearbyHospitals.length} hospitals near ${region}`);
          return res.json(nearbyHospitals);
        }
      }

      // If no region specified or city not found, return all hospitals
      console.log(`Returning all ${allHospitals.length} hospitals`);
      return res.json(allHospitals);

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

      // Get all jobs with hospital info
      const allJobs = await db
        .select({
          id: jobListings.id,
          title: jobListings.title,
          description: jobListings.description,
          salary: jobListings.salary,
          duration: jobListings.duration,
          requirements: jobListings.requirements,
          status: jobListings.status,
          specialty: jobListings.specialty,
          postedAt: jobListings.posted_at,
          updatedAt: jobListings.updated_at,
          hospitalId: jobListings.hospital_id,
          hospital: hospitals
        })
        .from(jobListings)
        .leftJoin(hospitals, eq(jobListings.hospital_id, hospitals.id))
        .where(eq(jobListings.status, 'open'));

      // Filter by specific hospital if provided
      if (targetHospitalId) {
        const hospitalJobs = allJobs.filter(job => job.hospitalId === targetHospitalId);
        console.log(`Found ${hospitalJobs.length} jobs for hospital ${targetHospitalId}`);
        return res.json(hospitalJobs);
      }

      // Filter by region if provided
      if (region && typeof region === 'string') {
        // Get city coordinates
        const [cityData] = await db
          .select({ location: cities.location })
          .from(cities)
          .where(eq(cities.name, region))
          .limit(1);

        if (cityData) {
          const cityLocation = cityData.location;

          // Filter jobs by hospital distance
          const nearbyJobs = allJobs.filter(job => {
            if (!job.hospital?.location) return false;

            return isWithinRadius(
              cityLocation.lat,
              cityLocation.lng,
              job.hospital.location.lat,
              job.hospital.location.lng
            );
          });

          console.log(`Found ${nearbyJobs.length} jobs near ${region}`);
          return res.json(nearbyJobs);
        }
      }

      // If no filters or city not found, return all jobs
      console.log(`Returning all ${allJobs.length} jobs`);
      return res.json(allJobs);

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