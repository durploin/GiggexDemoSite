import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useUser } from "@/hooks/use-user";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";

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

interface UserSpecialty {
  id: number;
  name: string;
}

const profileSchema = z.object({
  username: z.string(),
  email: z.string().email(),
  fullName: z.string(),
  professionId: z.number(),
  specialtyIds: z.array(z.number()),  // Remove default to ensure proper initialization
  yearsOfExperience: z.number().default(0),
  certifications: z.array(z.string()).default([]),
  defaultLocationName: z.string().optional(),
  defaultRadius: z.number().default(50),
  preferredShiftType: z.string().default('all'),
  currentPassword: z.string().optional(),
  newPassword: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState("basic-info");
  const { user } = useUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: "",
      email: "",
      fullName: "",
      professionId: 5,
      specialtyIds: [],  // Initialize empty array
      yearsOfExperience: 0,
      certifications: [],
      defaultLocationName: "",
      defaultRadius: 50,
      preferredShiftType: "all",
    }
  });

  // Load user specialties
  const { data: userSpecialties = [] } = useQuery<UserSpecialty[]>({
    queryKey: ['/api/user/specialties'],
    enabled: !!user?.id,
  });

  // Load available specialties when profession changes
  const currentProfessionId = form.watch("professionId");
  const { data: specialties = [], isLoading: isLoadingSpecialties } = useQuery<Specialty[]>({
    queryKey: [`/api/professions/${currentProfessionId}/specialties`],
    enabled: !!currentProfessionId,
  });

  // Update specialtyIds when userSpecialties loads
  useEffect(() => {
    if (userSpecialties.length > 0) {
      const specialtyIds = userSpecialties.map(specialty => specialty.id);
      form.setValue('specialtyIds', specialtyIds, { shouldDirty: true });
    }
  }, [userSpecialties, form]);

  // Update form when user data changes
  useEffect(() => {
    if (user) {
      form.reset({
        username: user.username || "",
        email: user.email || "",
        fullName: user.fullName || "",
        professionId: user.professionId || 5,
        specialtyIds: userSpecialties.map(s => s.id),  // Set from userSpecialties
        yearsOfExperience: user.yearsOfExperience || 0,
        certifications: user.certifications || [],
        defaultLocationName: user.defaultLocationName || "",
        defaultRadius: user.defaultRadius || 50,
        preferredShiftType: user.preferredShiftType || "all",
      });
    }
  }, [user, form, userSpecialties]);  // Add userSpecialties as dependency


  const updateProfile = useMutation({
    mutationFn: async (values: ProfileFormValues) => {
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          professionId: Number(values.professionId),
          specialtyIds: values.specialtyIds.map(id => Number(id))
        }),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['/api/user'], data);
      // Invalidate both user and specialties queries to ensure data consistency
      queryClient.invalidateQueries({ queryKey: ['/api/user/specialties'] });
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
                  <FormField
                    control={form.control}
                    name="professionId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Profession</FormLabel>
                        <FormControl>
                          <div className="grid grid-cols-3 gap-2">
                            {Object.entries(PROFESSIONS).map(([id, name]) => (
                              <button
                                key={id}
                                type="button"
                                onClick={() => {
                                  field.onChange(Number(id));
                                }}
                                className={`w-full text-left px-2 py-1 rounded-sm text-xs transition-colors
                                  ${field.value === Number(id)
                                    ? "bg-primary/25 text-primary font-medium"
                                    : "hover:bg-accent"
                                  }`}
                              >
                                {name}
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
                          <div className="grid grid-cols-4 gap-2">
                            {isLoadingSpecialties ? (
                              <div className="col-span-4 flex justify-center py-4">
                                <Loader2 className="h-6 w-6 animate-spin" />
                              </div>
                            ) : (
                              specialties.map((specialty) => (
                                <button
                                  key={specialty.id}
                                  type="button"
                                  onClick={() => {
                                    const values = Array.isArray(field.value) ? field.value : [];
                                    const newValue = values.includes(specialty.id)
                                      ? values.filter(id => id !== specialty.id)
                                      : [...values, specialty.id];
                                    console.log('Current values:', values);
                                    console.log('New value:', newValue);
                                    field.onChange(newValue);
                                  }}
                                  className={`w-full text-left px-2 py-1 rounded-sm text-xs transition-colors
                                    ${Array.isArray(field.value) && field.value.includes(specialty.id)
                                      ? "bg-primary/25 text-primary font-medium"
                                      : "hover:bg-accent"
                                    }`}
                                >
                                  {specialty.name}
                                </button>
                              ))
                            )}
                          </div>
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
                        <FormLabel>Certifications</FormLabel>
                        <FormControl>
                          <Input {...field} />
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