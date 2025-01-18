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
import { Loader2 } from "lucide-react";

const PROFESSIONS = {
  1: "Nurse Practitioner",
  2: "Physician",
  3: "Physician Assistant",
  4: "Allied Health",
  5: "Registered Nurse",
  6: "Medical Technologist"
};

const AVAILABLE_CITIES = [
  "Baltimore", "Boston", "Chicago", "Cleveland", "Denver",
  "Houston", "Los Angeles", "Miami", "Nashville", "New York",
  "Philadelphia", "Rochester", "San Francisco", "Seattle"
];

interface Specialty {
  id: number;
  name: string;
}

interface ShiftType {
  id: number;
  name: string;
  code: string;
  description: string;
  isActive: boolean;
  displayOrder: number;
  isPrimary?: boolean;
}

interface UserProfile {
  id: number;
  username: string;
  email: string;
  fullName: string;
  professionId: number;
  specialties: Array<{ id: number; name: string; }>;
  yearsOfExperience: number;
  certifications: string[];
  defaultLocationName?: string;
  defaultRadius: number;
  role: string;
}

const profileSchema = z.object({
  username: z.string(),
  email: z.string().email(),
  fullName: z.string(),
  professionId: z.number(),
  yearsOfExperience: z.number().default(0),
  certifications: z.array(z.string()).default([]),
  defaultLocationName: z.string().optional(),
  defaultRadius: z.number().default(50),
});

function groupSpecialtiesByRange(specialties: Specialty[]): Array<{
  range: string;
  items: Specialty[];
}> {
  const ranges = [
    { range: 'A-E', items: [] as Specialty[] },
    { range: 'F-J', items: [] as Specialty[] },
    { range: 'K-O', items: [] as Specialty[] },
    { range: 'P-T', items: [] as Specialty[] },
    { range: 'U-Z', items: [] as Specialty[] }
  ];

  specialties.forEach(specialty => {
    const firstLetter = specialty.name[0].toUpperCase();
    let targetRange = ranges[0];
    if (firstLetter >= 'F' && firstLetter <= 'J') targetRange = ranges[1];
    else if (firstLetter >= 'K' && firstLetter <= 'O') targetRange = ranges[2];
    else if (firstLetter >= 'P' && firstLetter <= 'T') targetRange = ranges[3];
    else if (firstLetter >= 'U' && firstLetter <= 'Z') targetRange = ranges[4];
    targetRange.items.push(specialty);
  });

  ranges.forEach(range => {
    range.items.sort((a, b) => a.name.localeCompare(b.name));
  });

  return ranges;
}

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState("basic-info");
  const [selectedSpecialties, setSelectedSpecialties] = useState<Set<number>>(new Set());
  const [selectedShiftTypes, setSelectedShiftTypes] = useState<Set<number>>(new Set());
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Initialize form first
  const form = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: "",
      email: "",
      fullName: "",
      professionId: 5,
      yearsOfExperience: 0,
      certifications: [],
      defaultLocationName: "",
      defaultRadius: 50,
    }
  });

  // Watch for profession changes
  const currentProfessionId = form.watch("professionId");

  // Fetch profile data
  const { data: profile, isLoading: isLoadingProfile } = useQuery<UserProfile>({
    queryKey: ['/api/user/profile'],
  });

  // Fetch shift types
  const { data: shiftTypes = [], isLoading: isLoadingShiftTypes } = useQuery<ShiftType[]>({
    queryKey: ['/api/shift-types'],
    staleTime: 30000,
  });

  // Fetch specialties based on profession
  const { data: specialties = [], isLoading: isLoadingSpecialties } = useQuery<Specialty[]>({
    queryKey: [`/api/professions/${currentProfessionId}/specialties`],
    enabled: !!currentProfessionId
  });

  // Update form values and specialties when profile loads
  useEffect(() => {
    if (profile) {
      form.reset({
        username: profile.username,
        email: profile.email,
        fullName: profile.fullName,
        professionId: profile.professionId,
        yearsOfExperience: profile.yearsOfExperience,
        certifications: profile.certifications,
        defaultLocationName: profile.defaultLocationName,
        defaultRadius: profile.defaultRadius,
      });

      // Update selected specialties
      const specialtyIds = new Set(profile.specialties.map(s => s.id));
      setSelectedSpecialties(specialtyIds);
    }
  }, [profile, form]);

  // Update selected shift types when data loads
  useEffect(() => {
    if (shiftTypes?.length > 0) {
      const selectedIds = new Set(
        shiftTypes
          .filter(st => st.isPrimary === true)  // Only select where isPrimary is explicitly true
          .map(st => st.id)
      );
      setSelectedShiftTypes(selectedIds);
    }
  }, [shiftTypes]);

  const handleSpecialtyClick = (specialtyId: number) => {
    setSelectedSpecialties(prev => {
      const next = new Set(prev);
      if (next.has(specialtyId)) {
        next.delete(specialtyId);
      } else {
        next.add(specialtyId);
      }
      return next;
    });
  };

  const handleShiftTypeClick = (shiftTypeId: number) => {
    setSelectedShiftTypes(prev => {
      const next = new Set(prev);
      if (next.has(shiftTypeId)) {
        next.delete(shiftTypeId);
      } else {
        next.add(shiftTypeId);
      }
      return next;
    });
  };

  const updateProfile = useMutation({
    mutationFn: async (values: z.infer<typeof profileSchema>) => {
      // Use state for selected specialties and shift types
      const specialtyIds = Array.from(selectedSpecialties);
      const shiftTypeIds = Array.from(selectedShiftTypes);

      // Update profile first
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, specialtyIds }),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      // Update shift types in a separate call
      const shiftTypesResponse = await fetch("/api/user/shift-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shiftTypeIds }),
        credentials: "include",
      });

      if (!shiftTypesResponse.ok) {
        throw new Error(await shiftTypesResponse.text());
      }

      return response.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['/api/user/profile'], data);
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      queryClient.invalidateQueries({ queryKey: ['/api/shift-types'] });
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

  if (isLoadingProfile || isLoadingShiftTypes) {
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
            <form onSubmit={form.handleSubmit((data) => updateProfile.mutateAsync(data))} className="space-y-6">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid w-full grid-cols-6">
                  <TabsTrigger value="basic-info">Basic Info</TabsTrigger>
                  <TabsTrigger value="specialties">Specialties</TabsTrigger>
                  <TabsTrigger value="shift-types">Shift Types</TabsTrigger>
                  <TabsTrigger value="locations">Locations</TabsTrigger>
                  <TabsTrigger value="credentials">Credentials</TabsTrigger>
                  <TabsTrigger value="security">Security</TabsTrigger>
                </TabsList>

                {/* Basic Info tab */}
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
                                onClick={() => field.onChange(Number(id))}
                                className={`w-full text-left px-2 py-1 text-xs transition-colors ${
                                  field.value === Number(id)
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

                {/* Specialties tab */}
                <TabsContent value="specialties" className="space-y-4 mt-4">
                  <div>
                    <FormLabel>Select Specialties</FormLabel>
                    {isLoadingSpecialties ? (
                      <div className="flex justify-center py-4">
                        <Loader2 className="h-6 w-6 animate-spin" />
                      </div>
                    ) : (
                      <div className="grid grid-cols-5 gap-4">
                        {groupSpecialtiesByRange(specialties).map((range) => (
                          <div key={range.range} className="space-y-1">
                            <h3 className="text-sm font-semibold">{range.range}</h3>
                            {range.items.map((specialty) => (
                              <button
                                key={specialty.id}
                                type="button"
                                onClick={() => handleSpecialtyClick(specialty.id)}
                                className={`w-full text-left px-2 py-1 text-xs transition-colors hover:bg-accent ${
                                  selectedSpecialties.has(specialty.id)
                                    ? "bg-primary/25 text-primary font-medium"
                                    : ""
                                }`}
                              >
                                {specialty.name}
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </TabsContent>

                {/* Shift Types tab */}
                <TabsContent value="shift-types" className="space-y-4 mt-4">
                  <div>
                    <FormLabel>Select Shift Types</FormLabel>
                    <div className="grid grid-cols-3 gap-4">
                      {shiftTypes.map((shiftType) => (
                        <button
                          key={shiftType.id}
                          type="button"
                          onClick={() => handleShiftTypeClick(shiftType.id)}
                          className={`w-full text-left px-2 py-1 text-xs transition-colors hover:bg-accent ${
                            selectedShiftTypes.has(shiftType.id)
                              ? "bg-primary/25 text-primary font-medium"
                              : ""
                          }`}
                        >
                          {shiftType.name}
                          <span className="block text-xs text-muted-foreground">
                            {shiftType.description}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </TabsContent>

                {/* Locations tab */}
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
                                className={`w-full text-left px-2 py-1 text-xs transition-colors ${
                                  field.value === city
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

                {/* Credentials tab */}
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
                            value={field.value?.join(', ') || ''}
                            onChange={(e) => {
                              field.onChange(e.target.value.split(',').map(s => s.trim()).filter(Boolean));
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>

                {/* Security tab */}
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
                </TabsContent>
              </Tabs>

              <div className="pt-6 space-x-2 flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    form.reset();
                    // Reset specialty and shift type selections to their initial state
                    if (profile) {
                      setSelectedSpecialties(new Set(profile.specialties.map(s => s.id)));
                    }
                    if (shiftTypes) {
                      setSelectedShiftTypes(new Set(
                        shiftTypes
                          .filter(st => st.isPrimary === true)
                          .map(st => st.id)
                      ));
                    }
                  }}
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