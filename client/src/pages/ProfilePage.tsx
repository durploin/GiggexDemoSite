import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useUser } from "@/hooks/use-user";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, Loader2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

// Professional specialties hierarchy from the document
const SPECIALTIES_HIERARCHY = {
  "RN": [ // Abbreviated from "Registered Nurse"
    "Cardiac", "Operating Room", "PACU", "Preoperative", "Step-down",
    "Med-Surgical", "Emergency Department", "Telemetry", "OB/Labor",
    "Pediatric", "ICU", "Home Health", "Psychiatric", "Oncology",
    "Hospice", "NICU", "Cardiac Cath Lab", "Long-term Acute Care",
    "Administration"
  ],
  "Med Tech": [ // Abbreviated from "Medical Technologist"
    "Clinical Laboratory Scientist", "CT", "Nuclear Medicine", "Cath Lab",
    "Dietician", "Mental Health", "Neurodiagnostic", "Pharmacy",
    "Radiologic", "Sonography/Ultrasound", "Sterile Processing",
    "Surgical", "Surgical Assistant", "Telemetry", "Medical Laboratory"
  ],
  "Allied Health": [
    "Dietitian", "Nutritionist", "Occupational Therapist", "Physical Therapist",
    "Speech Pathologist", "Audiologist", "Respiratory Therapist",
    "Medical Assistant", "Certified Behavior Analyst", "Clinical Psychologist",
    "Licensed Therapist", "Pharmacist", "Social Worker", "Genetic Counselor",
    "Certified Case Manager", "Recreational Therapist", "Orthotist",
    "Prosthetist", "Chiropractor"
  ],
  "Physician": [
    "Allergy Medicine", "Anesthesiology", "Cardiology", "Child psychiatry",
    "Dermatology", "Emergency medicine", "Endocrinology",
    "Family and General Medicine", "Gastroenterology", "General Practice",
    "General surgery", "Geriatrics", "Hospital Medicine", "Hematology",
    "Immunology", "Infectious diseases", "Intensive Care Medicine",
    "Internal medicine", "Nephrology", "Neuropsychiatry", "Neurology",
    "Nuclear medicine", "Obstetrics and gynecology", "Occupational medicine",
    "Oncology", "Ophthalmology", "Orthopedics", "Pediatrics", "Pathology",
    "Physical medicine and rehabilitation", "Preventive medicine",
    "Psychiatry", "Pulmonology", "Radiation Oncology", "Radiology",
    "Rheumatology", "Tropical Medicine", "Sleep Medicine", "Pain Medicine",
    "Aerospace Medicine", "Addiction Psychiatry"
  ],
  "CRNA": [],
  "Anesth Asst": [], // Abbreviated from "Anesthesiology Assistant"
  "PA": [ // Abbreviated from "Physician Assistant"
    "Family Medicine", "Internal Medicine", "Pediatrics", "Cardiology",
    "Critical Care", "Endocrinology", "Gastroenterology", "Hematology",
    "Oncology", "Infectious Disease", "Nephrology", "Neurology",
    "Pulmonology", "Rheumatology", "Emergency Medicine", "Pediatrics",
    "Cardiovascular", "Cardiothoracic Surgery", "Bariatric Surgery",
    "Colorectal Surgery", "General surgery", "Neurosurgery",
    "Oncology surgery", "Orthopedic surgery", "Otolaryngology",
    "Pediatric surgery", "Plastic surgery", "Surgical subspecialties",
    "Thoracic surgery", "Transplant surgery", "Trauma surgery",
    "Urology", "Vascular surgery", "Addiction medicine",
    "Allergy & immunology", "Anesthesiology", "Dermatology",
    "Genetics", "Geriatrics", "Hospice & palliative care",
    "Hospital medicine", "Nuclear medicine", "Obstetrics & Gynecology",
    "Occupational medicine", "Ophthalmology", "Pain management",
    "Pathology", "Physical medicine & rehab", "Preventive medicine",
    "Psychiatry", "Public health", "Radiation oncology", "Radiology",
    "Urgent care"
  ],
  "NP": [ // Abbreviated from "Nurse Practitioner"
    "Acute Care", "Adult-Gerontology", "Aesthetic/Cosmetic", "Cardiac",
    "Emergency", "Family", "Oncology", "Orthopedic", "Neonatal",
    "Pediatric", "Psychiatric Mental Health", "Women's Health"
  ]
};

type SpecialtyType = {
  profession: string;
  specialty: string;
};

function SpecialtySelector({ value = [], onChange }: { value: SpecialtyType[], onChange: (specs: SpecialtyType[]) => void }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProfession, setSelectedProfession] = useState<string | null>(null);

  // Check if a specialty is selected
  const isSelected = (spec: SpecialtyType) =>
    value.some(s => s.profession === spec.profession && s.specialty === spec.specialty);

  // Toggle selection of a specialty
  const handleToggle = (spec: SpecialtyType) => {
    const exists = isSelected(spec);
    const newValue = exists
      ? value.filter(s => !(s.profession === spec.profession && s.specialty === spec.specialty))
      : [...value, spec];
    onChange(newValue);
  };

  // Get all specialties for search
  const getAllSpecialties = () => {
    return Object.entries(SPECIALTIES_HIERARCHY).flatMap(([profession, specialties]) =>
      specialties.map(specialty => ({
        profession,
        specialty
      }))
    );
  };

  // Organize specialties into dynamic ranges based on distribution
  const organizeIntoColumns = (specialties: string[]) => {
    if (specialties.length === 0) return [];

    // Sort specialties alphabetically
    const sortedSpecialties = [...specialties].sort();

    // Count specialties per letter
    const letterCounts: { [key: string]: string[] } = {};
    sortedSpecialties.forEach(specialty => {
      const letter = specialty[0].toUpperCase();
      if (!letterCounts[letter]) letterCounts[letter] = [];
      letterCounts[letter].push(specialty);
    });

    // Get all letters that have specialties
    const letters = Object.keys(letterCounts).sort();

    // Calculate target count per column (aim for 5 columns max)
    const totalSpecialties = specialties.length;
    const targetPerColumn = Math.ceil(totalSpecialties / 5);

    // Create columns with balanced distribution
    const columns: { label: string, specialties: string[] }[] = [];
    let currentColumn: string[] = [];
    let startLetter = letters[0];

    letters.forEach((letter, index) => {
      currentColumn.push(...letterCounts[letter]);

      if (currentColumn.length >= targetPerColumn || index === letters.length - 1) {
        columns.push({
          label: `${startLetter}-${letter}`,
          specialties: currentColumn
        });
        currentColumn = [];
        if (index + 1 < letters.length) {
          startLetter = letters[index + 1];
        }
      }
    });

    return columns;
  };

  // Filter specialties based on search
  const filteredSpecialties = searchTerm
    ? getAllSpecialties().filter(spec =>
        spec.specialty.toLowerCase().includes(searchTerm.toLowerCase()) ||
        spec.profession.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : [];

  return (
    <div className="space-y-2">
      {/* Selected specialties */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {value.map((spec) => (
            <div
              key={`${spec.profession}-${spec.specialty}`}
              className={`px-2 py-1 text-xs rounded bg-primary/10 text-primary font-medium`}
            >
              {spec.specialty}
              <button
                type="button"
                onClick={() => handleToggle(spec)}
                className="ml-1 hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Profession selector cards - single row */}
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1">
        {Object.keys(SPECIALTIES_HIERARCHY).map(profession => (
          <button
            key={profession}
            onClick={() => setSelectedProfession(selectedProfession === profession ? null : profession)}
            className={`px-3 py-2 text-xs font-medium rounded transition-colors
              ${selectedProfession === profession 
                ? "bg-primary text-primary-foreground" 
                : "hover:bg-accent"
              }`}
          >
            {profession}
          </button>
        ))}
      </div>

      {/* Search and specialties section */}
      {selectedProfession && (
        <>
          <Separator className="my-2" />

          {/* Search bar */}
          <div className="flex items-center border rounded-md px-2 py-1 mb-2">
            <Search className="h-3 w-3 shrink-0 opacity-50 mr-1" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search specialties..."
              className="flex w-full bg-transparent text-xs outline-none h-6"
            />
          </div>

          {/* Specialties grid */}
          {!searchTerm ? (
            <div className="grid grid-cols-5 gap-4">
              {organizeIntoColumns(SPECIALTIES_HIERARCHY[selectedProfession]).map(({ label, specialties }) => (
                <div key={label} className="space-y-1">
                  <div className="text-xs font-semibold text-muted-foreground">{label}</div>
                  {specialties.map(specialty => {
                    const spec = { profession: selectedProfession, specialty };
                    return (
                      <button
                        key={specialty}
                        type="button"
                        onClick={() => handleToggle(spec)}
                        className={`w-full text-left px-2 py-1 rounded-sm text-xs transition-colors
                          ${isSelected(spec)
                            ? "bg-primary/10 font-medium"
                            : "hover:bg-accent"
                          }`}
                      >
                        {specialty}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {filteredSpecialties.map((spec) => (
                <button
                  key={`${spec.profession}-${spec.specialty}`}
                  type="button"
                  onClick={() => handleToggle(spec)}
                  className={`flex items-center px-2 py-1 rounded-sm text-xs transition-colors
                    ${isSelected(spec)
                      ? "bg-primary/10 font-medium"
                      : "hover:bg-accent"
                    }`}
                >
                  {spec.specialty}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// Profile schema
const profileSchema = z.object({
  username: z.string().min(1, "Username is required"),
  email: z.string().min(1, "Email is required").email("Invalid email"),
  prefix: z.string().optional(),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  suffix: z.string().optional(),
  goesBy: z.string().optional(),
  specialties: z.array(z.object({
    profession: z.string(),
    specialty: z.string()
  })).default([]),
  yearsOfExperience: z.coerce.number().min(0, "Years of experience must be 0 or greater"),
  certifications: z.array(z.string()),
  defaultLocationName: z.string().min(1, "Please select a default location"),
  defaultRadius: z.coerce.number().min(1, "Radius must be at least 1 mile").default(50),
  preferredShiftType: z.enum(["all", "day", "night", "swing", "on_call", "rotating"]).default("all"),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(4, "Password must be at least 4 characters").optional(),
});

function getShiftTypeLabel(type: string) {
  if (type === "all") return "All Types";
  if (type === "on_call") return "Call";
  return type.charAt(0).toUpperCase() + type.slice(1);
}

// Available cities with their coordinates
const AVAILABLE_CITIES = [
  { name: "New York", coordinates: { lat: 40.7128, lng: -74.0060 } },
  { name: "Boston", coordinates: { lat: 42.3601, lng: -71.0589 } },
  { name: "Philadelphia", coordinates: { lat: 39.9526, lng: -75.1652 } },
  { name: "Baltimore", coordinates: { lat: 39.2904, lng: -76.6122 } },
  { name: "Cleveland", coordinates: { lat: 41.4993, lng: -81.6944 } },
  { name: "Chicago", coordinates: { lat: 41.8781, lng: -87.6298 } },
  { name: "Rochester", coordinates: { lat: 44.0121, lng: -92.4802 } },
  { name: "Nashville", coordinates: { lat: 36.1627, lng: -86.7816 } },
  { name: "Houston", coordinates: { lat: 29.7604, lng: -95.3698 } },
  { name: "Miami", coordinates: { lat: 25.7617, lng: -80.1918 } },
  { name: "Denver", coordinates: { lat: 39.7392, lng: -104.9903 } },
  { name: "Seattle", coordinates: { lat: 47.6062, lng: -122.3321 } },
  { name: "San Francisco", coordinates: { lat: 37.7749, lng: -122.4194 } },
  { name: "Los Angeles", coordinates: { lat: 34.0522, lng: -118.2437 } },
];

export default function ProfilePage() {
  const { user } = useUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("basic-info");

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: "",
      email: "",
      prefix: "",
      firstName: "",
      lastName: "",
      suffix: "",
      goesBy: "",
      specialties: [],
      yearsOfExperience: 0,
      certifications: [],
      defaultLocationName: "",
      defaultRadius: 50,
      preferredShiftType: "all",
      currentPassword: "",
      newPassword: "",
    },
  });

  useEffect(() => {
    if (user) {
      form.reset({
        username: user.username,
        email: user.email || "",
        prefix: user.prefix || "",
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        suffix: user.suffix || "",
        goesBy: user.goesBy || "",
        specialties: Array.isArray(user.specialties)
          ? user.specialties.map(s => {
              if (typeof s === 'string') {
                return {
                  profession: 'Legacy',
                  specialty: s
                };
              }
              return {
                profession: s.profession || 'Legacy',
                specialty: s.specialty
              };
            })
          : [],
        yearsOfExperience: user.yearsOfExperience || 0,
        certifications: user.certifications || [],
        defaultLocationName: user.defaultLocationName || "",
        defaultRadius: user.defaultRadius || 50,
        preferredShiftType: (user.preferredShiftType as ProfileFormValues['preferredShiftType']) || "all",
        currentPassword: "",
        newPassword: "",
      });
    }
  }, [user, form]);

  const updateProfile = useMutation({
    mutationFn: async (values: ProfileFormValues) => {
      const selectedCity = AVAILABLE_CITIES.find(city => city.name === values.defaultLocationName);
      const defaultLocation = selectedCity ? selectedCity.coordinates : null;

      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          defaultLocation,
        }),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user"] });
      toast({
        title: "Profile Updated",
        description: "Your profile has been successfully updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to update profile",
      });
    },
  });

  const onSubmit = (values: ProfileFormValues) => {
    updateProfile.mutate(values);
  };

  if (!user) return null;

  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <Card>
        <CardContent className="p-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-6">
                  <TabsTrigger value="basic-info">Basic Info</TabsTrigger>
                  <TabsTrigger value="specialties">Specialties</TabsTrigger>
                  <TabsTrigger value="work-preferences">Work Preferences</TabsTrigger>
                  <TabsTrigger value="locations">Locations</TabsTrigger>
                  <TabsTrigger value="credentials">Credentials</TabsTrigger>
                  <TabsTrigger value="security">Security</TabsTrigger>
                </TabsList>

                {/* Basic Info Tab */}
                <TabsContent value="basic-info" className="space-y-4 mt-4">
                  <div className="space-y-4">
                    <div className="grid grid-cols-12 gap-4">
                      <div className="col-span-2">
                        <FormField
                          control={form.control}
                          name="prefix"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Prefix</FormLabel>
                              <FormControl>
                                <Select
                                  onValueChange={field.onChange}
                                  value={field.value}
                                >
                                  <FormControl>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Select prefix" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {["Dr.", "Mr.", "Mrs.", "Ms.", "Mx."].map(prefix => (
                                      <SelectItem key={prefix} value={prefix}>
                                        {prefix}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="col-span-4">
                        <FormField
                          control={form.control}
                          name="firstName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>First Name</FormLabel>
                              <FormControl>
                                <Input {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="col-span-4">
                        <FormField
                          control={form.control}
                          name="lastName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Last Name</FormLabel>
                              <FormControl>
                                <Input {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="col-span-2">
                        <FormField
                          control={form.control}
                          name="suffix"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Suffix</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder="Jr., Sr., III" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="goesBy"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Goes By</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="Preferred name or nickname" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                              <Input {...field} type="email" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                </TabsContent>

                {/* Specialties Tab */}
                <TabsContent value="specialties" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="specialties"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <SpecialtySelector
                            value={field.value}
                            onChange={field.onChange}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>

                {/* Work Preferences Tab */}
                <TabsContent value="work-preferences" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="preferredShiftType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Preferred Shift Type</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select preferred shift" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {["all", "day", "night", "swing", "on_call", "rotating"].map(type => (
                              <SelectItem key={type} value={type}>
                                {getShiftTypeLabel(type)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>

                {/* Locations Tab */}
                <TabsContent value="locations" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="defaultLocationName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Default City</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a city" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {AVAILABLE_CITIES.map((city) => (
                              <SelectItem key={city.name} value={city.name}>
                                {city.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="defaultRadius"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Default Search Radius (miles)</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" min="1" max="500" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>

                {/* Credentials Tab */}
                <TabsContent value="credentials" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="yearsOfExperience"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Years of Experience</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" min="0" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="certifications"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Certifications</FormLabel>
                        <FormControl>
                          <Input {...field} type="text" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>

                {/* Security Tab */}
                <TabsContent value="security" className="space-y-4 mt-4">
                  <div className="space-y-4">
                    <FormField
                      control={form.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Username</FormLabel>
                          <FormControl>
                            <Input {...field} disabled />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="space-y-4">
                      <h3 className="text-lg font-medium">Change Password</h3>
                      <FormField
                        control={form.control}
                        name="currentPassword"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Current Password</FormLabel>
                            <FormControl>
                              <Input {...field} type="password" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="newPassword"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>New Password</FormLabel>
                            <FormControl>
                              <Input {...field} type="password" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                </TabsContent>
              </Tabs>

              <div className="pt-6 space-x-2 flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveTab("basic-info")}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  disabled={updateProfile.isPending}
                >
                  {updateProfile.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Changes
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}

type ProfileFormValues = z.infer<typeof profileSchema>;