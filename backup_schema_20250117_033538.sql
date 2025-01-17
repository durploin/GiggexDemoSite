--
-- PostgreSQL database dump
--

-- Dumped from database version 16.6
-- Dumped by pg_dump version 16.5

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: postgis; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA public;


--
-- Name: EXTENSION postgis; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION postgis IS 'PostGIS geometry and geography spatial types and functions';


--
-- Name: application_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.application_status AS ENUM (
    'pending',
    'reviewing',
    'shortlisted',
    'interviewing',
    'reference_check',
    'offer_pending',
    'offered',
    'accepted',
    'rejected',
    'withdrawn',
    'expired'
);


ALTER TYPE public.application_status OWNER TO neondb_owner;

--
-- Name: credential_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.credential_status AS ENUM (
    'pending',
    'active',
    'expired',
    'revoked',
    'requires_renewal'
);


ALTER TYPE public.credential_status OWNER TO neondb_owner;

--
-- Name: document_type; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.document_type AS ENUM (
    'license',
    'certification',
    'education',
    'employment',
    'health_record',
    'reference',
    'other'
);


ALTER TYPE public.document_type OWNER TO neondb_owner;

--
-- Name: shift_type; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.shift_type AS ENUM (
    'day',
    'night',
    'swing',
    'rotating',
    'call',
    'all'
);


ALTER TYPE public.shift_type OWNER TO neondb_owner;

--
-- Name: verification_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.verification_status AS ENUM (
    'pending',
    'verified',
    'rejected',
    'requires_additional_info'
);


ALTER TYPE public.verification_status OWNER TO neondb_owner;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: application_workflow_states; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.application_workflow_states (
    id integer NOT NULL,
    name text NOT NULL,
    next_states text[] DEFAULT '{}'::text[] NOT NULL,
    required_actions jsonb,
    auto_transition_conditions jsonb
);


ALTER TABLE public.application_workflow_states OWNER TO neondb_owner;

--
-- Name: application_workflow_states_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.application_workflow_states_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.application_workflow_states_id_seq OWNER TO neondb_owner;

--
-- Name: application_workflow_states_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.application_workflow_states_id_seq OWNED BY public.application_workflow_states.id;


--
-- Name: cities; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.cities (
    id integer NOT NULL,
    name text NOT NULL,
    location jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.cities OWNER TO neondb_owner;

--
-- Name: cities_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.cities_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.cities_id_seq OWNER TO neondb_owner;

--
-- Name: cities_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.cities_id_seq OWNED BY public.cities.id;


--
-- Name: city_hospitals; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.city_hospitals (
    id integer NOT NULL,
    city_id integer NOT NULL,
    hospital_id integer NOT NULL,
    distance numeric NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.city_hospitals OWNER TO neondb_owner;

--
-- Name: city_hospitals_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.city_hospitals_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.city_hospitals_id_seq OWNER TO neondb_owner;

--
-- Name: city_hospitals_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.city_hospitals_id_seq OWNED BY public.city_hospitals.id;


--
-- Name: city_jobs; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.city_jobs (
    id integer NOT NULL,
    city_id integer NOT NULL,
    job_id integer NOT NULL,
    distance numeric NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.city_jobs OWNER TO neondb_owner;

--
-- Name: city_jobs_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.city_jobs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.city_jobs_id_seq OWNER TO neondb_owner;

--
-- Name: city_jobs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.city_jobs_id_seq OWNED BY public.city_jobs.id;


--
-- Name: credential_categories; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.credential_categories (
    id integer NOT NULL,
    name text NOT NULL,
    description text,
    required boolean DEFAULT false,
    display_order integer DEFAULT 0,
    metadata jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.credential_categories OWNER TO neondb_owner;

--
-- Name: credential_categories_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.credential_categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.credential_categories_id_seq OWNER TO neondb_owner;

--
-- Name: credential_categories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.credential_categories_id_seq OWNED BY public.credential_categories.id;


--
-- Name: credential_documents; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.credential_documents (
    id integer NOT NULL,
    credential_id integer NOT NULL,
    document_type public.document_type NOT NULL,
    file_name text NOT NULL,
    file_url text NOT NULL,
    mime_type text NOT NULL,
    file_size integer NOT NULL,
    uploaded_by integer NOT NULL,
    verification_status public.verification_status DEFAULT 'pending'::public.verification_status,
    verified_by integer,
    verified_at timestamp without time zone,
    metadata jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    guid uuid,
    storage_path text,
    checksum_md5 text,
    blob_url text,
    blob_container text,
    blob_path text
);


ALTER TABLE public.credential_documents OWNER TO neondb_owner;

--
-- Name: credential_documents_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.credential_documents_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.credential_documents_id_seq OWNER TO neondb_owner;

--
-- Name: credential_documents_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.credential_documents_id_seq OWNED BY public.credential_documents.id;


--
-- Name: credentials; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.credentials (
    id integer NOT NULL,
    user_id integer NOT NULL,
    category_id integer NOT NULL,
    title text NOT NULL,
    description text,
    status public.credential_status DEFAULT 'pending'::public.credential_status NOT NULL,
    issuing_authority text,
    issue_date timestamp without time zone,
    expiration_date timestamp without time zone,
    identifier text,
    verification_status public.verification_status DEFAULT 'pending'::public.verification_status,
    verification_notes text,
    verified_by integer,
    verified_at timestamp without time zone,
    metadata jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.credentials OWNER TO neondb_owner;

--
-- Name: credentials_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.credentials_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.credentials_id_seq OWNER TO neondb_owner;

--
-- Name: credentials_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.credentials_id_seq OWNED BY public.credentials.id;


--
-- Name: hospital_departments; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.hospital_departments (
    id integer NOT NULL,
    hospital_id integer NOT NULL,
    name text NOT NULL,
    specialty_focus text[],
    head_of_department integer,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.hospital_departments OWNER TO neondb_owner;

--
-- Name: hospital_departments_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.hospital_departments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.hospital_departments_id_seq OWNER TO neondb_owner;

--
-- Name: hospital_departments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.hospital_departments_id_seq OWNED BY public.hospital_departments.id;


--
-- Name: hospital_jobs; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.hospital_jobs (
    id integer NOT NULL,
    hospital_id integer NOT NULL,
    job_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.hospital_jobs OWNER TO neondb_owner;

--
-- Name: hospital_jobs_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.hospital_jobs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.hospital_jobs_id_seq OWNER TO neondb_owner;

--
-- Name: hospital_jobs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.hospital_jobs_id_seq OWNED BY public.hospital_jobs.id;


--
-- Name: hospitals; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.hospitals (
    id integer NOT NULL,
    name text NOT NULL,
    location jsonb NOT NULL,
    specialties text[] DEFAULT '{}'::text[] NOT NULL,
    departments text[] DEFAULT '{}'::text[] NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    city_id integer
);


ALTER TABLE public.hospitals OWNER TO neondb_owner;

--
-- Name: hospitals_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.hospitals_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.hospitals_id_seq OWNER TO neondb_owner;

--
-- Name: hospitals_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.hospitals_id_seq OWNED BY public.hospitals.id;


--
-- Name: job_applications; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.job_applications (
    id integer NOT NULL,
    user_application_id integer NOT NULL,
    job_id integer NOT NULL,
    status public.application_status DEFAULT 'pending'::public.application_status NOT NULL,
    notes text,
    applied_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.job_applications OWNER TO neondb_owner;

--
-- Name: job_applications_backup_20250111; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.job_applications_backup_20250111 (
    id integer NOT NULL,
    user_id integer NOT NULL,
    job_id integer NOT NULL,
    status public.application_status DEFAULT 'pending'::public.application_status NOT NULL,
    cover_letter text,
    notes text,
    start_date timestamp without time zone,
    applied_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.job_applications_backup_20250111 OWNER TO neondb_owner;

--
-- Name: job_applications_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.job_applications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.job_applications_id_seq OWNER TO neondb_owner;

--
-- Name: job_applications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.job_applications_id_seq OWNED BY public.job_applications_backup_20250111.id;


--
-- Name: job_applications_new_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.job_applications_new_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.job_applications_new_id_seq OWNER TO neondb_owner;

--
-- Name: job_applications_new_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.job_applications_new_id_seq OWNED BY public.job_applications.id;


--
-- Name: job_listings; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.job_listings (
    id integer NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    salary numeric NOT NULL,
    duration text NOT NULL,
    specialty text NOT NULL,
    requirements text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    shift_type public.shift_type DEFAULT 'day'::public.shift_type NOT NULL,
    hospital_id integer NOT NULL,
    template_id integer,
    department_id integer,
    start_date date,
    end_date date,
    posted_by integer,
    posted_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    specialty_id integer
);


ALTER TABLE public.job_listings OWNER TO neondb_owner;

--
-- Name: job_listings_backup; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.job_listings_backup (
    id integer,
    title text,
    description text,
    salary numeric,
    duration text,
    specialty text,
    requirements text,
    status text,
    shift_type public.shift_type,
    hospital_id integer,
    template_id integer,
    department_id integer,
    start_date date,
    end_date date,
    posted_by integer,
    posted_at timestamp without time zone,
    updated_at timestamp without time zone,
    specialty_id integer
);


ALTER TABLE public.job_listings_backup OWNER TO neondb_owner;

--
-- Name: job_listings_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.job_listings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.job_listings_id_seq OWNER TO neondb_owner;

--
-- Name: job_listings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.job_listings_id_seq OWNED BY public.job_listings.id;


--
-- Name: job_templates; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.job_templates (
    id integer NOT NULL,
    hospital_id integer NOT NULL,
    department_id integer,
    title text NOT NULL,
    base_requirements jsonb,
    recurring boolean DEFAULT false,
    frequency text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.job_templates OWNER TO neondb_owner;

--
-- Name: job_templates_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.job_templates_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.job_templates_id_seq OWNER TO neondb_owner;

--
-- Name: job_templates_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.job_templates_id_seq OWNED BY public.job_templates.id;


--
-- Name: jobs; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.jobs (
    id integer NOT NULL,
    title text NOT NULL,
    hospital_id integer NOT NULL,
    description text NOT NULL,
    salary numeric NOT NULL,
    duration text NOT NULL,
    specialty text NOT NULL,
    requirements text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    shift_type text DEFAULT 'day'::public.shift_type NOT NULL,
    posted_by integer,
    posted_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    shift_type_id integer
);


ALTER TABLE public.jobs OWNER TO neondb_owner;

--
-- Name: jobs_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.jobs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.jobs_id_seq OWNER TO neondb_owner;

--
-- Name: jobs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.jobs_id_seq OWNED BY public.jobs.id;


--
-- Name: migration_audit_log; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.migration_audit_log (
    id integer NOT NULL,
    original_application_id integer,
    user_id integer,
    job_id integer,
    status text,
    reason text,
    logged_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.migration_audit_log OWNER TO neondb_owner;

--
-- Name: migration_audit_log_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.migration_audit_log_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.migration_audit_log_id_seq OWNER TO neondb_owner;

--
-- Name: migration_audit_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.migration_audit_log_id_seq OWNED BY public.migration_audit_log.id;


--
-- Name: professions; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.professions (
    id integer NOT NULL,
    name text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.professions OWNER TO neondb_owner;

--
-- Name: professions_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.professions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.professions_id_seq OWNER TO neondb_owner;

--
-- Name: professions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.professions_id_seq OWNED BY public.professions.id;


--
-- Name: shift_types; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.shift_types (
    id integer NOT NULL,
    name text NOT NULL,
    code text NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.shift_types OWNER TO neondb_owner;

--
-- Name: shift_types_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.shift_types_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.shift_types_id_seq OWNER TO neondb_owner;

--
-- Name: shift_types_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.shift_types_id_seq OWNED BY public.shift_types.id;


--
-- Name: specialties; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.specialties (
    id integer NOT NULL,
    name text NOT NULL,
    profession_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.specialties OWNER TO neondb_owner;

--
-- Name: specialties_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.specialties_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.specialties_id_seq OWNER TO neondb_owner;

--
-- Name: specialties_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.specialties_id_seq OWNED BY public.specialties.id;


--
-- Name: user_applications; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.user_applications (
    id integer NOT NULL,
    user_id integer NOT NULL,
    status public.application_status DEFAULT 'pending'::public.application_status NOT NULL,
    preferred_start_date date,
    years_of_experience integer,
    cover_letter text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.user_applications OWNER TO neondb_owner;

--
-- Name: user_applications_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.user_applications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.user_applications_id_seq OWNER TO neondb_owner;

--
-- Name: user_applications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.user_applications_id_seq OWNED BY public.user_applications.id;


--
-- Name: user_specialties; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.user_specialties (
    id integer NOT NULL,
    user_id integer NOT NULL,
    specialty_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.user_specialties OWNER TO neondb_owner;

--
-- Name: user_specialties_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.user_specialties_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.user_specialties_id_seq OWNER TO neondb_owner;

--
-- Name: user_specialties_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.user_specialties_id_seq OWNED BY public.user_specialties.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.users (
    id integer NOT NULL,
    username text NOT NULL,
    password text NOT NULL,
    email text DEFAULT ''::text NOT NULL,
    full_name text DEFAULT ''::text NOT NULL,
    role text DEFAULT 'nurse'::text NOT NULL,
    years_of_experience integer DEFAULT 0 NOT NULL,
    certifications text[] DEFAULT '{}'::text[] NOT NULL,
    hospital_id integer,
    department text DEFAULT ''::text,
    "position" text DEFAULT ''::text,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    default_location jsonb,
    default_location_name text,
    default_radius integer DEFAULT 50,
    preferred_shift_type text DEFAULT 'all'::text,
    remember_token text,
    last_password_change timestamp without time zone DEFAULT now(),
    preferred_city_id integer,
    profession_id integer,
    preferred_shift_type_id integer
);


ALTER TABLE public.users OWNER TO neondb_owner;

--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: neondb_owner
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.users_id_seq OWNER TO neondb_owner;

--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: neondb_owner
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: application_workflow_states id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.application_workflow_states ALTER COLUMN id SET DEFAULT nextval('public.application_workflow_states_id_seq'::regclass);


--
-- Name: cities id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.cities ALTER COLUMN id SET DEFAULT nextval('public.cities_id_seq'::regclass);


--
-- Name: city_hospitals id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.city_hospitals ALTER COLUMN id SET DEFAULT nextval('public.city_hospitals_id_seq'::regclass);


--
-- Name: city_jobs id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.city_jobs ALTER COLUMN id SET DEFAULT nextval('public.city_jobs_id_seq'::regclass);


--
-- Name: credential_categories id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.credential_categories ALTER COLUMN id SET DEFAULT nextval('public.credential_categories_id_seq'::regclass);


--
-- Name: credential_documents id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.credential_documents ALTER COLUMN id SET DEFAULT nextval('public.credential_documents_id_seq'::regclass);


--
-- Name: credentials id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.credentials ALTER COLUMN id SET DEFAULT nextval('public.credentials_id_seq'::regclass);


--
-- Name: hospital_departments id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.hospital_departments ALTER COLUMN id SET DEFAULT nextval('public.hospital_departments_id_seq'::regclass);


--
-- Name: hospital_jobs id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.hospital_jobs ALTER COLUMN id SET DEFAULT nextval('public.hospital_jobs_id_seq'::regclass);


--
-- Name: hospitals id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.hospitals ALTER COLUMN id SET DEFAULT nextval('public.hospitals_id_seq'::regclass);


--
-- Name: job_applications id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_applications ALTER COLUMN id SET DEFAULT nextval('public.job_applications_new_id_seq'::regclass);


--
-- Name: job_applications_backup_20250111 id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_applications_backup_20250111 ALTER COLUMN id SET DEFAULT nextval('public.job_applications_id_seq'::regclass);


--
-- Name: job_listings id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_listings ALTER COLUMN id SET DEFAULT nextval('public.job_listings_id_seq'::regclass);


--
-- Name: job_templates id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_templates ALTER COLUMN id SET DEFAULT nextval('public.job_templates_id_seq'::regclass);


--
-- Name: jobs id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.jobs ALTER COLUMN id SET DEFAULT nextval('public.jobs_id_seq'::regclass);


--
-- Name: migration_audit_log id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.migration_audit_log ALTER COLUMN id SET DEFAULT nextval('public.migration_audit_log_id_seq'::regclass);


--
-- Name: professions id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.professions ALTER COLUMN id SET DEFAULT nextval('public.professions_id_seq'::regclass);


--
-- Name: shift_types id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.shift_types ALTER COLUMN id SET DEFAULT nextval('public.shift_types_id_seq'::regclass);


--
-- Name: specialties id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.specialties ALTER COLUMN id SET DEFAULT nextval('public.specialties_id_seq'::regclass);


--
-- Name: user_applications id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.user_applications ALTER COLUMN id SET DEFAULT nextval('public.user_applications_id_seq'::regclass);


--
-- Name: user_specialties id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.user_specialties ALTER COLUMN id SET DEFAULT nextval('public.user_specialties_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Name: application_workflow_states application_workflow_states_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.application_workflow_states
    ADD CONSTRAINT application_workflow_states_pkey PRIMARY KEY (id);


--
-- Name: cities cities_name_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.cities
    ADD CONSTRAINT cities_name_key UNIQUE (name);


--
-- Name: cities cities_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.cities
    ADD CONSTRAINT cities_pkey PRIMARY KEY (id);


--
-- Name: city_hospitals city_hospitals_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.city_hospitals
    ADD CONSTRAINT city_hospitals_pkey PRIMARY KEY (id);


--
-- Name: city_jobs city_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.city_jobs
    ADD CONSTRAINT city_jobs_pkey PRIMARY KEY (id);


--
-- Name: credential_categories credential_categories_name_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.credential_categories
    ADD CONSTRAINT credential_categories_name_key UNIQUE (name);


--
-- Name: credential_categories credential_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.credential_categories
    ADD CONSTRAINT credential_categories_pkey PRIMARY KEY (id);


--
-- Name: credential_documents credential_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.credential_documents
    ADD CONSTRAINT credential_documents_pkey PRIMARY KEY (id);


--
-- Name: credentials credentials_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.credentials
    ADD CONSTRAINT credentials_pkey PRIMARY KEY (id);


--
-- Name: hospital_departments hospital_departments_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.hospital_departments
    ADD CONSTRAINT hospital_departments_pkey PRIMARY KEY (id);


--
-- Name: hospital_jobs hospital_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.hospital_jobs
    ADD CONSTRAINT hospital_jobs_pkey PRIMARY KEY (id);


--
-- Name: hospitals hospitals_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.hospitals
    ADD CONSTRAINT hospitals_pkey PRIMARY KEY (id);


--
-- Name: job_applications job_applications_new_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_applications
    ADD CONSTRAINT job_applications_new_pkey PRIMARY KEY (id);


--
-- Name: job_applications_backup_20250111 job_applications_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_applications_backup_20250111
    ADD CONSTRAINT job_applications_pkey PRIMARY KEY (id);


--
-- Name: job_listings job_listings_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_listings
    ADD CONSTRAINT job_listings_pkey PRIMARY KEY (id);


--
-- Name: job_templates job_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_templates
    ADD CONSTRAINT job_templates_pkey PRIMARY KEY (id);


--
-- Name: jobs jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_pkey PRIMARY KEY (id);


--
-- Name: migration_audit_log migration_audit_log_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.migration_audit_log
    ADD CONSTRAINT migration_audit_log_pkey PRIMARY KEY (id);


--
-- Name: professions professions_name_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.professions
    ADD CONSTRAINT professions_name_key UNIQUE (name);


--
-- Name: professions professions_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.professions
    ADD CONSTRAINT professions_pkey PRIMARY KEY (id);


--
-- Name: shift_types shift_types_code_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.shift_types
    ADD CONSTRAINT shift_types_code_key UNIQUE (code);


--
-- Name: shift_types shift_types_name_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.shift_types
    ADD CONSTRAINT shift_types_name_key UNIQUE (name);


--
-- Name: shift_types shift_types_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.shift_types
    ADD CONSTRAINT shift_types_pkey PRIMARY KEY (id);


--
-- Name: specialties specialties_name_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.specialties
    ADD CONSTRAINT specialties_name_key UNIQUE (name);


--
-- Name: specialties specialties_name_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.specialties
    ADD CONSTRAINT specialties_name_unique UNIQUE (name);


--
-- Name: specialties specialties_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.specialties
    ADD CONSTRAINT specialties_pkey PRIMARY KEY (id);


--
-- Name: user_applications user_applications_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.user_applications
    ADD CONSTRAINT user_applications_pkey PRIMARY KEY (id);


--
-- Name: user_specialties user_specialties_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.user_specialties
    ADD CONSTRAINT user_specialties_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_username_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_unique UNIQUE (username);


--
-- Name: credential_categories_name_unique; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE UNIQUE INDEX credential_categories_name_unique ON public.credential_categories USING btree (name) WHERE (name IS NOT NULL);


--
-- Name: idx_job_applications_job_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_job_applications_job_id ON public.job_applications USING btree (job_id);


--
-- Name: idx_job_applications_user_app_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_job_applications_user_app_id ON public.job_applications USING btree (user_application_id);


--
-- Name: idx_user_applications_user_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_user_applications_user_id ON public.user_applications USING btree (user_id);


--
-- Name: job_applications_job_id_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX job_applications_job_id_idx ON public.job_applications_backup_20250111 USING btree (job_id);


--
-- Name: job_applications_status_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX job_applications_status_idx ON public.job_applications_backup_20250111 USING btree (status);


--
-- Name: job_applications_user_id_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX job_applications_user_id_idx ON public.job_applications_backup_20250111 USING btree (user_id);


--
-- Name: city_hospitals city_hospitals_city_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.city_hospitals
    ADD CONSTRAINT city_hospitals_city_id_fkey FOREIGN KEY (city_id) REFERENCES public.cities(id);


--
-- Name: city_hospitals city_hospitals_hospital_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.city_hospitals
    ADD CONSTRAINT city_hospitals_hospital_id_fkey FOREIGN KEY (hospital_id) REFERENCES public.hospitals(id);


--
-- Name: city_jobs city_jobs_city_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.city_jobs
    ADD CONSTRAINT city_jobs_city_id_fkey FOREIGN KEY (city_id) REFERENCES public.cities(id);


--
-- Name: city_jobs city_jobs_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.city_jobs
    ADD CONSTRAINT city_jobs_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id);


--
-- Name: credential_documents credential_documents_credential_id_credentials_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.credential_documents
    ADD CONSTRAINT credential_documents_credential_id_credentials_id_fk FOREIGN KEY (credential_id) REFERENCES public.credentials(id);


--
-- Name: credential_documents credential_documents_uploaded_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.credential_documents
    ADD CONSTRAINT credential_documents_uploaded_by_users_id_fk FOREIGN KEY (uploaded_by) REFERENCES public.users(id);


--
-- Name: credential_documents credential_documents_verified_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.credential_documents
    ADD CONSTRAINT credential_documents_verified_by_users_id_fk FOREIGN KEY (verified_by) REFERENCES public.users(id);


--
-- Name: credentials credentials_category_id_credential_categories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.credentials
    ADD CONSTRAINT credentials_category_id_credential_categories_id_fk FOREIGN KEY (category_id) REFERENCES public.credential_categories(id);


--
-- Name: credentials credentials_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.credentials
    ADD CONSTRAINT credentials_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: credentials credentials_verified_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.credentials
    ADD CONSTRAINT credentials_verified_by_users_id_fk FOREIGN KEY (verified_by) REFERENCES public.users(id);


--
-- Name: jobs fk_shift_type; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT fk_shift_type FOREIGN KEY (shift_type_id) REFERENCES public.shift_types(id);


--
-- Name: hospital_departments hospital_departments_head_of_department_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.hospital_departments
    ADD CONSTRAINT hospital_departments_head_of_department_fkey FOREIGN KEY (head_of_department) REFERENCES public.users(id);


--
-- Name: hospital_departments hospital_departments_hospital_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.hospital_departments
    ADD CONSTRAINT hospital_departments_hospital_id_fkey FOREIGN KEY (hospital_id) REFERENCES public.hospitals(id);


--
-- Name: hospital_jobs hospital_jobs_hospital_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.hospital_jobs
    ADD CONSTRAINT hospital_jobs_hospital_id_fkey FOREIGN KEY (hospital_id) REFERENCES public.hospitals(id);


--
-- Name: hospital_jobs hospital_jobs_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.hospital_jobs
    ADD CONSTRAINT hospital_jobs_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id);


--
-- Name: hospitals hospitals_city_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.hospitals
    ADD CONSTRAINT hospitals_city_id_fkey FOREIGN KEY (city_id) REFERENCES public.cities(id);


--
-- Name: job_applications_backup_20250111 job_applications_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_applications_backup_20250111
    ADD CONSTRAINT job_applications_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.job_listings(id);


--
-- Name: job_applications job_applications_new_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_applications
    ADD CONSTRAINT job_applications_new_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id);


--
-- Name: job_applications job_applications_new_user_application_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_applications
    ADD CONSTRAINT job_applications_new_user_application_id_fkey FOREIGN KEY (user_application_id) REFERENCES public.user_applications(id);


--
-- Name: job_applications_backup_20250111 job_applications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_applications_backup_20250111
    ADD CONSTRAINT job_applications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: job_listings job_listings_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_listings
    ADD CONSTRAINT job_listings_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.hospital_departments(id);


--
-- Name: job_listings job_listings_hospital_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_listings
    ADD CONSTRAINT job_listings_hospital_id_fkey FOREIGN KEY (hospital_id) REFERENCES public.hospitals(id);


--
-- Name: job_listings job_listings_posted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_listings
    ADD CONSTRAINT job_listings_posted_by_fkey FOREIGN KEY (posted_by) REFERENCES public.users(id);


--
-- Name: job_listings job_listings_specialty_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_listings
    ADD CONSTRAINT job_listings_specialty_id_fkey FOREIGN KEY (specialty_id) REFERENCES public.specialties(id);


--
-- Name: job_listings job_listings_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_listings
    ADD CONSTRAINT job_listings_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.job_templates(id);


--
-- Name: job_templates job_templates_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_templates
    ADD CONSTRAINT job_templates_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.hospital_departments(id);


--
-- Name: job_templates job_templates_hospital_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.job_templates
    ADD CONSTRAINT job_templates_hospital_id_fkey FOREIGN KEY (hospital_id) REFERENCES public.hospitals(id);


--
-- Name: jobs jobs_hospital_id_hospitals_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_hospital_id_hospitals_id_fk FOREIGN KEY (hospital_id) REFERENCES public.hospitals(id);


--
-- Name: jobs jobs_posted_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_posted_by_users_id_fk FOREIGN KEY (posted_by) REFERENCES public.users(id);


--
-- Name: specialties specialties_profession_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.specialties
    ADD CONSTRAINT specialties_profession_id_fkey FOREIGN KEY (profession_id) REFERENCES public.professions(id);


--
-- Name: user_applications user_applications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.user_applications
    ADD CONSTRAINT user_applications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: user_specialties user_specialties_specialty_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.user_specialties
    ADD CONSTRAINT user_specialties_specialty_id_fkey FOREIGN KEY (specialty_id) REFERENCES public.specialties(id);


--
-- Name: user_specialties user_specialties_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.user_specialties
    ADD CONSTRAINT user_specialties_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: users users_hospital_id_hospitals_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_hospital_id_hospitals_id_fk FOREIGN KEY (hospital_id) REFERENCES public.hospitals(id);


--
-- Name: users users_preferred_city_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_preferred_city_id_fkey FOREIGN KEY (preferred_city_id) REFERENCES public.cities(id);


--
-- Name: users users_preferred_shift_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_preferred_shift_type_id_fkey FOREIGN KEY (preferred_shift_type_id) REFERENCES public.shift_types(id);


--
-- Name: users users_profession_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_profession_id_fkey FOREIGN KEY (profession_id) REFERENCES public.professions(id);


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: cloud_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO neon_superuser WITH GRANT OPTION;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: cloud_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON TABLES TO neon_superuser WITH GRANT OPTION;


--
-- PostgreSQL database dump complete
--

