# Healthcare Job Application Platform

## Overview

This is a comprehensive healthcare job application platform built for nurses and other healthcare professionals to find and apply for positions at hospitals. The system includes features for job searching, application management, credential verification, and document processing. The platform serves both healthcare professionals seeking opportunities and hospital recruiters managing applications.

## System Architecture

The application follows a full-stack architecture with:
- **Frontend**: React with TypeScript, using Wouter for routing and TanStack Query for state management
- **Backend**: Express.js server with RESTful API endpoints
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **File Storage**: Azure Blob Storage for document and credential management
- **Authentication**: Passport.js with local strategy and session management
- **Document Processing**: Azure Cognitive Services and OpenAI for document analysis and CV processing

## Key Components

### Frontend Architecture
- **React Components**: Modular UI components using shadcn/ui design system
- **State Management**: TanStack Query for server state and React Context for client state
- **Routing**: Wouter for lightweight client-side routing
- **Form Handling**: React Hook Form with Zod validation schemas
- **UI Framework**: Tailwind CSS with Radix UI primitives

### Backend Architecture
- **API Layer**: Express.js with middleware for authentication, file uploads, and error handling
- **Database Layer**: Drizzle ORM with PostgreSQL, including PostGIS for spatial queries
- **Services Layer**: Specialized services for document processing, Azure storage, and address parsing
- **Authentication**: Session-based authentication with bcrypt password hashing

### Database Schema
The system uses a comprehensive schema with key tables:
- **Users**: Healthcare professionals with specialties, certifications, and preferences
- **Hospitals**: Healthcare facilities with locations and departments
- **Job Listings**: Available positions with requirements and shift details
- **Applications**: Job applications with workflow states
- **Credentials**: Document management for licenses, certifications, and verifications
- **Cities**: Geographic locations for job searching

## Data Flow

1. **User Registration/Login**: Users authenticate and maintain session state
2. **Profile Management**: Users set preferences, specialties, and location preferences
3. **Job Discovery**: Location-based job search with filtering by specialty and shift type
4. **Application Process**: Users apply to jobs with cover letters and track application status
5. **Credential Management**: Upload and verify professional documents with AI analysis
6. **Document Processing**: Azure services extract data from uploaded documents for verification

## External Dependencies

### Cloud Services
- **Azure Blob Storage**: Document and file storage with SAS token access
- **Azure Cognitive Services**: Document Intelligence for CV and credential analysis
- **OpenAI API**: GPT-4 for document parsing and data extraction

### Third-Party Libraries
- **Mapbox**: Interactive maps for job location visualization
- **FullCalendar**: Schedule management interface
- **Multer**: File upload handling
- **PDF.co**: PDF thumbnail generation service

### Development Tools
- **Drizzle Kit**: Database migrations and schema management
- **Vite**: Frontend build tool and development server
- **TypeScript**: Type safety across the entire application

## Deployment Strategy

The application is configured for deployment on Google Cloud Run with:
- **Build Process**: Vite builds the frontend, esbuild bundles the backend
- **Environment**: Node.js 20 runtime with PostgreSQL 16 database
- **Ports**: Frontend on 5000 (external 80), backend API on 5001 (external 3000)
- **Database**: Neon PostgreSQL with connection pooling
- **Static Assets**: Served through Express with Vite integration in development

## Recent Changes

- **June 25, 2025**: Fixed document consolidation system that was overwriting data during auto-reprocessing
- **June 25, 2025**: Implemented comprehensive document extraction for education, vaccination, and license documents  
- **June 25, 2025**: Added traffic light color coding to credential tabs showing completion status
- **June 25, 2025**: Created unified credential display combining CV data with individual document uploads

## Changelog

- June 25, 2025. Initial setup and comprehensive document processing implementation

## User Preferences

Preferred communication style: Simple, everyday language.