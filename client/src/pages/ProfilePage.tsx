import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Check as CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Simple mapping objects
const PROFESSIONS = {
  1: "Nurse Practitioner",
  2: "Physician",
  3: "Physician Assistant",
  4: "Allied Health",
  5: "Registered Nurse",
  6: "Medical Technologist"
} as const;

const SHIFT_TYPES = {
  "all": "All Types",
  "day": "Day",
  "night": "Night",
  "on_call": "Call",
  "rotating": "Rotating",
  "swing": "Swing"
} as const;

const AVAILABLE_CITIES = [
  "Baltimore", "Boston", "Chicago", "Cleveland", "Denver",
  "Houston", "Los Angeles", "Miami", "Nashville", "New York",
  "Philadelphia", "Rochester", "San Francisco", "Seattle"
];

// Add types for API responses
interface Specialty {
  id: number;
  name: string;
}

interface UserProfile {
  id: number;
  username: string;
  email: string;
  fullName: string;
  professionId: number;
  specialtyIds: number[];
  yearsOfExperience: number;
  certifications: string[];
  defaultLocationName?: string;
  defaultRadius: number;
  preferredShiftType: string;
  role: string;
}

const profileSchema = z.object({
  username: z.string(),
  email: z.string().email(),
  fullName: z.string(),
  professionId: z.number(),
  specialtyIds: z.array(z.number()),
  yearsOfExperience: z.number().default(0),
  certifications: z.array(z.string()).default([]),
  defaultLocationName: z.string().optional(),
  defaultRadius: z.number().default(50),
  preferredShiftType: z.string().default('all'),
  currentPassword: z.string().optional(),
  newPassword: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

// Helper function to group specialties by letter range
function groupSpecialtiesByRange(specialties: Specialty[]): Array<{
  start: string;
  end: string;
  items: Specialty[];
}> {
  // Define the ranges with clear alphabetical grouping
  const ranges = [
    { start: 'A', end: 'E', items: [] as Specialty[] },
    { start: 'F', end: 'J', items: [] as Specialty[] },
    { start: 'K', end: 'O', items: [] as Specialty[] },
    { start: 'P', end: 'T', items: [] as Specialty[] },
    { start: 'U', end: 'Z', items: [] as Specialty[] }
  ];

  // Sort specialties alphabetically first
  const sortedSpecialties = [...specialties].sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  // Group into ranges
  sortedSpecialties.forEach(specialty => {
    const firstLetter = specialty.name.charAt(0).toUpperCase();
    const range = ranges.find(r =>
      firstLetter >= r.start && firstLetter <= r.end
    );
    if (range) {
      range.items.push(specialty);
    }
  });

  return ranges;
}

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState("basic-info");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Load user profile data
  const { data: profile, isLoading: isLoadingProfile } = useQuery<UserProfile>({
    queryKey: ['/api/user/profile'],
  });

  // Initialize form with default values
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: "",
      email: "",
      fullName: "",
      professionId: 5,
      specialtyIds: [],
      yearsOfExperience: 0,
      certifications: [],
      defaultLocationName: "",
      defaultRadius: 50,
      preferredShiftType: "all",
    }
  });

  const currentProfessionId = form.watch("professionId");
  const currentSpecialtyIds = form.watch("specialtyIds") || [];

  // Load specialties for current profession
  const { data: specialties = [], isLoading: isLoadingSpecialties } = useQuery<Specialty[]>({
    queryKey: [`/api/professions/${currentProfessionId}/specialties`],
    enabled: !!currentProfessionId
  });

  // Initialize form with profile data when it's available
  useEffect(() => {
    if (profile) {
      // Ensure specialtyIds is always an array
      const specialtyIds = Array.isArray(profile.specialtyIds)
        ? profile.specialtyIds
        : [];

      form.reset({
        username: profile.username || "",
        email: profile.email || "",
        fullName: profile.fullName || "",
        professionId: profile.professionId || 5,
        specialtyIds,
        yearsOfExperience: profile.yearsOfExperience || 0,
        certifications: profile.certifications || [],
        defaultLocationName: profile.defaultLocationName || "",
        defaultRadius: profile.defaultRadius || 50,
        preferredShiftType: profile.preferredShiftType || "all",
      }, {
        keepDirtyValues: false, // This ensures the form is completely reset
      });
    }
  }, [profile, form]);

  const updateProfile = useMutation({
    mutationFn: async (values: ProfileFormValues) => {
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['/api/user/profile'], data);
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({
        title: "Success",
        description: "Profile updated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = async (values: ProfileFormValues) => {
    await updateProfile.mutateAsync(values);
  };

  if (isLoadingProfile) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <Card>
        <CardContent className="p-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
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
                    <div>
                      <FormLabel>Profession</FormLabel>
                      <div className="grid grid-cols-3 gap-2">
                        {Object.entries(PROFESSIONS).map(([id, name]) => {
                          const profId = Number(id);
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                form.setValue("professionId", profId, { shouldDirty: true });
                                // Clear specialties when profession changes
                                form.setValue("specialtyIds", [], { shouldDirty: true });
                              }}
                              className={`w-full text-left px-2 py-1 rounded-sm text-xs transition-colors
                                ${form.watch("professionId") === profId
                                  ? "bg-primary/25 text-primary font-medium"
                                  : "hover:bg-accent"
                                }`}
                            >
                              {name}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <FormField
                      control={form.control}
                      name="fullName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Full Name</FormLabel>
                          <FormControl>
                            <Input {...field} />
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
                </TabsContent>

                {/* Specialties Tab */}
                <TabsContent value="specialties" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="specialtyIds"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Select Specialties</FormLabel>
                        <FormControl>
                          {isLoadingSpecialties ? (
                            <div className="flex justify-center py-4">
                              <Loader2 className="h-6 w-6 animate-spin" />
                            </div>
                          ) : (
                            <div className="grid grid-cols-5 gap-4">
                              {groupSpecialtiesByRange(specialties).map((range) => (
                                <div key={range.start + range.end} className="space-y-1">
                                  <h3 className="text-sm font-bold text-muted-foreground mb-2 underline">
                                    {range.start}-{range.end}
                                  </h3>
                                  <div className="space-y-0.5">
                                    {range.items.map((specialty) => {
                                      const isSelected = field.value?.includes(specialty.id);
                                      return (
                                        <button
                                          key={specialty.id}
                                          type="button"
                                          onClick={() => {
                                            const newValue = isSelected
                                              ? field.value.filter(id => id !== specialty.id)
                                              : [...(field.value || []), specialty.id];
                                            field.onChange(newValue);
                                          }}
                                          className={cn(
                                            "w-full px-3 py-1 rounded-md text-sm font-normal transition-colors text-left",
                                            isSelected
                                              ? "bg-primary text-primary-foreground"
                                              : "bg-background hover:bg-accent/50"
                                          )}
                                        >
                                          <div className="flex items-center gap-2">
                                            {isSelected && (
                                              <CheckIcon className="h-4 w-4 shrink-0" />
                                            )}
                                            <span>{specialty.name}</span>
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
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
                        <FormControl>
                          <div className="grid grid-cols-3 gap-2">
                            {Object.entries(SHIFT_TYPES).map(([key, label]) => (
                              <button
                                key={key}
                                type="button"
                                onClick={() => field.onChange(key)}
                                className={`w-full text-left px-2 py-1 rounded-sm text-xs transition-colors
                                  ${field.value === key
                                    ? "bg-primary/25 text-primary font-medium"
                                    : "hover:bg-accent"
                                  }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </FormControl>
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
                        <FormControl>
                          <div className="grid grid-cols-3 gap-2">
                            {AVAILABLE_CITIES.map((city) => (
                              <button
                                key={city}
                                type="button"
                                onClick={() => field.onChange(city)}
                                className={`w-full text-left px-2 py-1 rounded-sm text-xs transition-colors
                                  ${field.value === city
                                    ? "bg-primary/25 text-primary font-medium"
                                    : "hover:bg-accent"
                                  }`}
                              >
                                {city}
                              </button>
                            ))}
                          </div>
                        </FormControl>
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
                        <FormLabel>Certifications (comma-separated)</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            value={field.value?.join(', ') || ''}
                            onChange={(e) => {
                              const value = e.target.value;
                              field.onChange(value.split(',').map(s => s.trim()).filter(Boolean));
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>

                {/* Security Tab */}
                <TabsContent value="security" className="space-y-4 mt-4">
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
                </TabsContent>
              </Tabs>

              <div className="pt-6 space-x-2 flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => form.reset()}
                  disabled={updateProfile.isPending}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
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