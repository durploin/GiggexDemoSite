import type { Express } from "express";
import { createServer, type Server } from "http";
import { db } from "@db";
import { jobs, users } from "@db/schema";
import { setupAuth } from "./auth";
import { eq } from "drizzle-orm";
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function registerRoutes(app: Express): Server {
  setupAuth(app);

  // Update user profile
  app.put("/api/user/profile", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      console.log('Profile update request received:', {
        ...req.body,
        currentPassword: req.body.currentPassword ? '[REDACTED]' : undefined,
        newPassword: req.body.newPassword ? '[REDACTED]' : undefined
      });

      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User ID not found" });
      }

      const {
        email,
        fullName,
        currentPassword,
        newPassword,
        specialties,
        yearsOfExperience,
        certifications,
        defaultLocation,
        defaultLocationName,
        defaultRadius,
      } = req.body;

      // If changing password, verify current password
      if (currentPassword && newPassword) {
        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.id, userId))
          .limit(1);

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
          return res.status(400).json({ error: "Current password is incorrect" });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await db
          .update(users)
          .set({ password: hashedPassword })
          .where(eq(users.id, userId));
      }

      console.log('Updating user profile with data:', {
        email,
        fullName,
        specialties,
        yearsOfExperience,
        certifications,
        defaultLocation,
        defaultLocationName,
        defaultRadius,
      });

      // Update other profile fields including preferences
      await db
        .update(users)
        .set({
          email,
          fullName,
          specialties,
          yearsOfExperience,
          certifications,
          defaultLocation,
          defaultLocationName,
          defaultRadius,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));

      // Return updated user data
      const [updatedUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      console.log('Profile update successful. Updated user data:', {
        id: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        fullName: updatedUser.fullName,
        specialties: updatedUser.specialties,
        yearsOfExperience: updatedUser.yearsOfExperience,
        certifications: updatedUser.certifications,
        defaultLocation: updatedUser.defaultLocation,
        defaultLocationName: updatedUser.defaultLocationName,
        defaultRadius: updatedUser.defaultRadius,
      });

      res.json({ 
        message: "Profile updated successfully",
        user: {
          id: updatedUser.id,
          username: updatedUser.username,
          email: updatedUser.email,
          fullName: updatedUser.fullName,
          specialties: updatedUser.specialties,
          yearsOfExperience: updatedUser.yearsOfExperience,
          certifications: updatedUser.certifications,
          defaultLocation: updatedUser.defaultLocation,
          defaultLocationName: updatedUser.defaultLocationName,
          defaultRadius: updatedUser.defaultRadius,
        }
      });
    } catch (error) {
      console.error("Error updating profile:", error);
      res.status(500).json({
        error: "Failed to update profile",
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // Get all jobs without filtering
  app.get("/api/jobs/all", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const allJobs = await db.select().from(jobs);
      res.json(allJobs);
    } catch (error) {
      console.error('Error in /api/jobs/all:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get available jobs
  app.get("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const lat = parseFloat(req.query.lat as string);
      const lng = parseFloat(req.query.lng as string);
      const radius = parseFloat(req.query.radius as string);
      const userSpecialties = (req.user?.specialties || []) as string[];

      if (isNaN(lat) || isNaN(lng) || isNaN(radius)) {
        return res.status(400).json({
          error: "Invalid parameters",
          details: { lat, lng, radius },
        });
      }

      console.log(`Searching for jobs within ${radius} miles of ${lat},${lng}`);
      console.log(`Filtering for specialties: ${userSpecialties.join(', ')}`);

      const allJobs = await db.select().from(jobs);
      const filteredJobs = allJobs.filter((job) => {
        const distance = calculateDistance(
          lat,
          lng,
          job.location.lat,
          job.location.lng
        );

        const matchesSpecialty = userSpecialties.length === 0 || 
          userSpecialties.some(specialty => job.specialty.includes(specialty));

        return distance <= radius && matchesSpecialty;
      });

      res.json(filteredJobs);
    } catch (error) {
      console.error('Error in /api/jobs:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}